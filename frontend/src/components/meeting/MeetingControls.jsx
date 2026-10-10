import React from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Users,
  MessageSquare,
  ScreenShare,
  ScreenShareOff,
  MoreVertical,
  PhoneOff,
  Paperclip,
  Pen,
  Tv,
} from 'lucide-react';

/**
 * Nix MeetingControls — room bottom bar
 * All props are passed through from MeetingRoom; no logic changed.
 */
export default function MeetingControls({
  isMicOn,
  onToggleMic,
  isCameraOn,
  onToggleCamera,
  isParticipantsOpen,
  onToggleParticipants,
  participantCount = 1,
  isChatOpen,
  onToggleChat,
  hasUnreadChat = false,
  isFilePanelOpen,
  onToggleFilePanel,
  isWhiteboardOpen,
  onToggleWhiteboard,
  isWatchTogetherOpen = false,
  onToggleWatchTogether,
  isScreenSharing = false,
  onStartScreenShare,
  onStopScreenShare,
  isMoreOpen,
  onToggleMore,
  onLeaveMeeting,
}) {
  const handleScreenShareClick = () => {
    if (isScreenSharing) onStopScreenShare?.();
    else onStartScreenShare?.();
  };

  // Base style for icon-only buttons
  const iconBtn = (active, danger = false) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '44px',
    height: '44px',
    borderRadius: '14px',
    border: '1px solid',
    transition: 'all 0.15s ease',
    cursor: 'pointer',
    flexShrink: 0,
    background: danger && !active
      ? 'rgba(239, 68, 68, 0.12)'
      : active
        ? 'rgba(182, 161, 245, 0.18)'
        : 'rgba(52, 42, 84, 0.7)',
    borderColor: danger && !active
      ? 'rgba(239, 68, 68, 0.25)'
      : active
        ? 'rgba(182, 161, 245, 0.3)'
        : 'rgba(57, 51, 79, 0.7)',
    color: danger && !active
      ? '#f87171'
      : active
        ? '#B6A1F5'
        : '#B9B2CD',
  });

  // Labeled primary control (mic/cam)
  const primaryBtn = (active, offStyle = false) => ({
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3px',
    minWidth: '56px',
    padding: '10px 12px',
    borderRadius: '14px',
    border: '1px solid',
    transition: 'all 0.15s ease',
    cursor: 'pointer',
    background: offStyle
      ? 'rgba(239, 68, 68, 0.15)'
      : 'rgba(52, 42, 84, 0.7)',
    borderColor: offStyle
      ? 'rgba(239, 68, 68, 0.3)'
      : 'rgba(57, 51, 79, 0.7)',
    color: offStyle ? '#f87171' : '#B9B2CD',
  });

  return (
    <div
      className="shrink-0 select-none"
      style={{
        background: 'rgba(20, 18, 34, 0.95)',
        backdropFilter: 'blur(20px)',
        borderTop: '1px solid rgba(57, 51, 79, 0.6)',
        padding: '12px 20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
      }}
    >
      {/* Left filler */}
      <div className="hidden md:flex w-32" />

      {/* Center controls */}
      <div className="flex items-center gap-2 sm:gap-2.5 mx-auto flex-wrap justify-center">
        {/* Mic */}
        <button
          type="button"
          onClick={onToggleMic}
          style={primaryBtn(isMicOn, !isMicOn)}
          aria-label={isMicOn ? 'Mute microphone' : 'Unmute microphone'}
          title={isMicOn ? 'Mute' : 'Unmute'}
        >
          {isMicOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
          <span style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.02em' }}>
            {isMicOn ? 'Mute' : 'Unmuted'}
          </span>
        </button>

        {/* Camera */}
        <button
          type="button"
          onClick={onToggleCamera}
          style={primaryBtn(isCameraOn, !isCameraOn)}
          aria-label={isCameraOn ? 'Turn off camera' : 'Turn on camera'}
          title={isCameraOn ? 'Stop Video' : 'Start Video'}
        >
          {isCameraOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
          <span style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.02em' }}>
            {isCameraOn ? 'Video' : 'No Video'}
          </span>
        </button>

        {/* Divider */}
        <div style={{ width: '1px', height: '36px', background: 'rgba(57, 51, 79, 0.6)', margin: '0 2px' }} className="hidden sm:block" />

        {/* Screen share */}
        <button
          type="button"
          id="screen-share-btn"
          onClick={handleScreenShareClick}
          style={iconBtn(isScreenSharing)}
          aria-label={isScreenSharing ? 'Stop sharing' : 'Share screen'}
          title={isScreenSharing ? 'Stop sharing' : 'Share screen'}
        >
          {isScreenSharing ? <ScreenShareOff className="w-5 h-5" /> : <ScreenShare className="w-5 h-5" />}
        </button>

        {/* Participants */}
        <button
          type="button"
          onClick={onToggleParticipants}
          style={{ ...iconBtn(isParticipantsOpen), position: 'relative' }}
          aria-label={`Participants (${participantCount})`}
          title="Participants"
        >
          <Users className="w-5 h-5" />
          <span
            style={{
              position: 'absolute',
              top: '-4px',
              right: '-4px',
              fontSize: '9px',
              fontWeight: 700,
              lineHeight: 1,
              padding: '2px 4px',
              borderRadius: '9999px',
              background: isParticipantsOpen ? '#B6A1F5' : '#342A54',
              color: isParticipantsOpen ? '#171526' : '#B9B2CD',
              border: '1px solid rgba(57, 51, 79, 0.8)',
            }}
          >
            {participantCount}
          </span>
        </button>

        {/* Chat */}
        <button
          type="button"
          onClick={onToggleChat}
          style={{ ...iconBtn(isChatOpen), position: 'relative' }}
          aria-label="Chat"
          title="Chat"
        >
          <MessageSquare className="w-5 h-5" />
          {hasUnreadChat && !isChatOpen && (
            <span
              style={{
                position: 'absolute',
                top: '6px',
                right: '6px',
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: '#f87171',
                border: '1.5px solid rgba(20, 18, 34, 0.95)',
              }}
            />
          )}
        </button>

        {/* Files */}
        <button
          type="button"
          onClick={onToggleFilePanel}
          style={iconBtn(isFilePanelOpen)}
          aria-label="Shared files"
          title="Files"
        >
          <Paperclip className="w-5 h-5" />
        </button>

        {/* Whiteboard */}
        <button
          type="button"
          onClick={onToggleWhiteboard}
          style={iconBtn(isWhiteboardOpen)}
          aria-label="Whiteboard"
          title="Whiteboard"
        >
          <Pen className="w-5 h-5" />
        </button>

        {/* Watch Together */}
        <button
          type="button"
          onClick={onToggleWatchTogether}
          style={iconBtn(isWatchTogetherOpen)}
          aria-label="Watch Together"
          title="Watch Together"
        >
          <Tv className="w-5 h-5" />
        </button>

        {/* More */}
        <div className="relative">
          <button
            type="button"
            onClick={onToggleMore}
            style={iconBtn(isMoreOpen)}
            aria-label="More options"
            title="More"
          >
            <MoreVertical className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Right: Leave button */}
      <div className="flex items-center justify-end w-auto sm:w-32">
        <button
          type="button"
          onClick={onLeaveMeeting}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          style={{
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#f87171',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.background = 'rgba(239, 68, 68, 0.25)';
            e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.45)';
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = 'rgba(239, 68, 68, 0.15)';
            e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.3)';
          }}
          aria-label="Leave meeting"
        >
          <PhoneOff className="w-4 h-4" />
          <span className="hidden sm:inline">Leave</span>
        </button>
      </div>
    </div>
  );
}
