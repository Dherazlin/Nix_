import React from 'react';

/**
 * Nix Design System — LoadingScreen
 */
export default function LoadingScreen({ message = 'Entering Nix...' }) {
  return (
    <div className="min-h-screen w-full bg-nix-bg flex flex-col items-center justify-center p-4 text-center relative overflow-hidden">
      {/* Background orbs */}
      <div className="absolute top-1/4 left-1/3 w-64 h-64 rounded-full bg-nix-lavender/8 blur-3xl animate-pulse-soft" />
      <div className="absolute bottom-1/4 right-1/3 w-48 h-48 rounded-full bg-nix-pink/6 blur-3xl animate-pulse-soft" style={{ animationDelay: '1.5s' }} />

      <div className="relative z-10 flex flex-col items-center gap-6 animate-fade-in">
        {/* Logo orb */}
        <div className="relative">
          <div className="w-16 h-16 rounded-2xl bg-nix-lavender-grad flex items-center justify-center shadow-nix-glow animate-glow">
            <svg className="w-8 h-8 text-nix-bg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 3l14 9-14 9V3z" />
            </svg>
          </div>
          {/* Spinning ring */}
          <svg
            className="absolute inset-0 -m-1 w-[4.5rem] h-[4.5rem] animate-spin"
            style={{ animationDuration: '3s' }}
            viewBox="0 0 72 72"
            fill="none"
          >
            <circle
              cx="36" cy="36" r="34"
              stroke="url(#spinGrad)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="60 150"
            />
            <defs>
              <linearGradient id="spinGrad" x1="0" y1="0" x2="72" y2="72" gradientUnits="userSpaceOnUse">
                <stop stopColor="#B6A1F5" />
                <stop offset="1" stopColor="#B6A1F5" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <div>
          <h2 className="text-xl font-bold font-display text-nix-text tracking-tight">Nix</h2>
          <p className="text-sm text-nix-muted mt-1">{message}</p>
        </div>
      </div>
    </div>
  );
}
