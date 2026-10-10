import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Plus,
  LogIn,
  Calendar,
  Clock,
  Search,
  Activity,
  FolderOpen,
  Settings,
  HelpCircle,
  Radio,
  RefreshCw,
  Users,
} from 'lucide-react';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import QuickAction from '../components/dashboard/QuickAction';
import MeetingCard from '../components/dashboard/MeetingCard';
import ActivityItem from '../components/dashboard/ActivityItem';
import EmptyState from '../components/common/EmptyState';
import Button from '../components/common/Button';
import { useAuth } from '../context/AuthContext';
import { meetingApi } from '../utils/api';
import { recentActivities } from '../data/mockData';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [meetingView, setMeetingView] = useState('upcoming');
  const [searchQuery, setSearchQuery] = useState('');

  const [liveMeetings, setLiveMeetings] = useState([]);
  const [myMeetings, setMyMeetings] = useState([]);
  const [loadingMeetings, setLoadingMeetings] = useState(true);

  const loadDashboardData = useCallback(async () => {
    try {
      setLoadingMeetings(true);
      const [liveRes, myRes] = await Promise.all([
        meetingApi.getLiveMeetings().catch(() => ({ success: false, meetings: [] })),
        meetingApi.getMyMeetings().catch(() => ({ success: false, meetings: [] })),
      ]);
      if (liveRes.success && Array.isArray(liveRes.meetings)) setLiveMeetings(liveRes.meetings);
      if (myRes.success && Array.isArray(myRes.meetings)) setMyMeetings(myRes.meetings);
    } catch (err) {
      console.error('[Dashboard] Error loading meetings:', err);
    } finally {
      setLoadingMeetings(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
    const interval = setInterval(loadDashboardData, 10000);
    return () => clearInterval(interval);
  }, [loadDashboardData]);

  useEffect(() => {
    if (activeTab === 'recent') setMeetingView('recent');
    else if (activeTab === 'meetings') setMeetingView('upcoming');
  }, [activeTab]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = user?.name ? user.name.split(' ')[0] : 'friend';

  const filteredLive = liveMeetings.filter((m) => {
    const q = searchQuery.toLowerCase();
    return (
      (m.title || '').toLowerCase().includes(q) ||
      (m.roomId || m.id || '').toLowerCase().includes(q) ||
      (m.host?.name || '').toLowerCase().includes(q)
    );
  });

  const myActiveMeetings = myMeetings.filter((m) => m.status === 'live');
  const myPastMeetings   = myMeetings.filter((m) => m.status === 'ended');

  const filteredUpcoming = myActiveMeetings.filter((m) => {
    const q = searchQuery.toLowerCase();
    return (
      (m.title || '').toLowerCase().includes(q) ||
      (m.roomId || m.id || '').toLowerCase().includes(q)
    );
  });

  const filteredRecent = myPastMeetings.filter((m) => {
    const q = searchQuery.toLowerCase();
    return (
      (m.title || '').toLowerCase().includes(q) ||
      (m.roomId || m.id || '').toLowerCase().includes(q)
    );
  });

  const renderTabContent = () => {
    if (activeTab === 'files') {
      return (
        <EmptyState
          icon={FolderOpen}
          title="Shared Files & Notes"
          description="Project assets, recordings, and exports will appear here in a future update."
        />
      );
    }
    if (activeTab === 'settings') {
      return (
        <EmptyState
          icon={Settings}
          title="Settings"
          description="Audio devices, appearance, and account preferences will be configurable here."
        />
      );
    }
    if (activeTab === 'help') {
      return (
        <EmptyState
          icon={HelpCircle}
          title="Help & Docs"
          description="Keyboard shortcuts, guides, and troubleshooting resources will live here."
        />
      );
    }
    if (activeTab === 'members') {
      return (
        <EmptyState
          icon={Users}
          title="Members"
          description="A directory of people in your Nix universe will appear here soon."
        />
      );
    }

    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Left 2/3: Meetings */}
        <div className="lg:col-span-2 space-y-4">
          {/* Tab switcher */}
          <div
            className="flex items-center gap-1 p-1 rounded-xl"
            style={{ background: 'rgba(40, 35, 60, 0.8)', border: '1px solid rgba(57, 51, 79, 0.5)' }}
          >
            {[
              { id: 'upcoming', label: 'My Active Nooks', icon: Calendar, count: filteredUpcoming.length },
              { id: 'recent',   label: 'History',         icon: Clock,    count: filteredRecent.length },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = meetingView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMeetingView(tab.id)}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all duration-200"
                  style={{
                    background: isActive ? 'rgba(182, 161, 245, 0.15)' : 'transparent',
                    color: isActive ? '#B6A1F5' : '#B9B2CD',
                    border: isActive ? '1px solid rgba(182, 161, 245, 0.2)' : '1px solid transparent',
                  }}
                  aria-pressed={isActive}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  <span
                    className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                    style={{
                      background: isActive ? 'rgba(182, 161, 245, 0.2)' : 'rgba(57, 51, 79, 0.8)',
                      color: isActive ? '#D9D1FF' : '#B9B2CD',
                    }}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Meetings list */}
          {meetingView === 'upcoming' ? (
            filteredUpcoming.length === 0 ? (
              <EmptyState
                icon={Sparkles}
                title={searchQuery ? 'No matching nooks' : 'No active nooks'}
                description={
                  searchQuery
                    ? `No nooks matching "${searchQuery}".`
                    : 'Create a new Nook or join one using a room code.'
                }
                actionLabel={searchQuery ? 'Clear search' : 'Create a Nook'}
                actionIcon={Plus}
                onAction={() => (searchQuery ? setSearchQuery('') : navigate('/meeting/new'))}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredUpcoming.map((meeting) => (
                  <MeetingCard key={meeting.roomId || meeting._id || meeting.id} meeting={meeting} />
                ))}
              </div>
            )
          ) : filteredRecent.length === 0 ? (
            <EmptyState
              icon={Clock}
              title={searchQuery ? 'No matching history' : 'No past nooks found'}
              description={
                searchQuery
                  ? `No past nooks matching "${searchQuery}".`
                  : 'Nooks you host or join will be logged here.'
              }
              actionLabel={searchQuery ? 'Clear search' : 'Create a Nook'}
              actionIcon={Plus}
              onAction={() => (searchQuery ? setSearchQuery('') : navigate('/meeting/new'))}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredRecent.map((meeting) => (
                <MeetingCard key={meeting.roomId || meeting._id || meeting.id} meeting={meeting} isRecent />
              ))}
            </div>
          )}
        </div>

        {/* Right 1/3: Activity */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <Activity className="w-3.5 h-3.5 text-nix-violet" />
            <h2 className="text-xs font-bold text-nix-muted tracking-widest uppercase">Activity</h2>
          </div>
          <div
            className="rounded-2xl p-4"
            style={{ background: 'linear-gradient(145deg, #28233C 0%, #231e38 100%)', border: '1px solid rgba(57, 51, 79, 0.7)' }}
          >
            {recentActivities.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No activity yet"
                description="Recent call events and shared files will appear here."
                className="border-0 bg-transparent py-4"
              />
            ) : (
              <div>
                {recentActivities.map((act) => (
                  <ActivityItem key={act.id} activity={act} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-nix-bg flex" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          onOpenSidebar={() => setSidebarOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* Greeting */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 animate-fade-in">
            <div>
              <p className="text-xs text-nix-muted tracking-wide mb-1">{greeting}</p>
              <h1 className="font-display font-bold text-2xl sm:text-3xl text-nix-text tracking-tight">
                {firstName}
                <span className="text-nix-muted font-normal text-xl ml-2">✦</span>
              </h1>
              <p className="text-xs text-nix-muted mt-1">
                Your universe is ready. Create a Nook or jump into an active space.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/meeting/join')}
                icon={LogIn}
              >
                Join with code
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate('/meeting/new')}
                icon={Plus}
              >
                New Nook
              </Button>
            </div>
          </div>

          {/* Quick actions */}
          <section aria-label="Quick actions" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <QuickAction
              title="Create a Nook"
              subtitle="Start a room and invite your people instantly"
              icon={Sparkles}
              variant="primary"
              onClick={() => navigate('/meeting/new')}
            />
            <QuickAction
              title="Join with code"
              subtitle="Enter a room ID or paste an invite link"
              icon={LogIn}
              variant="secondary"
              onClick={() => navigate('/meeting/join')}
            />
          </section>

          {/* Live Nooks section */}
          <section aria-label="Live nooks" className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-60" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500" />
                </span>
                <h2 className="text-sm font-bold text-nix-text tracking-tight flex items-center gap-2">
                  Live Nooks
                  <span
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                    style={{
                      background: 'rgba(239, 68, 68, 0.12)',
                      border: '1px solid rgba(239, 68, 68, 0.2)',
                      color: '#f87171',
                    }}
                  >
                    {filteredLive.length} active
                  </span>
                </h2>
              </div>
              <button
                type="button"
                onClick={loadDashboardData}
                className="flex items-center gap-1.5 text-xs text-nix-muted hover:text-nix-lavender transition-colors"
                title="Refresh"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingMeetings ? 'animate-spin text-nix-lavender' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>

            {filteredLive.length === 0 ? (
              <div
                className="rounded-2xl p-5 text-center"
                style={{
                  background: 'rgba(40, 35, 60, 0.5)',
                  border: '1px solid rgba(57, 51, 79, 0.5)',
                  borderStyle: 'dashed',
                }}
              >
                <Radio className="w-5 h-5 text-nix-muted/40 mx-auto mb-2" />
                <p className="text-xs font-semibold text-nix-text/70">No live nooks right now</p>
                <p className="text-[11px] text-nix-muted mt-0.5">
                  Start a new one or check back soon
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredLive.map((meeting) => (
                  <MeetingCard key={meeting.roomId || meeting._id || meeting.id} meeting={meeting} />
                ))}
              </div>
            )}
          </section>

          {/* Tab content */}
          <section aria-label={activeTab}>
            {renderTabContent()}
          </section>
        </main>
      </div>
    </div>
  );
}
