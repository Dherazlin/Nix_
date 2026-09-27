/**
 * Centralized WebRTC Configuration for Joa
 * Provides public STUN servers for peer connection discovery.
 * TURN server configuration will be added in the WebRTC implementation task.
 */
export const rtcConfig = {
  iceServers: [
    {
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
        'stun:stun2.l.google.com:19302',
      ],
    },
  ],
  iceCandidatePoolSize: 10,
};
