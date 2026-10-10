import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Plus, Clock, AlertCircle } from 'lucide-react';
import Input from '../components/common/Input';
import Button from '../components/common/Button';
import { meetingCategories } from '../data/mockData';
import { meetingApi } from '../utils/api';

export default function CreateMeeting() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('general');
  const [privacy, setPrivacy] = useState('public');
  const [dateOption, setDateOption] = useState('now');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await meetingApi.createMeeting({
        title: title.trim() || 'New Nook',
        description: description.trim(),
        category,
        privacy,
      });
      if (response.success && response.meeting) {
        navigate(`/meeting/${response.meeting.roomId}`, {
          state: { title: response.meeting.title, category: response.meeting.category },
        });
      } else {
        setError(response.message || 'Failed to create Nook');
      }
    } catch (err) {
      setError(err.message || 'Network error while creating Nook');
    } finally {
      setLoading(false);
    }
  };

  const categoryIcons = {
    standup: '☀️', design: '✏️', sprint: '⚡', '1on1': '💬', general: '✨',
  };

  return (
    <div className="min-h-screen bg-nix-bg flex items-center justify-center p-5 relative overflow-hidden">
      {/* Ambient orbs */}
      <div className="absolute top-1/4 left-1/3 w-72 h-72 rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(137, 117, 201, 0.08) 0%, transparent 70%)' }} />
      <div className="absolute bottom-1/4 right-1/3 w-48 h-48 rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(244, 201, 218, 0.06) 0%, transparent 70%)' }} />

      <div
        className="w-full max-w-lg rounded-2xl relative overflow-hidden animate-slide-up"
        style={{
          background: 'linear-gradient(145deg, #28233C 0%, #231e38 100%)',
          border: '1px solid rgba(57, 51, 79, 0.8)',
          boxShadow: '0 32px 80px rgba(23, 21, 38, 0.7)',
        }}
      >
        {/* Top accent line */}
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-nix-lavender/40 to-transparent" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-5" style={{ borderBottom: '1px solid rgba(57, 51, 79, 0.5)' }}>
          <div>
            <h1 className="font-display font-bold text-lg text-nix-text tracking-tight">Create a Nook</h1>
            <p className="text-xs text-nix-muted mt-0.5">Configure your space and get a room code</p>
          </div>
          <Link
            to="/dashboard"
            className="p-2 text-nix-muted hover:text-nix-text hover:bg-nix-surface/60 rounded-xl transition-colors"
            aria-label="Back to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>

        <form onSubmit={handleCreate} className="p-6 space-y-5">
          {error && (
            <div
              className="p-3.5 rounded-xl flex items-start gap-3 animate-fade-in"
              style={{ background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)' }}
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span className="text-xs text-rose-400">{error}</span>
            </div>
          )}

          <Input
            label="Nook title (optional)"
            id="meeting-title"
            type="text"
            placeholder="e.g. Movie Night, Weekly Sync..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <div>
            <label htmlFor="meeting-desc" className="block text-xs font-semibold text-nix-muted mb-2 tracking-wide">
              Description (optional)
            </label>
            <textarea
              id="meeting-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What's this nook about?"
              className="w-full rounded-xl border border-nix-border bg-nix-surface text-nix-text placeholder-nix-muted/50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-nix-lavender/30 focus:border-nix-lavender/50 hover:border-nix-border-strong transition-all resize-none"
              style={{ '--tw-ring-color': 'rgba(182, 161, 245, 0.3)' }}
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-semibold text-nix-muted mb-2.5 tracking-wide">Category</label>
            <div className="grid grid-cols-3 gap-2">
              {meetingCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-medium border transition-all duration-200 text-left"
                  style={{
                    background: category === cat.id ? 'rgba(182, 161, 245, 0.12)' : 'rgba(52, 42, 84, 0.4)',
                    border: category === cat.id ? '1px solid rgba(182, 161, 245, 0.3)' : '1px solid rgba(57, 51, 79, 0.6)',
                    color: category === cat.id ? '#B6A1F5' : '#B9B2CD',
                  }}
                >
                  <span>{categoryIcons[cat.id] || '✦'}</span>
                  <span className="truncate">{cat.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Options row */}
          <div className="grid grid-cols-2 gap-3">
            {/* Schedule */}
            <div
              className="p-3.5 rounded-xl"
              style={{ background: 'rgba(52, 42, 84, 0.4)', border: '1px solid rgba(57, 51, 79, 0.5)' }}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-nix-muted mb-2 tracking-wide">
                <Clock className="w-3 h-3" />
                Schedule
              </div>
              <div className="flex gap-1.5">
                {['now', 'scheduled'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setDateOption(opt)}
                    className="flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-all"
                    style={{
                      background: dateOption === opt ? 'rgba(182, 161, 245, 0.15)' : 'transparent',
                      color: dateOption === opt ? '#B6A1F5' : '#B9B2CD',
                      border: dateOption === opt ? '1px solid rgba(182, 161, 245, 0.25)' : '1px solid transparent',
                    }}
                  >
                    {opt === 'now' ? 'Now' : 'Later'}
                  </button>
                ))}
              </div>
            </div>

            {/* Privacy */}
            <div
              className="p-3.5 rounded-xl"
              style={{ background: 'rgba(52, 42, 84, 0.4)', border: '1px solid rgba(57, 51, 79, 0.5)' }}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-nix-muted mb-2 tracking-wide">
                <span className="w-3 h-3 text-center">🔒</span>
                Access
              </div>
              <div className="flex gap-1.5">
                {[{ id: 'public', label: 'Open' }, { id: 'org', label: 'Private' }].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPrivacy(opt.id)}
                    className="flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-all"
                    style={{
                      background: privacy === opt.id ? 'rgba(182, 161, 245, 0.15)' : 'transparent',
                      color: privacy === opt.id ? '#B6A1F5' : '#B9B2CD',
                      border: privacy === opt.id ? '1px solid rgba(182, 161, 245, 0.25)' : '1px solid transparent',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-2" style={{ borderTop: '1px solid rgba(57, 51, 79, 0.4)' }}>
            <Button variant="ghost" size="md" onClick={() => navigate('/dashboard')}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              icon={Plus}
              loading={loading}
              disabled={loading}
            >
              {loading ? 'Creating...' : 'Create Nook'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
