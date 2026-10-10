import React, { useEffect, useRef } from 'react';
import { Settings, Info, AlertTriangle, Keyboard } from 'lucide-react';

export default function MoreMenu({ isOpen, onClose, onOpenSettings, onOpenInfo }) {
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) onClose();
    };
    if (isOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const items = [
    {
      icon: Settings,
      label: 'Audio & Video Settings',
      action: () => { onClose(); if (onOpenSettings) onOpenSettings(); },
    },
    {
      icon: Info,
      label: 'Nook Information',
      action: () => { onClose(); if (onOpenInfo) onOpenInfo(); },
    },
    {
      icon: AlertTriangle,
      label: 'Report a Problem',
      action: () => { onClose(); alert('Report dialog coming soon.'); },
    },
    {
      icon: Keyboard,
      label: 'Keyboard Shortcuts',
      action: () => {
        onClose();
        alert('Keyboard shortcuts:\n• Space / M — Toggle Mic\n• V — Toggle Camera\n• C — Open Chat\n• P — Participants');
      },
    },
  ];

  return (
    <div
      ref={menuRef}
      className="absolute bottom-16 right-4 sm:right-auto z-40 w-52 rounded-2xl p-1.5 animate-slide-up"
      style={{
        background: 'rgba(28, 24, 42, 0.97)',
        backdropFilter: 'blur(20px)',
        border: '1px solid rgba(57, 51, 79, 0.8)',
        boxShadow: '0 16px 40px rgba(23, 21, 38, 0.8)',
      }}
    >
      <div
        className="px-3 py-2 text-[10px] font-bold uppercase tracking-widest"
        style={{ color: 'rgba(185, 178, 205, 0.5)', borderBottom: '1px solid rgba(57, 51, 79, 0.5)' }}
      >
        Nook Options
      </div>

      <div className="space-y-0.5 mt-1.5">
        {items.map((item, idx) => {
          const Icon = item.icon;
          return (
            <button
              key={idx}
              type="button"
              onClick={item.action}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-nix-muted hover:text-nix-text transition-colors text-left"
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(52, 42, 84, 0.6)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
            >
              <Icon className="w-3.5 h-3.5 text-nix-violet/70 shrink-0" />
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
