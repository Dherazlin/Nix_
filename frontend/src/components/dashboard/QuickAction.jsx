import React from 'react';
import { ArrowRight } from 'lucide-react';

export default function QuickAction({ title, subtitle, icon: Icon, variant = 'primary', onClick }) {
  const isPrimary = variant === 'primary';

  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full text-left rounded-2xl border transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-nix-lavender flex items-start gap-4 relative overflow-hidden"
      style={
        isPrimary
          ? {
              background: 'linear-gradient(135deg, rgba(182, 161, 245, 0.15) 0%, rgba(137, 117, 201, 0.1) 100%)',
              border: '1px solid rgba(182, 161, 245, 0.25)',
              padding: '20px',
            }
          : {
              background: 'linear-gradient(145deg, #28233C 0%, #231e38 100%)',
              border: '1px solid rgba(57, 51, 79, 0.7)',
              padding: '20px',
            }
      }
    >
      {/* Hover glow */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{
          background: isPrimary
            ? 'radial-gradient(circle at 20% 50%, rgba(182, 161, 245, 0.08) 0%, transparent 60%)'
            : 'radial-gradient(circle at 20% 50%, rgba(182, 161, 245, 0.05) 0%, transparent 60%)',
        }}
      />

      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 relative z-10"
        style={
          isPrimary
            ? { background: 'rgba(182, 161, 245, 0.2)', border: '1px solid rgba(182, 161, 245, 0.3)', color: '#B6A1F5' }
            : { background: 'rgba(52, 42, 84, 0.8)', border: '1px solid rgba(57, 51, 79, 0.8)', color: '#8975C9' }
        }
      >
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>

      <div className="flex-1 min-w-0 relative z-10">
        <h3
          className="text-sm font-bold tracking-tight group-hover:text-nix-lavender transition-colors"
          style={{ color: isPrimary ? '#D9D1FF' : '#F8F3FF' }}
        >
          {title}
        </h3>
        <p className="text-xs mt-0.5 leading-relaxed" style={{ color: '#B9B2CD' }}>
          {subtitle}
        </p>
      </div>

      <ArrowRight
        className="w-4 h-4 shrink-0 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all duration-200 relative z-10"
        style={{ color: '#B6A1F5' }}
      />
    </button>
  );
}
