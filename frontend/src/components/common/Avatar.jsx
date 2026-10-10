import React, { useState } from 'react';

/**
 * Nix Design System — Avatar
 */
export default function Avatar({
  src,
  alt = '',
  name = '',
  initials,
  size = 'md',
  status,
  isSpeaking = false,
  className = '',
}) {
  const [imageError, setImageError] = useState(false);

  const computedInitials =
    initials ||
    (name
      ? name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
      : 'U');

  const sizes = {
    xs:  'w-6 h-6 text-[9px]',
    sm:  'w-8 h-8 text-[11px]',
    md:  'w-10 h-10 text-sm',
    lg:  'w-12 h-12 text-base',
    xl:  'w-16 h-16 text-xl',
    '2xl': 'w-24 h-24 text-3xl',
  };

  const statusSizes = {
    xs:  'w-1.5 h-1.5 ring-1',
    sm:  'w-2 h-2 ring-1',
    md:  'w-2.5 h-2.5 ring-2',
    lg:  'w-3 h-3 ring-2',
    xl:  'w-3.5 h-3.5 ring-2',
    '2xl': 'w-5 h-5 ring-2',
  };

  const statusColors = {
    online:  'bg-emerald-400',
    busy:    'bg-rose-500',
    away:    'bg-amber-400',
    offline: 'bg-nix-muted',
  };

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 rounded-full select-none ${
        isSpeaking ? 'ring-2 ring-nix-lavender ring-offset-2 ring-offset-nix-bg animate-glow' : ''
      } ${className}`}
    >
      {src && !imageError ? (
        <img
          src={src}
          alt={alt || name}
          onError={() => setImageError(true)}
          className={`${sizes[size] || sizes.md} rounded-full object-cover`}
          style={{ border: '1px solid rgba(57, 51, 79, 0.6)' }}
        />
      ) : (
        <div
          className={`${sizes[size] || sizes.md} rounded-full bg-nix-deep border border-nix-border text-nix-lavender flex items-center justify-center font-semibold`}
        >
          {computedInitials}
        </div>
      )}

      {status && (
        <span
          className={`absolute bottom-0 right-0 rounded-full ring-nix-bg ${
            statusSizes[size] || statusSizes.md
          } ${statusColors[status] || statusColors.online}`}
          aria-label={`Status: ${status}`}
        />
      )}
    </div>
  );
}
