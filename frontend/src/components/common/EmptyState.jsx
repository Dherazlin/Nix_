import React from 'react';
import Button from './Button';

/**
 * Nix Design System — EmptyState
 */
export default function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  actionIcon,
  className = '',
}) {
  return (
    <div className={`flex flex-col items-center justify-center text-center p-8 rounded-2xl border border-dashed border-nix-border bg-nix-surface/30 ${className}`}>
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-nix-deep border border-nix-border flex items-center justify-center text-nix-violet mb-4">
          <Icon className="w-5 h-5 stroke-[1.5]" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-nix-text tracking-tight">
        {title}
      </h3>
      {description && (
        <p className="text-xs text-nix-muted max-w-xs mt-1.5 mb-4 leading-relaxed">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <Button
          variant="lavender"
          size="sm"
          onClick={onAction}
          icon={actionIcon}
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
