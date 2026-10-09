import { useState, useEffect, useRef, useCallback } from 'react';
import { rtcConfig, getRTCConfig } from '../config/webrtc';

// Phase 2 WebRTC Reliability Constants
const MAX_ICE_RESTART_ATTEMPTS = 3;
const ICE_DISCONNECT_GRACE_MS = 3500;

/**
 * Custom hook managing Full-Mesh WebRTC Audio & Video communication for Nix.
 * Supports multi-participant video meetings (2, 3, 4+ participants).
 * Phase 1 Architecture Fix:
 * - Deterministic single shared localMediaPromiseRef
 * - Idempotent createPeerConnection
 * - Pre-registered signaling listeners
 * - Safe late-track attachment & renegotiation loop prevention
 * - Full preservation of RTCRtpSender screen-sharing track replacement
 * Phase 2 Reliability Fix:
 * - Dynamic STUN/TURN configuration via getRTCConfig
 * - Controlled ICE restart on connection failure / persistent disconnect
 * - Retry limits & backoff preventing infinite renegotiation loops
 * - Complete call lifecycle cleanup for peer connections, tracks, and timers
 *
 * @param {Object} params
 * @param {import('socket.io-client').Socket | null} params.socket - Active authenticated Socket.io client
 * @param {string} params.roomId - Active meeting room ID
 * @param {Function} [params.onNotification] - Callback to show subtle UI toast messages
 */
