import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Sparkles,
  Clock,
  LogOut,
  X,
  Settings,
  HelpCircle,
  Users,
} from 'lucide-react';
import Avatar from '../common/Avatar';
import { useAuth } from '../../context/AuthContext';

const NixLogoMark = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="text-nix-bg">
    <path d="M5 3l14 9-14 9V3z" fill="currentColor" />
  </svg>
);

export default function Sidebar({ isOpen, onClose, activeTab, onTabChange }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const navItems = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'meetings',  label: 'Nooks',  icon: Sparkles },
    { id: 'recent',   label: 'Recent',  icon: Clock },
    { id: 'members',  label: 'Members', icon: Users },
  ];

  const bottomNavItems = [
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'help',     label: 'Help',     icon: HelpCircle },
  ];

  const handleNavClick = (itemId) => {
    if (onTabChange) onTabChange(itemId);
    if (onClose) onClose();
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const userName  = user?.name  || 'User';
  const userEmail = user?.email || '';
  const userAvatar = user?.avatar || '';

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-nix-bg/70 backdrop-blur-sm z-40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 w-64 flex flex-col justify-between transition-transform duration-300 ease-out lg:translate-x-0 lg:static lg:z-auto ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{
          background: 'linear-gradient(180deg, #1f1a30 0%, #1a1628 100%)',
          borderRight: '1px solid rgba(57, 51, 79, 0.8)',
        }}
        aria-label="Main Navigation"
      >
        {/* Top section */}
        <div className="flex flex-col">
          {/* Brand */}
          <div className="h-16 px-5 flex items-center justify-between border-b border-nix-border/60">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-nix-lavender-grad flex items-center justify-center shadow-nix-glow">
                <NixLogoMark />
              </div>
              <div>
                <span className="font-display font-bold text-nix-text tracking-tight text-base leading-none">Nix</span>
                <div className="text-[10px] text-nix-lavender font-medium tracking-widest uppercase mt-0.5">Universe</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-nix-muted hover:text-nix-text rounded-lg lg:hidden transition-colors"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* User profile */}
          <div className="p-4">
            <div
              className="flex items-center gap-3 p-3 rounded-xl transition-colors cursor-default"
              style={{ background: 'rgba(52, 42, 84, 0.4)', border: '1px solid rgba(57, 51, 79, 0.5)' }}
            >
              <Avatar src={userAvatar} name={userName} size="sm" status="online" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-nix-text truncate">{userName}</p>
                <p className="text-[10px] text-nix-muted truncate">{userEmail}</p>
              </div>
              <div className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
            </div>
          </div>

          {/* Nav label */}
          <div className="px-5 mb-2">
            <span className="text-[10px] font-semibold text-nix-muted/60 tracking-widest uppercase">Navigate</span>
          </div>

          {/* Navigation */}
          <nav className="px-3 space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all duration-150 text-left group ${
                    isActive
                      ? 'bg-nix-lavender/15 text-nix-lavender border border-nix-lavender/20'
                      : 'text-nix-muted hover:bg-nix-surface/60 hover:text-nix-text border border-transparent'
                  }`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? 'text-nix-lavender' : 'text-nix-muted/70 group-hover:text-nix-muted'
                    }`}
                  />
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="ml-auto w-1 h-1 rounded-full bg-nix-lavender" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom section */}
        <div className="p-3 border-t border-nix-border/50 space-y-0.5">
          {bottomNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors text-left ${
                  isActive
                    ? 'bg-nix-lavender/15 text-nix-lavender'
                    : 'text-nix-muted hover:bg-nix-surface/50 hover:text-nix-text'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium text-rose-400/80 hover:text-rose-400 hover:bg-rose-500/10 transition-colors text-left mt-1"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
