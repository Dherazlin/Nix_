import React, { forwardRef } from 'react';

/**
 * Nix Design System — Input
 */
const Input = forwardRef(function Input(
  {
    label,
    id,
    type = 'text',
    error,
    helperText,
    icon: Icon,
    endAdornment,
    className = '',
    inputClassName = '',
    required = false,
    ...props
  },
  ref
) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold text-nix-muted mb-2 tracking-wide">
          {label}
          {required && <span className="text-rose-400 ml-0.5">*</span>}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-nix-violet/70">
            <Icon className="w-4 h-4" aria-hidden="true" />
          </div>
        )}
        <input
          ref={ref}
          id={inputId}
          type={type}
          required={required}
          aria-invalid={!!error}
          aria-describedby={error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined}
          className={`
            w-full rounded-xl border bg-nix-surface text-nix-text placeholder-nix-muted/60
            px-3.5 py-3 text-sm
            transition-all duration-200
            focus:outline-none focus:ring-2 focus:ring-nix-lavender/40 focus:border-nix-lavender/60
            focus:bg-nix-deep
            disabled:opacity-50 disabled:cursor-not-allowed
            ${Icon ? 'pl-10' : ''}
            ${endAdornment ? 'pr-14' : ''}
            ${
              error
                ? 'border-rose-500/50 focus:border-rose-400 focus:ring-rose-400/30'
                : 'border-nix-border hover:border-nix-border-strong'
            }
            ${inputClassName}
          `}
          {...props}
        />
        {endAdornment && (
          <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
            {endAdornment}
          </div>
        )}
      </div>
      {error && (
        <p id={`${inputId}-error`} className="mt-1.5 text-xs text-rose-400 flex items-center gap-1">
          <span className="w-1 h-1 rounded-full bg-rose-400 inline-block" />
          {error}
        </p>
      )}
      {!error && helperText && (
        <p id={`${inputId}-helper`} className="mt-1.5 text-xs text-nix-muted">
          {helperText}
        </p>
      )}
    </div>
  );
});

export default Input;