export function useWebRTC({ socket, roomId, onNotification }) {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({}); // { [socketId]: MediaStream }
  const [peerStates, setPeerStates] = useState({}); // { [socketId]: connectionState }

  const [isMicOn, setIsMicOn] = useState(true);
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [isMediaReady, setIsMediaReady] = useState(false);

  // Screen sharing state
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const screenStreamRef = useRef(null);
  const cameraWasOnBeforeShareRef = useRef(false);

  // Permission & Device Status
  const [permissionStatus, setPermissionStatus] = useState('prompt'); // 'prompt' | 'granted' | 'denied' | 'unavailable'
  const [permissionError, setPermissionError] = useState(null);

  // Refs for stable lifecycle & multi-peer connection management
  const peerConnectionsRef = useRef(new Map()); // Map<socketId, RTCPeerConnection>
  const candidateQueuesRef = useRef(new Map()); // Map<socketId, RTCIceCandidateInit[]>
  const localStreamRef = useRef(null);
  const localMediaPromiseRef = useRef(null); // Single shared initialization promise for the lifetime of the meeting

  // Phase 2: Recovery & retry tracking refs
  const restartAttemptsRef = useRef(new Map()); // Map<socketId, number>
  const isRestartingRef = useRef(new Map()); // Map<socketId, boolean>
  const disconnectTimersRef = useRef(new Map()); // Map<socketId, NodeJS.Timeout>
  const restartTimersRef = useRef(new Map()); // Map<socketId, NodeJS.Timeout>

  // Keep stable refs for access inside callbacks without triggering recreation
  const socketRef = useRef(socket);
  useEffect(() => {
    socketRef.current = socket;
  }, [socket]);

  const roomIdRef = useRef(roomId);
  useEffect(() => {
    roomIdRef.current = roomId;
  }, [roomId]);

  const isCameraOnRef = useRef(isCameraOn);
  useEffect(() => {
    isCameraOnRef.current = isCameraOn;
  }, [isCameraOn]);

  const isScreenSharingRef = useRef(isScreenSharing);
  useEffect(() => {
    isScreenSharingRef.current = isScreenSharing;
  }, [isScreenSharing]);

  const onNotificationRef = useRef(onNotification);
  useEffect(() => {
    onNotificationRef.current = onNotification;
  }, [onNotification]);

  /**
   * Attach or replace local tracks on a specific peer connection.
   * Handles audio and video, preventing duplicate senders.
   * Crucial: Respects active screen sharing so camera initialization never clobbers screen tracks.
   */
  const attachLocalTracksToPeer = useCallback((pc, targetSocketId) => {
    if (!pc || pc.connectionState === 'closed') return;
    const stream = localStreamRef.current;
    if (!stream) return;

    const senders = pc.getSenders();
    const audioTrack = stream.getAudioTracks()[0];
    const cameraTrack = stream.getVideoTracks()[0];

    // 1. Audio track
    if (audioTrack) {
      const audioSender = senders.find((s) => s.track && s.track.kind === 'audio');
      if (audioSender) {
        if (audioSender.track !== audioTrack) {
          audioSender.replaceTrack(audioTrack).catch((err) => {
            console.warn(`[WebRTC Mesh] replaceTrack audio error for ${targetSocketId}:`, err);
          });
        }
      } else {
        try {
          console.log(`[WebRTC Mesh] Adding audio track to peer ${targetSocketId}`);
          pc.addTrack(audioTrack, stream);
        } catch (err) {
          console.warn(`[WebRTC Mesh] addTrack audio error for ${targetSocketId}:`, err);
        }
      }
    }

    // 2. Video track: inspect active screen sharing first!
    const activeVideoTrack =
      isScreenSharingRef.current && screenStreamRef.current
        ? screenStreamRef.current.getVideoTracks()[0]
        : cameraTrack;

    if (activeVideoTrack) {
      const videoSender = senders.find((s) => s.track && s.track.kind === 'video');
      if (videoSender) {
        if (videoSender.track !== activeVideoTrack) {
          videoSender.replaceTrack(activeVideoTrack).catch((err) => {
            console.warn(`[WebRTC Mesh] replaceTrack video error for ${targetSocketId}:`, err);
          });
        }
      } else {
        try {
          console.log(
            `[WebRTC Mesh] Adding video track (${activeVideoTrack.label}) to peer ${targetSocketId}`
          );
          pc.addTrack(activeVideoTrack, stream);
        } catch (err) {
          console.warn(`[WebRTC Mesh] addTrack video error for ${targetSocketId}:`, err);
        }
      }
    }
  }, []);

  /**
   * Retroactively attach local tracks to all existing peer connections.
   * Invoked when getUserMedia resolves after peers have already been registered.
   */
  const attachLocalTracksToExistingPeers = useCallback(
    (stream) => {
      if (!stream) return;
      console.log(
        `[WebRTC Mesh] Retroactively attaching local tracks to ${peerConnectionsRef.current.size} active peers`
      );
      peerConnectionsRef.current.forEach((pc, targetSocketId) => {
        attachLocalTracksToPeer(pc, targetSocketId);
      });
    },
    [attachLocalTracksToPeer]
  );

  /**
   * Single shared local media initialization promise.
   * Ensures getUserMedia() runs only once per meeting lifecycle without races.
   */
  const initLocalMedia = useCallback(async () => {
    if (localMediaPromiseRef.current) {
      return localMediaPromiseRef.current;
    }

    localMediaPromiseRef.current = (async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setPermissionStatus('unavailable');
          setPermissionError('Media devices are not supported on this browser context.');
          if (onNotificationRef.current) {
            onNotificationRef.current('Camera and microphone are not supported on this browser.');
          }
          setIsMediaReady(true);
          return null;
        }

        console.log('[WebRTC Mesh] Requesting local camera and microphone permissions...');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            facingMode: 'user',
          },
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

        console.log('[WebRTC Mesh] Local MediaStream acquired successfully:', stream.id);
        localStreamRef.current = stream;
        setLocalStream(stream);
        setPermissionStatus('granted');
        setPermissionError(null);
        setIsMediaReady(true);

        // Retroactively attach tracks to any peers created before getUserMedia resolved
        attachLocalTracksToExistingPeers(stream);

        return stream;
      } catch (err) {
        console.warn('[WebRTC Mesh] getUserMedia failed:', err.name, err.message);

        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setPermissionStatus('denied');
          setPermissionError(
            'Camera and microphone access was denied. You can still remain in the meeting, but others will not receive your media.'
          );
          if (onNotificationRef.current) {
            onNotificationRef.current('Camera and microphone access was denied. You can still join the call.');
          }
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          setPermissionStatus('unavailable');
          setPermissionError('No camera or microphone found on your device.');
          if (onNotificationRef.current) {
            onNotificationRef.current('No camera or microphone hardware found.');
          }
        } else {
          setPermissionStatus('unavailable');
          setPermissionError(`Media device error: ${err.message}`);
          if (onNotificationRef.current) {
            onNotificationRef.current('Unable to access media devices.');
          }
        }
        setIsMediaReady(true);
        return null;
      }
    })();

    return localMediaPromiseRef.current;
  }, [attachLocalTracksToExistingPeers]);

  /**
   * Process queued ICE candidates for a specific peer
   */
  const processCandidateQueue = useCallback(async (targetSocketId, pc) => {
    if (!pc || pc.connectionState === 'closed') return;
    const queue = candidateQueuesRef.current.get(targetSocketId) || [];
    candidateQueuesRef.current.set(targetSocketId, []);
    for (const candidate of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.warn(`[WebRTC Mesh] Failed to add queued ICE candidate for ${targetSocketId}:`, err);
      }
    }
  }, []);

  /**
   * Clears recovery timers for a specific peer.
   */
  const clearPeerRecoveryTimers = useCallback((targetSocketId) => {
    if (disconnectTimersRef.current.has(targetSocketId)) {
      clearTimeout(disconnectTimersRef.current.get(targetSocketId));
      disconnectTimersRef.current.delete(targetSocketId);
    }
    if (restartTimersRef.current.has(targetSocketId)) {
      clearTimeout(restartTimersRef.current.get(targetSocketId));
      restartTimersRef.current.delete(targetSocketId);
    }
  }, []);

  /**
   * Phase 2: Controlled ICE Restart with Retry Limits & Renegotiation Loop Prevention.
   * Restarts ICE gathering on the peer connection, updates local description,
   * and relays the new offer to the remote peer.
   */
  const triggerIceRestart = useCallback(
    async (targetSocketId) => {
      if (!targetSocketId) return;

      const pc = peerConnectionsRef.current.get(targetSocketId);
      if (!pc || pc.connectionState === 'closed') {
        return;
      }

      // 1. Guard: Prevent duplicate in-flight restarts for the same peer
      if (isRestartingRef.current.get(targetSocketId)) {
        console.log(`[WebRTC Recovery] ICE restart already in progress for peer: ${targetSocketId}`);
        return;
      }

      // 2. Retry limit: Stop infinite loops
      const currentAttempts = restartAttemptsRef.current.get(targetSocketId) || 0;
      if (currentAttempts >= MAX_ICE_RESTART_ATTEMPTS) {
        console.warn(
          `[WebRTC Recovery] Max ICE restart attempts (${MAX_ICE_RESTART_ATTEMPTS}) reached for peer: ${targetSocketId}`
        );
        isRestartingRef.current.delete(targetSocketId);
        setPeerStates((prev) => ({ ...prev, [targetSocketId]: 'failed' }));
        if (onNotificationRef.current) {
          onNotificationRef.current('Connection lost. Unable to reconnect with participant.');
        }
        setRemoteStreams((prev) => {
          const updated = { ...prev };
          delete updated[targetSocketId];
          return updated;
        });
        return;
      }

      isRestartingRef.current.set(targetSocketId, true);
      restartAttemptsRef.current.set(targetSocketId, currentAttempts + 1);

      console.log(
        `[WebRTC Recovery] Initiating ICE restart for peer ${targetSocketId} (attempt ${
          currentAttempts + 1
        }/${MAX_ICE_RESTART_ATTEMPTS})`
      );
      setPeerStates((prev) => ({ ...prev, [targetSocketId]: 'reconnecting' }));

      try {
        // Trigger ICE restart on peer connection if supported
        if (typeof pc.restartIce === 'function') {
          pc.restartIce();
        }

        // If signaling state is not stable, back off and schedule a retry
        if (pc.signalingState !== 'stable') {
          console.warn(
            `[WebRTC Recovery] Signaling state not stable (${pc.signalingState}) for ${targetSocketId}; scheduling retry`
          );
          const delay = Math.min(1000 * Math.pow(1.5, currentAttempts), 4000);
          const timer = setTimeout(() => {
            isRestartingRef.current.set(targetSocketId, false);
            triggerIceRestart(targetSocketId);
          }, delay);
          restartTimersRef.current.set(targetSocketId, timer);
          return;
        }

        const offer = await pc.createOffer({ iceRestart: true });
        if (pc.signalingState !== 'stable') {
          isRestartingRef.current.set(targetSocketId, false);
          return;
        }

        await pc.setLocalDescription(offer);
        console.log(
          `[WebRTC Recovery] Local restart offer set for peer ${targetSocketId}, relaying via WebSocket signaling`
        );

        if (socketRef.current) {
          socketRef.current.emit('webrtc-offer', {
            targetSocketId,
            offer,
            roomId: roomIdRef.current,
          });
        }
      } catch (err) {
        console.error(`[WebRTC Recovery] Error during ICE restart for peer ${targetSocketId}:`, err);
        isRestartingRef.current.set(targetSocketId, false);

        if (currentAttempts + 1 < MAX_ICE_RESTART_ATTEMPTS) {
          const delay = Math.min(1000 * Math.pow(1.5, currentAttempts + 1), 5000);
          const timer = setTimeout(() => {
            triggerIceRestart(targetSocketId);
          }, delay);
          restartTimersRef.current.set(targetSocketId, timer);
        } else {
          setPeerStates((prev) => ({ ...prev, [targetSocketId]: 'failed' }));
          setRemoteStreams((prev) => {
            const updated = { ...prev };
            delete updated[targetSocketId];
            return updated;
          });
        }
      }
    },
    []
  );

  /**
   * Create and configure RTCPeerConnection for a remote peer in the mesh.
   * IDEMPOTENT: If an active peer already exists, reuse it instead of destroying it.
   */
  const createPeerConnection = useCallback(
    (targetSocketId) => {
      if (!targetSocketId) return null;

      // 1. If connection already exists and is active, reuse it
      if (peerConnectionsRef.current.has(targetSocketId)) {
        const existingPc = peerConnectionsRef.current.get(targetSocketId);
        if (existingPc && existingPc.connectionState !== 'closed') {
          console.log(`[WebRTC Mesh] Reusing existing RTCPeerConnection for ${targetSocketId}`);
          attachLocalTracksToPeer(existingPc, targetSocketId);
          return existingPc;
        }
      }

      console.log(`[WebRTC Mesh] Initializing new RTCPeerConnection for peer: ${targetSocketId}`);
      const pc = new RTCPeerConnection(getRTCConfig());
      peerConnectionsRef.current.set(targetSocketId, pc);

      if (!candidateQueuesRef.current.has(targetSocketId)) {
        candidateQueuesRef.current.set(targetSocketId, []);
      }

      setPeerStates((prev) => ({ ...prev, [targetSocketId]: 'connecting' }));

      // Attach local media tracks if available
      attachLocalTracksToPeer(pc, targetSocketId);

      // Handle incoming remote media tracks
      pc.ontrack = (event) => {
        console.log(
          `[WebRTC Mesh] Remote track (${event.track.kind}) received from peer: ${targetSocketId}`
        );
        const [incomingStream] = event.streams;
        if (incomingStream) {
          console.log(
            `[WebRTC Mesh] Remote MediaStream attached for peer: ${targetSocketId} (stream: ${incomingStream.id})`
          );
          setRemoteStreams((prev) => ({
            ...prev,
            [targetSocketId]: incomingStream,
          }));
        }
      };

      // Handle ICE Candidate generation
      pc.onicecandidate = (event) => {
        if (event.candidate && socketRef.current) {
          socketRef.current.emit('webrtc-ice-candidate', {
            targetSocketId,
            candidate: event.candidate,
            roomId: roomIdRef.current,
          });
        }
      };

      // Handle Connection State and ICE Connection State changes with Phase 2 Recovery
      const handleStateTransition = () => {
        if (!pc || pc.connectionState === 'closed') return;
        const connState = pc.connectionState;
        const iceState = pc.iceConnectionState;

        console.log(
          `[WebRTC Mesh] Peer ${targetSocketId} state transition -> connection: ${connState}, ice: ${iceState}`
        );

        // 1. Fully connected or successfully recovered
        if (
          connState === 'connected' ||
          iceState === 'connected' ||
          iceState === 'completed'
        ) {
          clearPeerRecoveryTimers(targetSocketId);
          restartAttemptsRef.current.delete(targetSocketId);
          isRestartingRef.current.delete(targetSocketId);
          setPeerStates((prev) => ({
            ...prev,
            [targetSocketId]: 'connected',
          }));
          return;
        }

        // 2. Failed state: Immediately attempt ICE restart
        if (connState === 'failed' || iceState === 'failed') {
          clearPeerRecoveryTimers(targetSocketId);
          triggerIceRestart(targetSocketId);
          return;
        }

        // 3. Disconnected state: Transient network interruption -> Start grace period
        if (connState === 'disconnected' || iceState === 'disconnected') {
          setPeerStates((prev) => ({
            ...prev,
            [targetSocketId]: 'reconnecting',
          }));

          if (!disconnectTimersRef.current.has(targetSocketId)) {
            const timer = setTimeout(() => {
              disconnectTimersRef.current.delete(targetSocketId);
              const activePc = peerConnectionsRef.current.get(targetSocketId);
              if (
                activePc &&
                activePc.connectionState !== 'closed' &&
                (activePc.connectionState === 'disconnected' ||
                  activePc.iceConnectionState === 'disconnected')
              ) {
                console.log(
                  `[WebRTC Recovery] Disconnect grace timer expired for peer ${targetSocketId}. Triggering ICE restart.`
                );
                triggerIceRestart(targetSocketId);
              }
            }, ICE_DISCONNECT_GRACE_MS);
            disconnectTimersRef.current.set(targetSocketId, timer);
          }
          return;
        }

        // 4. Closed state
        if (connState === 'closed' || iceState === 'closed') {
          clearPeerRecoveryTimers(targetSocketId);
          restartAttemptsRef.current.delete(targetSocketId);
          isRestartingRef.current.delete(targetSocketId);
          setPeerStates((prev) => ({
            ...prev,
            [targetSocketId]: 'closed',
          }));
          setRemoteStreams((prev) => {
            const updated = { ...prev };
            delete updated[targetSocketId];
            return updated;
          });
          return;
        }

        // 5. Connecting / checking
        if (connState === 'connecting' || iceState === 'checking') {
          setPeerStates((prev) => ({
            ...prev,
            [targetSocketId]: isRestartingRef.current.get(targetSocketId)
              ? 'reconnecting'
              : 'connecting',
          }));
        }
      };

      pc.onconnectionstatechange = handleStateTransition;
      pc.oniceconnectionstatechange = handleStateTransition;

      // Safe renegotiation handling to avoid recursive offer loops
      let isNegotiating = false;
      pc.onnegotiationneeded = async () => {
        if (isNegotiating || pc.signalingState !== 'stable') {
          return;
        }
        try {
          isNegotiating = true;
          console.log(`[WebRTC Mesh] onnegotiationneeded for peer: ${targetSocketId}`);
          const offer = await pc.createOffer();
          if (pc.signalingState !== 'stable') return;
          await pc.setLocalDescription(offer);
          if (socketRef.current) {
            socketRef.current.emit('webrtc-offer', {
              targetSocketId,
              offer,
              roomId: roomIdRef.current,
            });
          }
        } catch (err) {
          console.warn(`[WebRTC Mesh] Renegotiation error for ${targetSocketId}:`, err);
        } finally {
          isNegotiating = false;
        }
      };

      return pc;
    },
    [attachLocalTracksToPeer, clearPeerRecoveryTimers, triggerIceRestart]
  );

  /**
   * Deterministic Offer: Existing participant initiates WebRTC Offer to newly joined peer
   */
  const initiateOffer = useCallback(
    async (targetSocketId) => {
      if (!targetSocketId) return;

      try {
        console.log(`[WebRTC Mesh] Initiating WebRTC offer to peer: ${targetSocketId}`);
        const pc = createPeerConnection(targetSocketId);
        if (!pc) return;

        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });

        await pc.setLocalDescription(offer);
        console.log(`[WebRTC Mesh] Local offer description set for peer ${targetSocketId}, relaying via Socket.io`);

        if (socketRef.current) {
          socketRef.current.emit('webrtc-offer', {
            targetSocketId,
            offer,
            roomId: roomIdRef.current,
          });
        }
      } catch (err) {
        console.error(`[WebRTC Mesh] Failed to initiate offer to peer ${targetSocketId}:`, err);
      }
    },
    [createPeerConnection]
  );

  /**
   * Responder: Receive Offer from existing participant, create and send Answer
   */
  const handleReceiveOffer = useCallback(
    async ({ senderSocketId, offer }) => {
      if (!senderSocketId || !offer) return;

      try {
        console.log(`[WebRTC Mesh] Handling received offer from peer: ${senderSocketId}`);
        const pc = createPeerConnection(senderSocketId);
        if (!pc || pc.connectionState === 'closed') return;

        // Glare / Perfect negotiation collision resolution:
        // If an offer arrives while we have an uncompleted local offer, rollback local description
        if (pc.signalingState !== 'stable') {
          console.warn(
            `[WebRTC Mesh] Offer collision detected for peer ${senderSocketId} (state: ${pc.signalingState})`
          );
          try {
            await pc.setLocalDescription({ type: 'rollback' });
          } catch (rollbackErr) {
            console.warn('[WebRTC Mesh] Rollback error:', rollbackErr);
          }
        }

        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        console.log(`[WebRTC Mesh] Remote description (offer) set for peer ${senderSocketId}`);

        await processCandidateQueue(senderSocketId, pc);

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        console.log(`[WebRTC Mesh] Local answer description set for peer ${senderSocketId}, relaying via Socket.io`);

        // Reset in-flight restart flag on successful response
        isRestartingRef.current.set(senderSocketId, false);

        if (socketRef.current) {
          socketRef.current.emit('webrtc-answer', {
            targetSocketId: senderSocketId,
            answer,
            roomId: roomIdRef.current,
          });
        }
      } catch (err) {
        console.error(`[WebRTC Mesh] Failed to handle received offer from peer ${senderSocketId}:`, err);
      }
    },
    [createPeerConnection, processCandidateQueue]
  );

  /**
   * Initiator: Receive Answer from responder and set remote description
   */
  const handleReceiveAnswer = useCallback(
    async ({ senderSocketId, answer }) => {
      if (!senderSocketId || !answer) return;

      try {
        console.log(`[WebRTC Mesh] Handling received answer from peer: ${senderSocketId}`);
        const pc = peerConnectionsRef.current.get(senderSocketId);
        if (!pc || pc.connectionState === 'closed') {
          console.warn(`[WebRTC Mesh] No active RTCPeerConnection found for answer from ${senderSocketId}`);
          return;
        }

        // Only apply answer if peer connection is expecting an answer
        if (pc.signalingState !== 'have-local-offer') {
          console.warn(
            `[WebRTC Mesh] Ignoring answer in unexpected signaling state (${pc.signalingState}) from ${senderSocketId}`
          );
          return;
        }

        await pc.setRemoteDescription(new RTCSessionDescription(answer));
        console.log(`[WebRTC Mesh] Remote description (answer) set for peer ${senderSocketId}`);

        await processCandidateQueue(senderSocketId, pc);

        // Clear in-flight restart flag
        isRestartingRef.current.set(senderSocketId, false);
      } catch (err) {
        console.error(`[WebRTC Mesh] Failed to handle received answer from peer ${senderSocketId}:`, err);
        isRestartingRef.current.set(senderSocketId, false);
      }
    },
    [processCandidateQueue]
  );

  /**
   * Receive and route ICE Candidate to the appropriate peer connection
   */
  const handleReceiveIceCandidate = useCallback(async ({ senderSocketId, candidate }) => {
    if (!senderSocketId || !candidate) return;

    const pc = peerConnectionsRef.current.get(senderSocketId);
    if (!pc || pc.connectionState === 'closed') {
      return;
    }

    if (!pc.remoteDescription || !pc.remoteDescription.type) {
      // Queue candidate until remote description is set (bounded to 50 items to prevent memory leaks)
      const queue = candidateQueuesRef.current.get(senderSocketId) || [];
      if (queue.length < 50) {
        queue.push(candidate);
        candidateQueuesRef.current.set(senderSocketId, queue);
      }
      return;
    }

    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (err) {
      console.warn(`[WebRTC Mesh] Failed to add ICE candidate for peer ${senderSocketId}:`, err);
    }
  }, []);

  /**
   * Explicit synchronous binding of WebRTC signaling listeners to a socket instance.
   * Enables pre-registering listeners before socket.connect() / join-room.
   */
  const attachSignalingListeners = useCallback(
    (socketInstance) => {
      if (!socketInstance) return;
      console.log(`[WebRTC Mesh] Attaching signaling listeners to socket instance: ${socketInstance.id || 'unconnected'}`);
      socketInstance.off('webrtc-offer', handleReceiveOffer);
      socketInstance.off('webrtc-answer', handleReceiveAnswer);
      socketInstance.off('webrtc-ice-candidate', handleReceiveIceCandidate);

      socketInstance.on('webrtc-offer', handleReceiveOffer);
      socketInstance.on('webrtc-answer', handleReceiveAnswer);
      socketInstance.on('webrtc-ice-candidate', handleReceiveIceCandidate);
    },
    [handleReceiveOffer, handleReceiveAnswer, handleReceiveIceCandidate]
  );

  /**
   * Cleanly close and remove a single peer connection (e.g. when participant leaves)
   */
  const closePeerConnection = useCallback((targetSocketId) => {
    if (!targetSocketId) return;
    console.log(`[WebRTC Mesh] Cleaning up peer connection for left peer: ${targetSocketId}`);

    clearPeerRecoveryTimers(targetSocketId);
    restartAttemptsRef.current.delete(targetSocketId);
    isRestartingRef.current.delete(targetSocketId);

    const pc = peerConnectionsRef.current.get(targetSocketId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.oniceconnectionstatechange = null;
      pc.onnegotiationneeded = null;
      try {
        pc.close();
      } catch (e) {
        // ignore close error on stale peer
      }
      peerConnectionsRef.current.delete(targetSocketId);
    }

    candidateQueuesRef.current.delete(targetSocketId);

    setRemoteStreams((prev) => {
      const updated = { ...prev };
      delete updated[targetSocketId];
      return updated;
    });

    setPeerStates((prev) => {
      const updated = { ...prev };
      delete updated[targetSocketId];
      return updated;
    });
  }, [clearPeerRecoveryTimers]);

  /**
   * Toggle local microphone track
   */
  const toggleMic = useCallback(() => {
    if (localStreamRef.current) {
      const audioTracks = localStreamRef.current.getAudioTracks();
      if (audioTracks.length > 0) {
        const nextState = !audioTracks[0].enabled;
        audioTracks.forEach((track) => {
          track.enabled = nextState;
        });
        setIsMicOn(nextState);

        if (socketRef.current) {
          socketRef.current.emit('user-toggle-media', {
            roomId: roomIdRef.current,
            isMicOn: nextState,
            isCameraOn: isCameraOnRef.current,
          });
        }
        return nextState;
      }
    }
    const fallback = !isMicOn;
    setIsMicOn(fallback);
    return fallback;
  }, [isMicOn]);

  /**
   * Toggle local camera track
   */
  const toggleCamera = useCallback(() => {
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks();
      if (videoTracks.length > 0) {
        const nextState = !videoTracks[0].enabled;
        videoTracks.forEach((track) => {
          track.enabled = nextState;
        });
        setIsCameraOn(nextState);

        if (socketRef.current) {
          socketRef.current.emit('user-toggle-media', {
            roomId: roomIdRef.current,
            isMicOn,
            isCameraOn: nextState,
          });
        }
        return nextState;
      }
    }
    const fallback = !isCameraOn;
    setIsCameraOn(fallback);
    return fallback;
  }, [isCameraOn, isMicOn]);

  /**
   * Internal: replace the video sender track across all active peer connections.
   * @param {MediaStreamTrack|null} track - The track to send, or null to send silence/black
   */
  const replaceVideoTrackOnAllPeers = useCallback((track) => {
    peerConnectionsRef.current.forEach((pc, socketId) => {
      const sender = pc.getSenders().find((s) => s.track && s.track.kind === 'video');
      if (sender) {
        sender
          .replaceTrack(track)
          .then(() => {
            console.log(
              `[WebRTC Screen Share] Replaced video track on peer ${socketId} with: ${
                track ? track.label : 'null'
              }`
            );
          })
          .catch((err) => {
            console.warn(`[WebRTC Screen Share] replaceTrack failed for peer ${socketId}:`, err);
          });
      }
    });
  }, []);

  /**
   * Stop screen sharing and restore the camera track.
   * Safe to call from track.onended (browser stop button) or from user click.
   */
  const stopScreenShare = useCallback(
    (restoreCamera) => {
      console.log('[WebRTC Screen Share] Stopping screen share...');

      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((track) => {
          track.onended = null;
          track.stop();
        });
        screenStreamRef.current = null;
      }

      const shouldRestoreCamera =
        restoreCamera !== undefined ? restoreCamera : cameraWasOnBeforeShareRef.current;

      if (shouldRestoreCamera && localStreamRef.current) {
        const cameraTrack = localStreamRef.current.getVideoTracks()[0];
        if (cameraTrack) {
          cameraTrack.enabled = true;
          replaceVideoTrackOnAllPeers(cameraTrack);
          setIsCameraOn(true);
          console.log('[WebRTC Screen Share] Camera track restored after screen share stop.');
        }
      } else {
        if (localStreamRef.current) {
          const cameraTrack = localStreamRef.current.getVideoTracks()[0];
          if (cameraTrack) {
            cameraTrack.enabled = false;
            replaceVideoTrackOnAllPeers(cameraTrack);
          }
        }
        setIsCameraOn(false);
      }

      if (socketRef.current) {
        socketRef.current.emit('screen-share-stop', { roomId: roomIdRef.current });
      }

      setIsScreenSharing(false);
      cameraWasOnBeforeShareRef.current = false;
    },
    [replaceVideoTrackOnAllPeers]
  );

  /**
   * Start screen sharing.
   * Requests server approval first (one-sharer-per-room), then calls getDisplayMedia().
   * Uses RTCRtpSender.replaceTrack() — no new peer connections created.
   */
  const startScreenShare = useCallback(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      const msg = 'Screen sharing is not supported by this browser.';
      if (onNotificationRef.current) onNotificationRef.current(msg);
      return { success: false, error: msg };
    }

    const currentSocket = socketRef.current;
    if (!currentSocket) {
      return { success: false, error: 'Not connected to meeting.' };
    }

    if (isScreenSharing) {
      stopScreenShare();
      return { success: true };
    }

    return new Promise((resolve) => {
      const onStarted = async (data) => {
        currentSocket.off('screen-share-denied', onDenied);

        try {
          console.log('[WebRTC Screen Share] Server approved screen share. Calling getDisplayMedia...');
          const screenStream = await navigator.mediaDevices.getDisplayMedia({
            video: {
              displaySurface: 'monitor',
              width: { ideal: 1920 },
              height: { ideal: 1080 },
              frameRate: { ideal: 30 },
            },
            audio: false,
          });

          screenStreamRef.current = screenStream;
          const screenTrack = screenStream.getVideoTracks()[0];

          cameraWasOnBeforeShareRef.current = isCameraOnRef.current;
          replaceVideoTrackOnAllPeers(screenTrack);

          screenTrack.onended = () => {
            console.log('[WebRTC Screen Share] Browser native stop triggered (track.onended).');
            stopScreenShare(cameraWasOnBeforeShareRef.current);
          };

          setIsScreenSharing(true);
          console.log('[WebRTC Screen Share] Screen sharing started successfully.');
          resolve({ success: true, stream: screenStream });
        } catch (err) {
          console.warn('[WebRTC Screen Share] getDisplayMedia failed:', err.name, err.message);
          currentSocket.emit('screen-share-stop', { roomId: roomIdRef.current });

          let userMessage = 'Screen sharing failed.';
          if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
            userMessage = 'Screen sharing permission was denied.';
          } else if (err.name === 'NotSupportedError') {
            userMessage = 'Screen sharing is not supported by this browser.';
          } else if (err.name === 'AbortError') {
            userMessage = null;
            currentSocket.emit('screen-share-stop', { roomId: roomIdRef.current });
          }

          if (userMessage && onNotificationRef.current) onNotificationRef.current(userMessage);
          resolve({ success: false, error: userMessage });
        }
      };

      const onDenied = ({ reason, sharerName }) => {
        currentSocket.off('screen-share-started', onStarted);
        console.log('[WebRTC Screen Share] Screen share denied by server:', reason);
        resolve({ success: false, error: reason, denied: true, sharerName });
      };

      currentSocket.once('screen-share-started', onStarted);
      currentSocket.once('screen-share-denied', onDenied);

      currentSocket.emit('screen-share-request', { roomId: roomIdRef.current });

      setTimeout(() => {
        currentSocket.off('screen-share-started', onStarted);
        currentSocket.off('screen-share-denied', onDenied);
        resolve({ success: false, error: 'Screen share request timed out.' });
      }, 8000);
    });
  }, [isScreenSharing, stopScreenShare, replaceVideoTrackOnAllPeers]);

  /**
   * Complete WebRTC cleanup on component unmount
   */
  const cleanup = useCallback(() => {
    console.log('[WebRTC Mesh] Executing complete WebRTC cleanup for all mesh peers...');

    // Clear all recovery & disconnect timers
    disconnectTimersRef.current.forEach((timer) => clearTimeout(timer));
    disconnectTimersRef.current.clear();
    restartTimersRef.current.forEach((timer) => clearTimeout(timer));
    restartTimersRef.current.clear();
    restartAttemptsRef.current.clear();
    isRestartingRef.current.clear();

    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
      screenStreamRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        console.log(`[WebRTC Mesh] Stopping local ${track.kind} track`);
        track.stop();
      });
      localStreamRef.current = null;
    }
    localMediaPromiseRef.current = null;

    peerConnectionsRef.current.forEach((pc, socketId) => {
      console.log(`[WebRTC Mesh] Closing peer connection for: ${socketId}`);
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.oniceconnectionstatechange = null;
      pc.onnegotiationneeded = null;
      try {
        pc.close();
      } catch (e) {
        // ignore
      }
    });

    peerConnectionsRef.current.clear();
    candidateQueuesRef.current.clear();

    setLocalStream(null);
    setRemoteStreams({});
    setPeerStates({});
    setIsScreenSharing(false);
    setIsMediaReady(false);
  }, []);

  // Initialize local media on initial hook mount
  useEffect(() => {
    initLocalMedia();

    return () => {
      cleanup();
    };
  }, [initLocalMedia, cleanup]);

  // Bind Socket.io Signalling Listeners if socket prop changes
  useEffect(() => {
    if (!socket) return;
    attachSignalingListeners(socket);

    return () => {
      socket.off('webrtc-offer', handleReceiveOffer);
      socket.off('webrtc-answer', handleReceiveAnswer);
      socket.off('webrtc-ice-candidate', handleReceiveIceCandidate);
    };
  }, [socket, attachSignalingListeners, handleReceiveOffer, handleReceiveAnswer, handleReceiveIceCandidate]);

  return {
    localStream,
    remoteStreams,
    peerStates,
    isMicOn,
    isCameraOn,
    isMediaReady,
    permissionStatus,
    permissionError,
    isScreenSharing,
    initLocalMedia,
    initiateOffer,
    handleReceiveOffer,
    handleReceiveAnswer,
    handleReceiveIceCandidate,
    attachSignalingListeners,
    closePeerConnection,
    triggerIceRestart,
    toggleMic,
    toggleCamera,
    startScreenShare,
    stopScreenShare,
    cleanup,
  };
}
