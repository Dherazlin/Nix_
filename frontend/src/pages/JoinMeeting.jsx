import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clipboard, Clock } from 'lucide-react';
import Input from '../components/common/Input';
import Button from '../components/common/Button';
import { meetingApi } from '../utils/api';

export default function JoinMeeting() {
  const navigate = useNavigate();
  const [roomCode, setRoomCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [recentRooms, setRecentRooms] = useState([]);

  useEffect(() => {
    const fetchRecent = async () => {
      try {
        const res = await meetingApi.getMyMeetings();
        if (res.success && Array.isArray(res.meetings)) {
          setRecentRooms(res.meetings.slice(0, 4));
        }
      } catch (err) {
        console.warn('[JoinMeeting] Error loading recent meetings:', err);
      }
    };
    fetchRecent();
  }, []);

  const handleJoin = async (codeToJoin) => {
    const target = (codeToJoin || roomCode).trim();
    if (!target) {
      setError('Please enter a room code or link');
      return;
    }

    let cleanedCode = target;
    if (target.includes('/meeting/')) {
      cleanedCode = target.split('/meeting/')[1].split('?')[0];
    }
    cleanedCode = cleanedCode.trim().toUpperCase();

    setError('');
    setLoading(true);

    try {
      try {
        await meetingApi.joinMeeting(cleanedCode);
      } catch (joinErr) {
        if (joinErr.status !== 400 && joinErr.status !== 409) throw joinErr;
      }

      const res = await meetingApi.getMeeting(cleanedCode);
      if (!res.success || !res.meeting) {
        setError(`Nook "${cleanedCode}" does not exist.`);
        return;
      }

      navigate(`/meeting/${cleanedCode}`, {
        state: { title: res.meeting.title || res.meeting.name, category: res.meeting.category },
      });
    } catch (err) {
      setError(err.message || `Could not find Nook "${cleanedCode}"`);
    } finally {
      setLoading(false);
    }
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) { setRoomCode(text); setError(''); }
    } catch {
      const promptText = prompt('Paste meeting code or link:');
      if (promptText) { setRoomCode(promptText); setError(''); }
    }
  };

  return (
    <div className="min-h-screen bg-nix-bg flex items-center justify-center p-5 relative overflow-hidden">
      {/* Ambient orbs */}
      <div className="absolute top-1/3 right-1/4 w-72 h-72 rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(137, 117, 201, 0.08) 0%, transparent 70%)' }} />

      <div
        className="w-full max-w-md rounded-2xl relative overflow-hidden animate-slide-up"
        style={{
          background: 'linear-gradient(145deg, #28233C 0%, #231e38 100%)',
          border: '1px solid rgba(57, 51, 79, 0.8)',
          boxShadow: '0 32px 80px rgba(23, 21, 38, 0.7)',
        }}
      >
        {/* Top accent */}
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-nix-lavender/40 to-transparent" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-5" style={{ borderBottom: '1px solid rgba(57, 51, 79, 0.5)' }}>
          <div>
            <h1 className="font-display font-bold text-lg text-nix-text tracking-tight">Join a Nook</h1>
            <p className="text-xs text-nix-muted mt-0.5">Enter a room code or paste an invite link</p>
          </div>
          <Link
            to="/dashboard"
            className="p-2 text-nix-muted hover:text-nix-text hover:bg-nix-surface/60 rounded-xl transition-colors"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>

        <div className="p-6 space-y-5">
          {/* Form */}
          <form onSubmit={(e) => { e.preventDefault(); handleJoin(); }} className="space-y-4">
            <Input
              label="Room code or invite URL"
              id="join-room-code"
              type="text"
              required
              placeholder="e.g. NIX-8492"
              value={roomCode}
              onChange={(e) => { setRoomCode(e.target.value); if (error) setError(''); }}
              error={error}
              endAdornment={
                <button
                  type="button"
                  onClick={handlePasteClipboard}
                  className="flex items-center gap-1 text-[11px] font-semibold text-nix-lavender hover:text-nix-light transition-colors px-2 py-1 rounded-lg hover:bg-nix-lavender/10"
                  title="Paste from clipboard"
                >
                  <Clipboard className="w-3.5 h-3.5" />
                  Paste
                </button>
              }
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              icon={ArrowRight}
              iconPosition="right"
              loading={loading}
              disabled={loading}
            >
              {loading ? 'Verifying...' : 'Enter Nook'}
            </Button>
          </form>

          {/* Recent rooms */}
          {recentRooms.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Clock className="w-3.5 h-3.5 text-nix-muted/60" />
                <span className="text-xs font-semibold text-nix-muted tracking-wide">Recent nooks</span>
              </div>
              <div className="space-y-2">
                {recentRooms.map((meeting) => {
                  const rId = meeting.roomId || meeting.id;
                  const isLive = meeting.status === 'live';
                  return (
                    <button
                      key={rId}
                      type="button"
                      onClick={() => handleJoin(rId)}
                      className="w-full flex items-center justify-between p-3 rounded-xl border transition-all duration-200 text-left group"
                      style={{
                        background: 'rgba(52, 42, 84, 0.35)',
                        border: '1px solid rgba(57, 51, 79, 0.5)',
                      }}
                      onMouseEnter={e => {
                        e.currentTarget.style.borderColor = 'rgba(182, 161, 245, 0.3)';
                        e.currentTarget.style.background = 'rgba(182, 161, 245, 0.06)';
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.borderColor = 'rgba(57, 51, 79, 0.5)';
                        e.currentTarget.style.background = 'rgba(52, 42, 84, 0.35)';
                      }}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-semibold text-nix-text truncate max-w-[180px]">
                            {meeting.title || 'Untitled Nook'}
                          </p>
                          {isLive && (
                            <span
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                              style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.2)' }}
                            >
                              Live
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-mono text-nix-muted mt-0.5">{rId}</p>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-nix-muted group-hover:text-nix-lavender transition-colors shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
