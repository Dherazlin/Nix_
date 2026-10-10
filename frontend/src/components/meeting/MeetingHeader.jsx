import React, { useState } from 'react';
import { Copy, Check, Users, ShieldCheck } from 'lucide-react';

const NixLogoMark = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
    <path d="M5 3l14 9-14 9V3z" fill="currentColor" />
  </svg>
);

export default function MeetingHeader({
  roomId,
  meetingTitle = 'Nook',
  participantCount = 1,
  connectionStatus = 'connected',
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(roomId || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const statusConfig = {
    connected:    { dot: 'bg-emerald-400',      text: 'Connected',      border: 'rgba(52, 211, 153, 0.2)',  bg: 'rgba(52, 211, 153, 0.08)',  color: '#6ee7b7' },
    connecting:   { dot: 'bg-amber-400 animate-pulse', text: 'Connecting…',   border: 'rgba(251, 191, 36, 0.2)',  bg: 'rgba(251, 191, 36, 0.08)',  color: '#fcd34d' },
    reconnecting: { dot: 'bg-amber-400 animate-pulse', text: 'Reconnecting…', border: 'rgba(251, 191, 36, 0.2)',  bg: 'rgba(251, 191, 36, 0.08)',  color: '#fcd34d' },
    error:        { dot: 'bg-rose-500',          text: 'Error',          border: 'rgba(239, 68, 68, 0.2)',   bg: 'rgba(239, 68, 68, 0.08)',   color: '#f87171' },
    disconnected: { dot: 'bg-nix-muted',         text: 'Disconnected',   border: 'rgba(57, 51, 79, 0.6)',    bg: 'rgba(57, 51, 79, 0.2)',     color: '#B9B2CD' },
  };
  const sc = statusConfig[connectionStatus] || statusConfig.disconnected;

  return (
    <header
      className="h-14 px-4 sm:px-6 flex items-center justify-between z-30 shrink-0 select-none"
      style={{
        background: 'rgba(23, 21, 38, 0.9)',
        backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(57, 51, 79, 0.6)',
      }}
    >
      {/* Left: Brand + title */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center text-nix-bg"
            style={{ background: 'linear-gradient(135deg, #B6A1F5 0%, #8975C9 100%)' }}
          >
            <NixLogoMark />
          </div>
          <span className="font-display font-bold text-nix-text text-sm hidden sm:inline tracking-tight">Nix</span>
        </div>

        <div className="w-px h-4 hidden sm:block" style={{ background: 'rgba(57, 51, 79, 0.8)' }} />

        <h1 className="text-xs sm:text-sm font-semibold text-nix-text truncate max-w-[140px] sm:max-w-xs md:max-w-sm">
          {meetingTitle}
        </h1>
      </div>

      {/* Center: Room ID */}
      <div className="flex items-center">
        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-all duration-200 hover:bg-nix-surface"
          style={{
            background: 'rgba(52, 42, 84, 0.6)',
            border: '1px solid rgba(57, 51, 79, 0.6)',
            color: '#B9B2CD',
          }}
          title="Copy room code"
          aria-label={`Room code: ${roomId}. Click to copy.`}
        >
          <span className="text-nix-lavender/80">{roomId}</span>
          {copied ? (
            <Check className="w-3 h-3 text-emerald-400" />
          ) : (
            <Copy className="w-3 h-3 text-nix-muted/60" />
          )}
        </button>
      </div>

      {/* Right: status + count */}
      <div className="flex items-center gap-2">
        {/* Connection status */}
        <div
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium"
          style={{ background: sc.bg, border: `1px solid ${sc.border}`, color: sc.color }}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
          {sc.text}
        </div>

        {/* Participants count */}
        <div
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium text-nix-muted"
          style={{ background: 'rgba(52, 42, 84, 0.6)', border: '1px solid rgba(57, 51, 79, 0.6)' }}
        >
          <Users className="w-3 h-3" />
          <span>{participantCount}</span>
        </div>

        {/* Encryption badge */}
        <div
          className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] text-nix-muted font-medium"
          style={{ background: 'rgba(52, 42, 84, 0.5)', border: '1px solid rgba(57, 51, 79, 0.5)' }}
          title="End-to-end encrypted"
        >
          <ShieldCheck className="w-3 h-3 text-nix-violet" />
          <span className="hidden xl:inline">Encrypted</span>
        </div>
      </div>
    </header>
  );
}
