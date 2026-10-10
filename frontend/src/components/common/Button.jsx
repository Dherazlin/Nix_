import React from 'react';

/**
 * Nix Design System — Button
 * Variants: primary | secondary | ghost | danger | outline | lavender
 */
export default function Button({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  className = '',
  onClick,
  'aria-label': ariaLabel,
  icon: Icon,
  iconPosition = 'left',
  ...props
}) {
  const baseStyles =
    'inline-flex items-center justify-center font-semibold transition-all duration-200 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-nix-bg disabled:opacity-40 disabled:cursor-not-allowed select-none shrink-0';

  const variants = {
    primary:
      'bg-nix-lavender-grad text-nix-bg shadow-nix-sm hover:shadow-nix-glow hover:brightness-110 focus-visible:ring-nix-lavender',
    lavender:
      'bg-nix-lavender/20 border border-nix-lavender/30 text-nix-lavender hover:bg-nix-lavender/30 hover:border-nix-lavender/50 focus-visible:ring-nix-lavender',
    secondary:
      'bg-nix-surface border border-nix-border text-nix-text hover:bg-nix-deep hover:border-nix-border-strong focus-visible:ring-nix-lavender',
    outline:
      'bg-transparent border border-nix-border text-nix-muted hover:text-nix-text hover:border-nix-border-strong focus-visible:ring-nix-lavender',
    ghost:
      'bg-transparent text-nix-muted hover:text-nix-text hover:bg-nix-surface focus-visible:ring-nix-lavender',
    danger:
      'bg-rose-600 hover:bg-rose-500 text-white shadow-sm focus-visible:ring-rose-500',
    dangerGhost:
      'text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 focus-visible:ring-rose-500',
  };

  const sizes = {
    sm:     'text-xs px-3 py-1.5 gap-1.5 rounded-lg',
    md:     'text-sm px-4 py-2.5 gap-2',
    lg:     'text-sm px-6 py-3.5 gap-2.5',
    xl:     'text-base px-8 py-4 gap-3',
    icon:   'p-2.5',
    iconSm: 'p-1.5',
    iconLg: 'p-3',
  };

  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      onClick={onClick}
      aria-label={ariaLabel}
      aria-busy={loading}
      className={`${baseStyles} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading ? (
        <>
          <svg
            className="animate-spin w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          {children && <span>{children}</span>}
        </>
      ) : (
        <>
          {Icon && iconPosition === 'left' && (
            <Icon className="w-4 h-4" aria-hidden="true" />
          )}
          {children}
          {Icon && iconPosition === 'right' && (
            <Icon className="w-4 h-4" aria-hidden="true" />
          )}
        </>
      )}
    </button>
  );
}
