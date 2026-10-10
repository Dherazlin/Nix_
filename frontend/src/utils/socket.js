/**
 * Native FastAPI WebSocket wrapper for Nix Real-Time Nooks.
 * Replaces Socket.IO completely with browser-native WebSocket.
 *
 * Provides the event-driven interface expected by MeetingRoom.jsx and useWebRTC.js:
 * - on, off, once, emit, removeAllListeners
 * - connect, disconnect
 * - id, connected
 * - WebRTC signaling routing (offer, answer, ice-candidate)
 * - Nook room presence (user_joined, user_left, room-users)
 */

function getWebSocketUrl(roomId, token) {
  const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
  const apiUrl = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`;
  const customWsUrl = import.meta.env.VITE_SOCKET_URL;

  let wsBase;
  if (customWsUrl) {
    wsBase = customWsUrl.replace(/^http/, 'ws');
  } else {
    wsBase = apiUrl.replace(/^http/, 'ws');
  }

  // Remove trailing slashes and ensure nook path
  wsBase = wsBase.replace(/\/+$/, '');
  const path = wsBase.includes('/nooks')
    ? `${wsBase}/${encodeURIComponent(roomId)}/ws`
    : `${wsBase}/nooks/${encodeURIComponent(roomId)}/ws`;

  return `${path}?token=${encodeURIComponent(token || '')}`;
}

export class MeetingSocket {
  constructor(token, roomId = null) {
    this.token = token;
    this.roomId = roomId;
    this.ws = null;
    this.id = null;
    this.connected = false;
    this.listeners = new Map();
    this.queue = [];
    this.isManuallyClosed = false;
    this.reconnectTimer = null;
    this.reconnectAttempts = 0;

    // Backward-compatibility io stub for socket.io reconnect events
    this.io = {
      on: (event, handler) => this.on(`io:${event}`, handler),
      off: (event, handler) => this.off(`io:${event}`, handler),
    };
  }

  setRoomId(roomId) {
    this.roomId = roomId;
  }

  on(event, handler) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(handler);
    return this;
  }

  off(event, handler) {
    if (this.listeners.has(event)) {
      if (handler) {
        this.listeners.get(event).delete(handler);
      } else {
        this.listeners.delete(event);
      }
    }
    return this;
  }

  once(event, handler) {
    const wrapped = (...args) => {
      this.off(event, wrapped);
      handler(...args);
    };
    return this.on(event, wrapped);
  }

  removeAllListeners(event) {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
    return this;
  }

  emitEvent(event, ...args) {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach((cb) => {
        try {
          cb(...args);
        } catch (err) {
          console.error(`[MeetingSocket] Error in listener for "${event}":`, err);
        }
      });
    }
  }

  connect() {
    if (this.connected || (this.ws && this.ws.readyState === WebSocket.OPEN)) {
      return;
    }

    this.isManuallyClosed = false;
    if (!this.roomId || !this.token) {
      console.warn('[MeetingSocket] Cannot connect without roomId and token', {
        roomId: this.roomId,
        hasToken: Boolean(this.token),
      });
      return;
    }

    const wsUrl = getWebSocketUrl(this.roomId, this.token);
    console.log(`[MeetingSocket] Connecting native WebSocket to ${wsUrl.replace(/token=.+/, 'token=[REDACTED]')}`);

    try {
      this.ws = new WebSocket(wsUrl);
    } catch (err) {
      console.error('[MeetingSocket] Failed to construct WebSocket:', err);
      this.emitEvent('connect_error', err);
      return;
    }

    this.ws.onopen = () => {
      console.log('[MeetingSocket] Native WebSocket transport open.');
      this.reconnectAttempts = 0;
    };

    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const type = data.type || data.event || data.action;

        // 1. Initial Welcome Handshake
        if (type === 'welcome') {
          this.id = data.socketId || data.peerId || data.peer_id;
          this.connected = true;
          console.log(`[MeetingSocket] Handshake accepted. Assigned socket/peer ID: ${this.id}`);

          this.emitEvent('connect');
          if (Array.isArray(data.participants)) {
            this.emitEvent('room-users', { participants: data.participants, screenSharer: data.screenSharer, watchTogether: data.watchTogether || null });
            this.emitEvent('room_users', { participants: data.participants, screenSharer: data.screenSharer, watchTogether: data.watchTogether || null });
          }
          this.flushQueue();
          return;
        }

        // 2. Room Users Snapshot
        if (type === 'room-users' || type === 'room_users') {
          const list = data.participants || [];
          this.emitEvent('room-users', { participants: list, screenSharer: data.screenSharer, watchTogether: data.watchTogether || null });
          this.emitEvent('room_users', { participants: list, screenSharer: data.screenSharer, watchTogether: data.watchTogether || null });
          return;
        }

        // 3. User Joined
        if (type === 'user_joined' || type === 'participant-joined') {
          const participant = data.participant || data;
          this.emitEvent('user_joined', { participant });
          this.emitEvent('participant-joined', { participant });
          return;
        }

        // 4. User Left
        if (type === 'user_left' || type === 'participant-left') {
          const payload = {
            socketId: data.socketId || data.peer_id || data.peerId,
            userName: data.userName || data.name,
            userId: data.userId || data.user_id,
            ...data,
          };
          this.emitEvent('user_left', payload);
          this.emitEvent('participant-left', payload);
          return;
        }

        // 5. WebRTC Offer
        if (type === 'webrtc-offer' || type === 'webrtc_offer') {
          this.emitEvent('webrtc-offer', {
            senderSocketId: data.senderSocketId || data.sender_peer_id,
            offer: data.offer,
          });
          return;
        }

        // 6. WebRTC Answer
        if (type === 'webrtc-answer' || type === 'webrtc_answer') {
          this.emitEvent('webrtc-answer', {
            senderSocketId: data.senderSocketId || data.sender_peer_id,
            answer: data.answer,
          });
          return;
        }

        // 7. WebRTC ICE Candidate
        if (type === 'webrtc-ice-candidate' || type === 'webrtc_ice_candidate') {
          this.emitEvent('webrtc-ice-candidate', {
            senderSocketId: data.senderSocketId || data.sender_peer_id,
            candidate: data.candidate,
          });
          return;
        }

        // 8. Media Toggle
        if (type === 'user-toggle-media' || type === 'user_toggle_media') {
          this.emitEvent('user-toggle-media', {
            socketId: data.socketId || data.peer_id,
            isMicOn: data.isMicOn,
            isCameraOn: data.isCameraOn,
          });
          return;
        }

        // 9. Error
        if (type === 'error') {
          console.warn('[MeetingSocket] Server error:', data.message);
          this.emitEvent('error-message', { message: data.message });
          return;
        }

        // Default: dispatch raw type
        this.emitEvent(type, data);
      } catch (err) {
        console.error('[MeetingSocket] Error handling message:', err);
      }
    };

    this.ws.onerror = (err) => {
      console.warn('[MeetingSocket] WebSocket transport error:', err);
      this.emitEvent('connect_error', err);
    };

    this.ws.onclose = (event) => {
      console.log(`[MeetingSocket] WebSocket closed: code=${event.code} reason=${event.reason || 'none'}`);
      this.connected = false;
      this.emitEvent('disconnect', event.reason || 'closed');

      // Reconnect if closed unexpectedly (not user-initiated and not auth-failed)
      if (!this.isManuallyClosed && event.code !== 4401 && event.code !== 4403 && event.code !== 4404) {
        this.scheduleReconnect();
      }
    };
  }

  scheduleReconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.reconnectAttempts >= 5) {
      console.warn('[MeetingSocket] Max reconnect attempts reached.');
      return;
    }

    this.reconnectAttempts++;
    this.emitEvent('io:reconnect_attempt');

    const delay = Math.min(1000 * Math.pow(1.5, this.reconnectAttempts), 5000);
    this.reconnectTimer = setTimeout(() => {
      console.log(`[MeetingSocket] Reconnecting (attempt ${this.reconnectAttempts})...`);
      this.connect();
      this.emitEvent('io:reconnect');
    }, delay);
  }

  emit(event, data = {}) {
    if (event === 'join-room' && data.roomId) {
      this.roomId = data.roomId;
    }

    const payload = JSON.stringify({ type: event, ...data });

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(payload);
    } else {
      this.queue.push(payload);
      if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
        this.connect();
      }
    }
  }

  flushQueue() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    while (this.queue.length > 0) {
      const msg = this.queue.shift();
      try {
        this.ws.send(msg);
      } catch (e) {
        console.warn('[MeetingSocket] Failed to send queued message:', e);
      }
    }
  }

  disconnect() {
    this.isManuallyClosed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'leave-room', roomId: this.roomId }));
        }
        this.ws.close(1000, 'Client leave');
      } catch (e) {
        // ignore close exceptions
      }
      this.ws = null;
    }
    this.connected = false;
    this.id = null;
  }
}

/**
 * Creates and returns a native WebSocket instance tailored for Nook rooms.
 *
 * @param {string} token - JWT bearer token
 * @param {string|number} [roomId] - Optional Nook Room ID
 * @returns {MeetingSocket} Native WebSocket client wrapper
 */
export function createMeetingSocket(token, roomId = null) {
  return new MeetingSocket(token, roomId);
}
