import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import Button from './Button';

/**
 * Nix Design System — Modal
 */
export default function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'max-w-lg',
  showCloseButton = true,
}) {
  const modalRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? 'modal-title' : undefined}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-nix-bg/80 backdrop-blur-md transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Dialog */}
      <div
        ref={modalRef}
        className={`relative w-full ${maxWidth} bg-nix-surface border border-nix-border rounded-2xl shadow-nix-lg z-10 my-8 overflow-hidden animate-slide-up`}
        style={{ boxShadow: '0 8px 40px rgba(23, 21, 38, 0.8), 0 0 0 1px rgba(57, 51, 79, 0.8)' }}
      >
        {/* Top accent line */}
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-nix-lavender/40 to-transparent" />

        <div className="p-6">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              {title && (
                <h2 id="modal-title" className="text-base font-bold text-nix-text tracking-tight">
                  {title}
                </h2>
              )}
              {description && (
                <p className="text-xs text-nix-muted mt-1 leading-relaxed">
                  {description}
                </p>
              )}
            </div>
            {showCloseButton && (
              <Button
                variant="ghost"
                size="iconSm"
                onClick={onClose}
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>
          <div>{children}</div>
        </div>
      </div>
    </div>
  );
}
