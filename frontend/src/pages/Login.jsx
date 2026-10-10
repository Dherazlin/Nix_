import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, ArrowRight, AlertCircle } from 'lucide-react';
import Input from '../components/common/Input';
import Button from '../components/common/Button';
import { useAuth } from '../context/AuthContext';

const NixLogoMark = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <path d="M5 3l14 9-14 9V3z" fill="currentColor" />
  </svg>
);

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const from = location.state?.from?.pathname || '/dashboard';

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please fill in all fields.');
      return;
    }
    setIsSubmitting(true);
    try {
      await login(trimmedEmail, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-nix-bg flex relative overflow-hidden">
      {/* Ambient orbs */}
      <div className="absolute top-1/3 left-1/4 w-96 h-96 rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(137, 117, 201, 0.1) 0%, transparent 70%)', zIndex: 0 }} />
      <div className="absolute bottom-1/4 right-1/4 w-64 h-64 rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(244, 201, 218, 0.07) 0%, transparent 70%)', zIndex: 0 }} />

      {/* Left decorative panel — desktop only */}
      <div
        className="hidden lg:flex lg:w-[45%] xl:w-[50%] flex-col justify-between p-12 relative overflow-hidden"
        style={{ background: 'linear-gradient(145deg, #1f1a30 0%, #1a1628 100%)', borderRight: '1px solid rgba(57, 51, 79, 0.5)' }}
      >
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-nix-lavender/30 to-transparent" />

        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-nix-lavender-grad flex items-center justify-center text-nix-bg shadow-nix-glow">
            <NixLogoMark />
          </div>
          <span className="font-display font-bold text-nix-text text-xl tracking-tight">Nix</span>
        </Link>

        {/* Quote */}
        <div className="space-y-6">
          <p className="font-display text-3xl xl:text-4xl font-bold text-nix-text leading-snug max-w-sm">
            Your cozy corner of{' '}
            <span className="text-gradient-lavender">the internet</span>
            {' '}is waiting.
          </p>
          <p className="text-sm text-nix-muted leading-relaxed max-w-xs">
            Voice rooms, watch parties, real-time collaboration — all in one intimate digital universe.
          </p>

          {/* Feature dots */}
          <div className="flex flex-col gap-3 pt-2">
            {['Real-time voice & video rooms', 'Watch Together sync', 'Persistent Nook spaces'].map((f, i) => (
              <div key={i} className="flex items-center gap-3 text-sm text-nix-muted">
                <span className="w-1.5 h-1.5 rounded-full bg-nix-lavender shrink-0" />
                {f}
              </div>
            ))}
          </div>
        </div>

        {/* Bottom decorative orb */}
        <div className="absolute bottom-0 right-0 w-48 h-48 rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(182, 161, 245, 0.06) 0%, transparent 70%)', transform: 'translate(30%, 30%)' }} />

        <p className="text-xs text-nix-muted/50 z-10">© 2026 Nix — Digital Universe</p>
      </div>

      {/* Right auth panel */}
      <div className="flex-1 flex items-center justify-center p-6 relative z-10">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <Link to="/" className="flex items-center gap-2.5 mb-8 lg:hidden">
            <div className="w-8 h-8 rounded-xl bg-nix-lavender-grad flex items-center justify-center text-nix-bg shadow-nix-glow">
              <NixLogoMark />
            </div>
            <span className="font-display font-bold text-nix-text text-lg tracking-tight">Nix</span>
          </Link>

          {/* Header */}
          <div className="mb-8">
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-nix-text tracking-tight mb-2">
              Welcome back
            </h1>
            <p className="text-sm text-nix-muted">
              Sign in to re-enter your universe
            </p>
          </div>

          {/* Error */}
          {error && (
            <div
              className="mb-5 p-3.5 rounded-xl flex items-start gap-3 text-sm animate-fade-in"
              style={{ background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)' }}
              role="alert"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span className="text-rose-400 text-xs leading-relaxed">{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            <Input
              label="Email address"
              id="login-email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => { setEmail(e.target.value); if (error) setError(''); }}
              icon={Mail}
            />

            <Input
              label="Password"
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              placeholder="Your password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); if (error) setError(''); }}
              icon={Lock}
              endAdornment={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-nix-muted hover:text-nix-lavender transition-colors p-1"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => alert('Password reset will be available in a future release.')}
                className="text-xs text-nix-lavender hover:text-nix-light transition-colors"
              >
                Forgot password?
              </button>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={isSubmitting}
              disabled={isSubmitting}
              icon={ArrowRight}
              iconPosition="right"
              className="w-full"
            >
              {isSubmitting ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-4 my-6">
            <div className="flex-1 nix-divider" />
            <span className="text-xs text-nix-muted/50">or</span>
            <div className="flex-1 nix-divider" />
          </div>

          <p className="text-center text-sm text-nix-muted">
            New to Nix?{' '}
            <Link to="/register" className="text-nix-lavender hover:text-nix-light font-semibold transition-colors">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
