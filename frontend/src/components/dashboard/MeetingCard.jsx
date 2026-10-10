import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Video, Clock, Copy, Check, Users, ArrowRight, UserCheck, Radio } from 'lucide-react';
import Avatar from '../common/Avatar';
import Badge from '../common/Badge';
import Button from '../common/Button';

export default function MeetingCard({ meeting, isRecent = false }) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  const roomId = meeting.roomId || meeting.id;
  const isLive = meeting.status === 'live' || Boolean(meeting.isLive);
  const hostName = meeting.host?.name || (typeof meeting.host === 'string' ? meeting.host : 'Host');

  const formattedTime = meeting.startedAt
    ? new Date(meeting.startedAt).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : meeting.time || meeting.date || 'Today';

  const handleCopyLink = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(`${window.location.origin}/meeting/${roomId}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleJoin = () => {
    navigate(`/meeting/${roomId}`, {
      state: { title: meeting.title, category: meeting.category },
    });
  };

  const participantList = (meeting.participants || []).map((p) => {
    if (p.user && typeof p.user === 'object') {
      return {
        name: p.user.name,
        avatar: p.user.avatar,
        initials: p.user.name
          ? p.user.name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
          : 'U',
      };
    }
    return { name: p.name || 'Participant', avatar: p.avatar, initials: p.initials || 'U' };
  });

  return (
    <div
      className="group rounded-2xl border transition-all duration-200 flex flex-col justify-between relative overflow-hidden cursor-pointer"
      onClick={handleJoin}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
      style={{
        background: 'linear-gradient(145deg, #28233C 0%, #231e38 100%)',
        border: isLive ? '1px solid rgba(182, 161, 245, 0.25)' : '1px solid rgba(57, 51, 79, 0.7)',
        boxShadow: isLive ? '0 0 20px rgba(182, 161, 245, 0.06)' : 'none',
      }}
    >
      {/* Hover accent line */}
      <div
        className="absolute inset-x-0 top-0 h-px opacity-0 group-hover:opacity-100 transition-opacity"
        style={{ background: 'linear-gradient(90deg, transparent, rgba(182, 161, 245, 0.4), transparent)' }}
      />

      <div className="p-4">
        {/* Top row */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            {isLive ? (
              <Badge variant="danger" size="sm">
                <Radio className="w-2.5 h-2.5" />
                Live
              </Badge>
            ) : (
              <Badge variant="default" size="sm">
                {meeting.category || 'Nook'}
              </Badge>
            )}
          </div>

          <button
            type="button"
            onClick={handleCopyLink}
            className="flex items-center gap-1 text-[10px] font-mono text-nix-muted hover:text-nix-lavender transition-colors px-2 py-1 rounded-lg hover:bg-nix-lavender/10"
            title="Copy invite link"
            aria-label={`Copy link for ${meeting.title}`}
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{roomId}</span>
          </button>
        </div>

        {/* Title */}
        <h4 className="text-sm font-bold text-nix-text group-hover:text-nix-lavender transition-colors line-clamp-1 mb-1 tracking-tight">
          {meeting.title || 'Untitled Nook'}
        </h4>
        {meeting.description && (
          <p className="text-xs text-nix-muted line-clamp-2 leading-relaxed mb-3">
            {meeting.description}
          </p>
        )}

        {/* Meta */}
        <div className="space-y-1.5 text-[11px] text-nix-muted">
          {hostName && (
            <div className="flex items-center gap-1.5">
              <UserCheck className="w-3 h-3 text-nix-violet/70 shrink-0" />
              <span>
                Host: <span className="text-nix-text/80 font-medium">{hostName}</span>
              </span>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <Clock className="w-3 h-3 text-nix-muted/60 shrink-0" />
            <span>{formattedTime}</span>
            {meeting.duration && <span className="text-nix-muted/50">· {meeting.duration}</span>}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div
        className="px-4 py-3 flex items-center justify-between gap-3"
        style={{ borderTop: '1px solid rgba(57, 51, 79, 0.5)' }}
      >
        {/* Participant avatars */}
        <div className="flex items-center -space-x-1.5">
          {participantList.slice(0, 4).map((p, idx) => (
            <Avatar
              key={idx}
              src={p.avatar}
              name={p.name}
              initials={p.initials}
              size="xs"
              className="ring-1 ring-nix-bg"
            />
          ))}
          {participantList.length > 4 && (
            <div
              className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-nix-muted ring-1 ring-nix-bg"
              style={{ background: '#342A54' }}
            >
              +{participantList.length - 4}
            </div>
          )}
          {(participantList.length > 0 || meeting.participantsCount) && (
            <div className="flex items-center gap-1 text-[11px] text-nix-muted pl-2">
              <Users className="w-3 h-3" />
              <span>{participantList.length || meeting.participantsCount}</span>
            </div>
          )}
        </div>

        {/* CTA */}
        <Button
          variant={isLive ? 'primary' : 'lavender'}
          size="sm"
          onClick={(e) => { e.stopPropagation(); handleJoin(); }}
          icon={isLive ? Video : ArrowRight}
          iconPosition="right"
        >
          {isLive ? 'Join' : isRecent ? 'Rejoin' : 'Enter'}
        </Button>
      </div>
    </div>
  );
}
