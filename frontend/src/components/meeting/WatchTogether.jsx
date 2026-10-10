import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  ExternalLink,
  Tv,
  AlertCircle,
  Volume2,
  VolumeX,
  Link2,
  X,
  CheckCircle2,
  Info,
} from 'lucide-react';

import {
  isValidUrl,
  detectPlayerType,
  extractYouTubeId,
  formatTime,
} from '../../utils/watchTogether';

export default function WatchTogether({
  socket,
  roomId,
  initialState = null,
  participants = [],
  onClose,
}) {
  const [urlInput, setUrlInput] = useState('');
  const [activeUrl, setActiveUrl] = useState(initialState?.url || '');
  const [playerType, setPlayerType] = useState(() => detectPlayerType(initialState?.url || ''));
  const [isPlaying, setIsPlaying] = useState(initialState?.status === 'playing');
  const [currentTime, setCurrentTime] = useState(initialState?.position || 0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusNotification, setStatusNotification] = useState('');
  const [lastUpdatedBy, setLastUpdatedBy] = useState(initialState?.updated_by_name || null);

  // Video element and iframe refs
  const videoRef = useRef(null);
  const iframeRef = useRef(null);

  // Loop prevention ref: Set true before applying remote event to avoid echoing back
  const isRemoteActionRef = useRef(false);

  // Synchronized elapsed timer for unsupported/external links or background tracking
  const playbackTimerRef = useRef(null);

  const showStatus = useCallback((msg) => {
    setStatusNotification(msg);
    const t = setTimeout(() => setStatusNotification(''), 4000);
    return () => clearTimeout(t);
  }, []);

  // Synchronize initial state ONCE when the component first mounts with a pre-existing
  // server state (i.e. late joiner). Ignore subsequent server state pushes — those come
  // through the dedicated socket listener which already applies them with loop-prevention.
  const didInitRef = useRef(false);
  useEffect(() => {
    if (didInitRef.current) return;     // Only run once
    if (!initialState || !initialState.url) return;

    didInitRef.current = true;

    setActiveUrl(initialState.url);
    setPlayerType(detectPlayerType(initialState.url));
    setIsPlaying(initialState.status === 'playing');
    setCurrentTime(initialState.position || 0);
    setLastUpdatedBy(initialState.updated_by_name || null);

    // Defer video element seek until it has loaded (onLoadedMetadata handles it via currentTime state)
  }, [initialState]);

  // Request initial or refreshed state from server on mount
  useEffect(() => {
    if (!socket) return;
    socket.emit('watch-together-state', { roomId });
  }, [socket, roomId]);

  // Handle incoming WebSocket events from Nook members
  useEffect(() => {
    if (!socket) return;

    // 1. Initial State / Snapshot
    const handleState = (msg) => {
      const state = msg.state || msg;
      if (!state || !state.url) return;
      isRemoteActionRef.current = true;
      setActiveUrl(state.url);
      setPlayerType(detectPlayerType(state.url));
      setIsPlaying(state.status === 'playing');
      setCurrentTime(state.position || 0);
      setLastUpdatedBy(state.updated_by_name || null);

      if (videoRef.current) {
        videoRef.current.currentTime = state.position || 0;
        if (state.status === 'playing') {
          videoRef.current.play().catch(() => {});
        } else {
          videoRef.current.pause();
        }
      }
      setTimeout(() => {
        isRemoteActionRef.current = false;
      }, 300);
    };

    // 2. URL Changed
    const handleUrlChanged = (msg) => {
      const url = msg.url || '';
      const senderName = msg.senderName || '';
      const isOwnEcho = socket && msg.senderSocketId && msg.senderSocketId === socket.id;
      if (!url) return;
      isRemoteActionRef.current = true;
      setActiveUrl(url);
      setPlayerType(detectPlayerType(url));
      setIsPlaying(false);
      setCurrentTime(0);
      setLastUpdatedBy(senderName);
      if (!isOwnEcho) {
        showStatus(`${senderName || 'A participant'} loaded a new video URL.`);
      }

      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.currentTime = 0;
      }

      setTimeout(() => {
        isRemoteActionRef.current = false;
      }, 300);
    };

    // 3. Play event
    const handlePlay = (msg) => {
      const position = typeof msg.position === 'number' ? msg.position : null;
      const senderName = msg.senderName || '';
      isRemoteActionRef.current = true;
      setIsPlaying(true);
      if (position !== null) setCurrentTime(position);
      setLastUpdatedBy(senderName);

      if (videoRef.current) {
        if (position !== null && Math.abs(videoRef.current.currentTime - position) > 1.5) {
          videoRef.current.currentTime = position;
        }
        videoRef.current.play().catch((err) => {
          console.warn('[WatchTogether] HTML5 play error:', err);
        });
      }

      // YouTube IFrame API play command
      if (iframeRef.current && iframeRef.current.contentWindow) {
        try {
          if (position !== null) {
            iframeRef.current.contentWindow.postMessage(
              JSON.stringify({ event: 'command', func: 'seekTo', args: [position, true] }),
              '*'
            );
          }
          iframeRef.current.contentWindow.postMessage(
            JSON.stringify({ event: 'command', func: 'playVideo', args: '' }),
            '*'
          );
        } catch (_) {}
      }

      setTimeout(() => {
        isRemoteActionRef.current = false;
      }, 300);
    };

    // 4. Pause event
    const handlePause = (msg) => {
      const position = typeof msg.position === 'number' ? msg.position : null;
      const senderName = msg.senderName || '';
      isRemoteActionRef.current = true;
      setIsPlaying(false);
      if (position !== null) setCurrentTime(position);
      setLastUpdatedBy(senderName);

      if (videoRef.current) {
        if (position !== null && Math.abs(videoRef.current.currentTime - position) > 1.5) {
          videoRef.current.currentTime = position;
        }
        videoRef.current.pause();
      }

      // YouTube IFrame API pause command
      if (iframeRef.current && iframeRef.current.contentWindow) {
        try {
          iframeRef.current.contentWindow.postMessage(
            JSON.stringify({ event: 'command', func: 'pauseVideo', args: '' }),
            '*'
          );
        } catch (_) {}
      }

      setTimeout(() => {
        isRemoteActionRef.current = false;
      }, 300);
    };

    // 5. Seek event
    const handleSeek = (msg) => {
      const position = typeof msg.position === 'number' ? msg.position : null;
      const status = msg.status || null;
      const senderName = msg.senderName || '';
      isRemoteActionRef.current = true;
      if (position !== null) {
        setCurrentTime(position);
        if (videoRef.current) {
          videoRef.current.currentTime = position;
        }
        if (iframeRef.current && iframeRef.current.contentWindow) {
          try {
            iframeRef.current.contentWindow.postMessage(
              JSON.stringify({ event: 'command', func: 'seekTo', args: [position, true] }),
              '*'
            );
          } catch (_) {}
        }
      }
      if (status) setIsPlaying(status === 'playing');
      setLastUpdatedBy(senderName);

      setTimeout(() => {
        isRemoteActionRef.current = false;
      }, 300);
    };

    socket.on('watch-together-state', handleState);
    socket.on('watch-together-url-changed', handleUrlChanged);
    socket.on('watch-together-play', handlePlay);
    socket.on('watch-together-pause', handlePause);
    socket.on('watch-together-seek', handleSeek);

    return () => {
      socket.off('watch-together-state', handleState);
      socket.off('watch-together-url-changed', handleUrlChanged);
      socket.off('watch-together-play', handlePlay);
      socket.off('watch-together-pause', handlePause);
      socket.off('watch-together-seek', handleSeek);
    };
  }, [socket, showStatus]);

  // Elapsed timer tick — only for unsupported player type (no native timeupdate events)
  useEffect(() => {
    if (isPlaying && playerType === 'unsupported') {
      playbackTimerRef.current = setInterval(() => {
        setCurrentTime((prev) => prev + 1);
      }, 1000);
    } else {
      if (playbackTimerRef.current) {
        clearInterval(playbackTimerRef.current);
        playbackTimerRef.current = null;
      }
    }

    return () => {
      if (playbackTimerRef.current) {
        clearInterval(playbackTimerRef.current);
        playbackTimerRef.current = null;
      }
    };
  }, [isPlaying, playerType]);


  // Submit new URL
  const handleSubmitUrl = (e) => {
    e?.preventDefault();
    setErrorMessage('');
    const trimmed = urlInput.trim();

    if (!trimmed) {
      setErrorMessage('Please enter a URL.');
      return;
    }

    if (!isValidUrl(trimmed)) {
      setErrorMessage('Invalid URL. Please enter a valid HTTP or HTTPS address (e.g. https://...).');
      return;
    }

    const detected = detectPlayerType(trimmed);
    setActiveUrl(trimmed);
    setPlayerType(detected);
    setIsPlaying(false);
    setCurrentTime(0);

    if (socket) {
      socket.emit('watch-together-set-url', {
        roomId,
        url: trimmed,
      });
    }

    setUrlInput('');
  };

  // Local Play / Pause Toggle with Loop Prevention
  const handleTogglePlayPause = () => {
    if (!activeUrl) return;

    if (isRemoteActionRef.current) return;

    const nextState = !isPlaying;
    setIsPlaying(nextState);

    let pos = currentTime;
    if (videoRef.current) {
      pos = videoRef.current.currentTime;
      if (nextState) {
        videoRef.current.play().catch(() => {});
      } else {
        videoRef.current.pause();
      }
    }

    if (iframeRef.current && iframeRef.current.contentWindow) {
      try {
        iframeRef.current.contentWindow.postMessage(
          JSON.stringify({
            event: 'command',
            func: nextState ? 'playVideo' : 'pauseVideo',
            args: '',
          }),
          '*'
        );
      } catch (_) {}
    }

    if (socket) {
      socket.emit(nextState ? 'watch-together-play' : 'watch-together-pause', {
        roomId,
        position: pos,
      });
    }
  };

  // Local Seek Handler with Loop Prevention
  const handleSeekChange = (e) => {
    const newPos = parseFloat(e.target.value);
    setCurrentTime(newPos);

    if (isRemoteActionRef.current) return;

    if (videoRef.current) {
      videoRef.current.currentTime = newPos;
    }

    if (iframeRef.current && iframeRef.current.contentWindow) {
      try {
        iframeRef.current.contentWindow.postMessage(
          JSON.stringify({ event: 'command', func: 'seekTo', args: [newPos, true] }),
          '*'
        );
      } catch (_) {}
    }

    if (socket) {
      socket.emit('watch-together-seek', {
        roomId,
        position: newPos,
      });
    }
  };

  // Rewind to beginning
  const handleRestart = () => {
    setCurrentTime(0);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
    }
    if (iframeRef.current && iframeRef.current.contentWindow) {
      try {
        iframeRef.current.contentWindow.postMessage(
          JSON.stringify({ event: 'command', func: 'seekTo', args: [0, true] }),
          '*'
        );
      } catch (_) {}
    }
    if (socket) {
      socket.emit('watch-together-seek', {
        roomId,
        position: 0,
      });
    }
  };

  // HTML5 Video Events
  const onVideoTimeUpdate = () => {
    if (videoRef.current && !isRemoteActionRef.current) {
      setCurrentTime(videoRef.current.currentTime);
    }
  };

  const onVideoLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration || 0);
      if (currentTime > 0) {
        videoRef.current.currentTime = currentTime;
      }
      if (isPlaying) {
        videoRef.current.play().catch(() => {});
      }
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
    }
    setIsMuted(!isMuted);
  };

  const youtubeVideoId = playerType === 'youtube' ? extractYouTubeId(activeUrl) : null;

  return (
    <div className="absolute inset-0 z-40 flex flex-col overflow-hidden select-none" style={{ background: 'rgba(13, 12, 22, 0.97)', backdropFilter: 'blur(20px)', color: '#F8F3FF' }}>
      {/* Top Header Bar */}
      <div className="h-14 px-4 sm:px-6 flex items-center justify-between shrink-0" style={{ background: 'rgba(23, 21, 38, 0.9)', borderBottom: '1px solid rgba(57, 51, 79, 0.6)' }}>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl" style={{ background: 'rgba(182, 161, 245, 0.1)', border: '1px solid rgba(182, 161, 245, 0.2)', color: '#B6A1F5' }}>
            <Tv className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold tracking-tight" style={{ color: '#F8F3FF' }}>Watch Together</h2>
              <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full" style={{ background: 'rgba(110, 231, 183, 0.1)', border: '1px solid rgba(110, 231, 183, 0.2)', color: '#6ee7b7' }}>
                Synchronized
              </span>
            </div>
            <p className="text-[11px]" style={{ color: '#B9B2CD' }}>
              Voice chat remains active while watching synchronized media with Nook members.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-xl" style={{ background: 'rgba(52, 42, 84, 0.6)', border: '1px solid rgba(57, 51, 79, 0.6)', color: '#B9B2CD' }}>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{participants.length} connected</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            title="Minimize Watch Together"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* URL Input Bar */}
      <div className="p-3 sm:px-6 bg-slate-900/50 border-b border-slate-800/80 shrink-0">
        <form onSubmit={handleSubmitUrl} className="flex flex-col sm:flex-row gap-2 max-w-4xl mx-auto">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
              <Link2 className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                if (errorMessage) setErrorMessage('');
              }}
              placeholder="Paste any video or movie URL (YouTube, direct MP4/WebM, Netflix, Prime Video...)"
              className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
            />
          </div>

          <button
            type="submit"
            className="px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors cursor-pointer shrink-0"
          >
            Load Video
          </button>
        </form>

        {errorMessage && (
          <div className="max-w-4xl mx-auto mt-2 text-xs text-rose-400 flex items-center gap-1.5 animate-in fade-in">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {statusNotification && (
          <div className="max-w-4xl mx-auto mt-2 text-xs text-amber-300 flex items-center gap-1.5 animate-in fade-in">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>{statusNotification}</span>
          </div>
        )}
      </div>

      {/* Main Player Display Area */}
      <div className="flex-1 flex flex-col items-center justify-center p-4 min-h-0 overflow-y-auto">
        {!activeUrl ? (
          /* Empty State: Ready for URL */
          <div className="max-w-md w-full text-center space-y-4 p-8 rounded-3xl bg-slate-900/40 border border-slate-800/60 shadow-xl">
            <div className="w-16 h-16 rounded-2xl bg-brand-500/10 border border-brand-500/20 text-brand-400 flex items-center justify-center mx-auto shadow-inner">
              <Tv className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100">Ready to Watch Together</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Paste any video or movie URL above. Supported media synchronizes playback across all
                participants in this Nook while voice chat stays live.
              </p>
            </div>
            <div className="pt-2 text-[11px] text-slate-500 space-y-1">
              <p>• Direct HTML5 videos (.mp4, .webm, .m4v) are embedded and synchronized.</p>
              <p>• YouTube videos are embedded and synchronized via player controls.</p>
              <p>• Streaming services (Netflix, Prime Video) are accepted and linked with sync timers.</p>
            </div>
          </div>
        ) : playerType === 'html5' ? (
          /* HTML5 Video Player */
          <div className="w-full max-w-4xl aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl relative flex items-center justify-center">
            <video
              ref={videoRef}
              src={activeUrl}
              onTimeUpdate={onVideoTimeUpdate}
              onLoadedMetadata={onVideoLoadedMetadata}
              className="w-full h-full object-contain"
              playsInline
            />
          </div>
        ) : playerType === 'youtube' && youtubeVideoId ? (
          /* YouTube Embed Player */
          <div className="w-full max-w-4xl aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl relative">
            <iframe
              ref={iframeRef}
              src={`https://www.youtube.com/embed/${youtubeVideoId}?enablejsapi=1&origin=${window.location.origin}&autoplay=${
                isPlaying ? '1' : '0'
              }&controls=1`}
              title="YouTube Watch Together Player"
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          /* Unsupported / External Stream Card (e.g. Netflix, Prime Video, Hulu) */
          <div className="max-w-lg w-full p-6 sm:p-8 rounded-3xl bg-slate-900 border border-slate-800 text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-7 h-7" />
            </div>

            <div>
              <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider flex items-center justify-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> URL Accepted
              </span>
              <h3 className="text-base font-bold text-slate-100 mt-1">External Service / Protected Stream</h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                This URL is from a third-party service or website that prevents direct iframe embedding
                due to security, authentication, or digital rights management (DRM) policies (e.g. Netflix, Prime Video, Disney+).
              </p>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-left">
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Submitted URL</span>
              <p className="text-xs text-slate-300 font-mono break-all line-clamp-2 mt-0.5">{activeUrl}</p>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
              <a
                href={activeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold shadow-md transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Open Video in New Tab</span>
              </a>
            </div>

            <p className="text-[11px] text-slate-500 pt-1">
              You can watch the video in your external tab while remaining connected to Nix voice chat with all room participants.
            </p>
          </div>
        )}
      </div>

      {/* Synchronized Playback Control Toolbar (Always rendered when URL is active) */}
      {activeUrl && (
        <div className="h-20 bg-slate-900 border-t border-slate-800 px-4 sm:px-6 flex flex-col justify-center shrink-0">
          <div className="max-w-4xl w-full mx-auto space-y-2">
            {/* Progress / Seek bar */}
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-mono text-slate-400 w-12 text-right">
                {formatTime(currentTime)}
              </span>
              <input
                type="range"
                min="0"
                max={duration > 0 ? duration : 7200}
                step="1"
                value={currentTime}
                onChange={handleSeekChange}
                className="flex-1 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-brand-500"
              />
              <span className="text-[11px] font-mono text-slate-400 w-12">
                {duration > 0 ? formatTime(duration) : '--:--'}
              </span>
            </div>

            {/* Bottom buttons & status */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {/* Play / Pause Toggle */}
                <button
                  type="button"
                  onClick={handleTogglePlayPause}
                  className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  title={isPlaying ? 'Pause for all members' : 'Play for all members'}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span className="hidden sm:inline">{isPlaying ? 'Pause' : 'Play'}</span>
                </button>

                {/* Restart / Rewind */}
                <button
                  type="button"
                  onClick={handleRestart}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-colors cursor-pointer"
                  title="Rewind to start"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                {/* Local Volume / Mute for HTML5 Video */}
                {playerType === 'html5' && (
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-colors cursor-pointer"
                    title={isMuted ? 'Unmute local movie audio' : 'Mute local movie audio'}
                  >
                    {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                )}
              </div>

              {/* Status and Last updater */}
              <div className="text-[11px] text-slate-400 truncate max-w-[50%] flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                <span className="truncate">
                  {isPlaying ? 'Playing' : 'Paused'}
                  {lastUpdatedBy ? ` by ${lastUpdatedBy}` : ''}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
