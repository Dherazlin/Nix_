import React, { useEffect, useRef, useCallback } from 'react';
import { Mic, MicOff, VideoOff, Crown, WifiOff, Loader2 } from 'lucide-react';
import Avatar from '../common/Avatar';

/**
 * Nix VideoTile — renders one participant's video, audio, and status overlays.
 *
 * Audio fix (Phase 1):
 *   A hidden <audio> element always handles remote audio independently of camera state.
 *
 * srcObject fix (Phase 1):
 *   Ref-callback pattern assigns stream on every mount and distinct stream reference change.
 */
export default function VideoTile({ participant, stream, peerState = 'connected', isSelf = false }) {
  const { name, avatar, initials, isHost, isMicOn, isCameraOn, isSpeaking } = participant;

  const audioRef = useRef(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || isSelf) return;
    if (stream && el.srcObject !== stream) {
      el.srcObject = stream;
      el.play().catch((err) => {
        console.warn('[VideoTile] audio.play() blocked:', err.name);
      });
    } else if (!stream) {
      el.srcObject = null;
    }
  }, [stream, isSelf]);

  const hasVideoStream = Boolean(
    stream &&
      stream.getVideoTracks &&
      stream.getVideoTracks().filter((t) => t.readyState === 'live').length > 0 &&
      isCameraOn
  );

  const videoRefCallback = useCallback(
    (el) => {
      if (!el) return;
      if (el.srcObject !== stream) el.srcObject = stream || null;
    },
    [stream]
  );

  const displayName = isSelf
    ? name?.endsWith('(You)') ? name : `${name} (You)`
    : name?.replace(/\s*\(You\)$/, '') || 'Participant';

  return (
    <div
      className={`relative w-full h-full min-h-[200px] sm:min-h-[260px] md:min-h-[300px] rounded-2xl overflow-hidden flex items-center justify-center select-none transition-all duration-200`}
      style={{
        background: '#11101c',
        border: isSpeaking
          ? '1px solid rgba(182, 161, 245, 0.5)'
          : '1px solid rgba(57, 51, 79, 0.7)',
        boxShadow: isSpeaking
          ? '0 0 20px rgba(182, 161, 245, 0.12)'
          : 'none',
      }}
    >
      {/* Hidden audio for remote participants */}
      {!isSelf && (
        <audio ref={audioRef} autoPlay playsInline className="hidden" aria-hidden="true" />
      )}

      {/* Video / Camera Feed */}
      {isCameraOn ? (
        <div className="relative w-full h-full flex items-center justify-center" style={{ background: '#0a0916' }}>
          {hasVideoStream ? (
            <video
              ref={videoRefCallback}
              autoPlay
              playsInline
              muted={isSelf}
              className={`w-full h-full object-cover ${isSelf ? 'scale-x-[-1]' : ''}`}
            />
          ) : avatar ? (
            <img
              src={avatar}
              alt={name}
              className="w-full h-full object-cover opacity-90"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center" style={{ background: 'linear-gradient(145deg, #1f1a30, #171526)' }}>
              <Avatar name={name} initials={initials} size="2xl" isSpeaking={isSpeaking} />
            </div>
          )}
          {/* Vignette */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: 'linear-gradient(to top, rgba(10, 9, 22, 0.7) 0%, transparent 40%, rgba(10, 9, 22, 0.2) 100%)' }}
          />
        </div>
      ) : (
        /* Camera Off */
        <div className="flex flex-col items-center justify-center p-6 text-center animate-fade-in">
          <div className="relative mb-3">
            <Avatar name={name} initials={initials} size="2xl" isSpeaking={isSpeaking} />
            <div
              className="absolute -bottom-1 -right-1 p-1 rounded-full"
              style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.25)', color: '#f87171' }}
            >
              <VideoOff className="w-3 h-3" />
            </div>
          </div>
          <p className="text-[11px] text-nix-muted">Camera off</p>
        </div>
      )}

      {/* Speaking badge */}
      {isSpeaking && (
        <div
          className="absolute top-3 left-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold animate-pulse"
          style={{ background: 'rgba(182, 161, 245, 0.2)', border: '1px solid rgba(182, 161, 245, 0.35)', color: '#B6A1F5' }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-nix-lavender" />
          Speaking
        </div>
      )}

      {/* Connection state */}
      {!isSelf && (peerState === 'failed' || peerState === 'disconnected') && (
        <div
          className="absolute top-3 left-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-medium"
          style={{ background: 'rgba(239, 68, 68, 0.2)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#f87171' }}
        >
          <WifiOff className="w-3 h-3" />
          Disconnected
        </div>
      )}

      {!isSelf && (peerState === 'connecting' || peerState === 'reconnecting') && (
        <div
          className="absolute top-3 left-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-medium"
          style={{ background: 'rgba(251, 191, 36, 0.15)', border: '1px solid rgba(251, 191, 36, 0.25)', color: '#fcd34d' }}
        >
          <Loader2 className="w-3 h-3 animate-spin" />
          {peerState === 'reconnecting' ? 'Reconnecting…' : 'Connecting…'}
        </div>
      )}

      {/* Host badge */}
      {isHost && (
        <div className="absolute top-3 right-3 z-10">
          <div
            className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold"
            style={{ background: 'rgba(251, 191, 36, 0.15)', border: '1px solid rgba(251, 191, 36, 0.25)', color: '#fcd34d' }}
          >
            <Crown className="w-3 h-3" />
            Host
          </div>
        </div>
      )}

      {/* Bottom info bar */}
      <div className="absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between pointer-events-none">
        <div
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium backdrop-blur-md max-w-[85%]"
          style={{ background: 'rgba(23, 21, 38, 0.8)', border: '1px solid rgba(57, 51, 79, 0.6)', color: '#F8F3FF' }}
        >
          <span className="truncate">{displayName}</span>
        </div>

        <div
          className="p-1.5 rounded-lg backdrop-blur-md"
          style={{
            background: isMicOn ? 'rgba(23, 21, 38, 0.75)' : 'rgba(239, 68, 68, 0.2)',
            border: isMicOn ? '1px solid rgba(57, 51, 79, 0.5)' : '1px solid rgba(239, 68, 68, 0.3)',
            color: isMicOn ? '#B9B2CD' : '#f87171',
          }}
          title={isMicOn ? 'Mic on' : 'Muted'}
        >
          {isMicOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
        </div>
      </div>
    </div>
  );
}
