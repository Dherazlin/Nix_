import React from 'react';

/**
 * Nix Design System — Badge
 */
export default function Badge({
  children,
  variant = 'default',
  size = 'md',
  className = '',
}) {
  const variants = {
    default: 'bg-nix-deep/60 text-nix-muted border-nix-border',
    brand:   'bg-nix-lavender/15 text-nix-lavender border-nix-lavender/25',
    success: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    warning: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    danger:  'bg-rose-500/10 text-rose-400 border-rose-500/20 animate-pulse-soft',
    pink:    'bg-nix-pink/10 text-nix-pink border-nix-pink/20',
  };

  const sizes = {
    sm: 'text-[10px] px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold rounded-full border tracking-wide ${variants[variant] || variants.default} ${sizes[size] || sizes.md} ${className}`}
    >
      {children}
    </span>
  );
}
