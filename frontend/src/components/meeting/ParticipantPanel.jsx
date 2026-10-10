import React, { useState } from 'react';
import { Search, Mic, MicOff, Video, VideoOff, Crown, Users } from 'lucide-react';
import Avatar from '../common/Avatar';
import EmptyState from '../common/EmptyState';
import SidePanel from './SidePanel';

export default function ParticipantPanel({ isOpen, onClose, participants = [] }) {
  const [searchQuery, setSearchQuery] = useState('');

  if (!isOpen) return null;

  const filtered = participants.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <SidePanel
      isOpen={isOpen}
      onClose={onClose}
      title={`People · ${participants.length}`}
      icon={Users}
      footer={
        <p className="text-[10px] text-nix-muted/50 text-center">
          Real-time presence via WebSocket
        </p>
      }
    >
      {/* Search */}
      <div className="mb-3 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-nix-muted/50" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search people…"
            className="w-full pl-8 pr-3 py-2 rounded-xl text-xs text-nix-text placeholder-nix-muted/50 focus:outline-none transition-all"
            style={{
              background: 'rgba(52, 42, 84, 0.5)',
              border: '1px solid rgba(57, 51, 79, 0.6)',
            }}
            onFocus={e => { e.target.style.borderColor = 'rgba(182, 161, 245, 0.4)'; }}
            onBlur={e => { e.target.style.borderColor = 'rgba(57, 51, 79, 0.6)'; }}
            aria-label="Filter participants"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 space-y-0.5">
        {filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No one found"
            description={searchQuery ? `No match for "${searchQuery}"` : 'No participants yet.'}
            className="border-transparent bg-transparent py-6"
          />
        ) : (
          filtered.map((participant) => {
            const cleanName = participant.name
              ? participant.name.replace(/\s*\(You\)$/, '')
              : 'Participant';

            return (
              <div
                key={participant.socketId || participant.userId || participant.id}
                className="flex items-center justify-between p-2.5 rounded-xl transition-colors"
                style={{ cursor: 'default' }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(52, 42, 84, 0.5)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar
                    src={participant.avatar}
                    name={cleanName}
                    initials={participant.initials}
                    size="sm"
                    isSpeaking={participant.isSpeaking}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-nix-text truncate">
                        {cleanName}
                      </span>
                      {participant.isSelf && (
                        <span className="text-[10px] text-nix-muted shrink-0">(You)</span>
                      )}
                      {participant.isHost && (
                        <Crown className="w-3 h-3 text-amber-400 shrink-0" title="Host" />
                      )}
                    </div>
                    <span className="text-[10px] text-nix-muted">
                      {participant.isHost
                        ? 'Host'
                        : participant.role || (participant.isSelf ? 'Member' : 'Participant')}
                    </span>
                  </div>
                </div>

                {/* Mic/Cam state icons */}
                <div className="flex items-center gap-1 shrink-0">
                  <div
                    className="p-1 rounded-lg"
                    style={{
                      background: participant.isMicOn ? 'transparent' : 'rgba(239, 68, 68, 0.1)',
                      color: participant.isMicOn ? 'rgba(185, 178, 205, 0.5)' : '#f87171',
                    }}
                    title={participant.isMicOn ? 'Mic on' : 'Muted'}
                  >
                    {participant.isMicOn ? (
                      <Mic className="w-3 h-3" />
                    ) : (
                      <MicOff className="w-3 h-3" />
                    )}
                  </div>
                  <div
                    className="p-1 rounded-lg"
                    style={{
                      background: participant.isCameraOn ? 'transparent' : 'rgba(239, 68, 68, 0.1)',
                      color: participant.isCameraOn ? 'rgba(185, 178, 205, 0.5)' : '#f87171',
                    }}
                    title={participant.isCameraOn ? 'Camera on' : 'Camera off'}
                  >
                    {participant.isCameraOn ? (
                      <Video className="w-3 h-3" />
                    ) : (
                      <VideoOff className="w-3 h-3" />
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </SidePanel>
  );
}
