import React from 'react';
import { Menu, Search, Bell } from 'lucide-react';
import Avatar from '../common/Avatar';
import { useAuth } from '../../context/AuthContext';

export default function Header({ onOpenSidebar, searchQuery = '', onSearchChange }) {
  const { user } = useAuth();

  const userName  = user?.name   || 'User';
  const userAvatar = user?.avatar || '';

  return (
    <header
      className="h-14 px-4 lg:px-6 flex items-center justify-between sticky top-0 z-20 transition-all"
      style={{
        background: 'rgba(23, 21, 38, 0.85)',
        backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(57, 51, 79, 0.6)',
      }}
    >
      <div className="flex items-center gap-3 flex-1 max-w-md">
        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={onOpenSidebar}
          className="p-2 -ml-2 text-nix-muted hover:text-nix-text rounded-xl hover:bg-nix-surface transition-colors lg:hidden"
          aria-label="Open navigation sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-nix-muted/60">
            <Search className="w-3.5 h-3.5" />
          </div>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
            placeholder="Search nooks..."
            className="w-full pl-8 pr-4 py-2 text-xs bg-nix-surface/60 hover:bg-nix-surface text-nix-text placeholder-nix-muted/50 rounded-xl border border-nix-border/50 focus:border-nix-lavender/40 focus:outline-none focus:ring-1 focus:ring-nix-lavender/20 transition-all"
            aria-label="Search"
          />
        </div>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-2">
        {/* Status pill */}
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] rounded-full font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>Online</span>
        </div>

        {/* Notifications */}
        <button
          type="button"
          className="relative p-2 text-nix-muted hover:text-nix-text hover:bg-nix-surface rounded-xl transition-colors"
          aria-label="Notifications"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-nix-lavender rounded-full" />
        </button>

        {/* Divider */}
        <div className="h-4 w-px bg-nix-border/60 hidden sm:block mx-1" />

        {/* User */}
        <button
          className="flex items-center gap-2 px-2 py-1 rounded-xl hover:bg-nix-surface transition-colors"
          aria-label="User profile"
        >
          <Avatar src={userAvatar} name={userName} size="sm" status="online" />
          <span className="text-xs font-medium text-nix-text hidden md:block">{userName.split(' ')[0]}</span>
        </button>
      </div>
    </header>
  );
}
