import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

/**
 * Nix SidePanel — shared meeting side panel wrapper (Chat, Participants, Files)
 */
export default function SidePanel({ isOpen, onClose, title, icon: Icon, children, footer }) {
  const [shouldRender, setShouldRender] = useState(isOpen);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
    } else {
      const timer = setTimeout(() => setShouldRender(false), 220);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  if (!shouldRender) return null;

  return (
    <div
      className={`absolute inset-y-0 right-0 md:relative w-full md:w-[300px] lg:w-[340px] flex flex-col z-30 transition-all duration-200 ease-out transform ${
        isOpen ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0 md:translate-x-0 md:hidden'
      }`}
      style={{
        background: 'rgba(23, 21, 38, 0.95)',
        backdropFilter: 'blur(20px)',
        borderLeft: '1px solid rgba(57, 51, 79, 0.7)',
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3.5 shrink-0"
        style={{ borderBottom: '1px solid rgba(57, 51, 79, 0.5)' }}
      >
        <div className="flex items-center gap-2">
          {Icon && <Icon className="w-4 h-4 text-nix-violet" />}
          <h2 className="text-sm font-semibold text-nix-text">{title}</h2>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-nix-muted hover:text-nix-text hover:bg-nix-surface transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-nix-lavender"
          aria-label={`Close ${title}`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col" style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(57, 51, 79, 0.8) transparent' }}>
        {children}
      </div>

      {/* Footer */}
      {footer && (
        <div
          className="p-3 shrink-0"
          style={{ borderTop: '1px solid rgba(57, 51, 79, 0.5)' }}
        >
          {footer}
        </div>
      )}
    </div>
  );
}
