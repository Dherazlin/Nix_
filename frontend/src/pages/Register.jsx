import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, ArrowRight, AlertCircle } from 'lucide-react';
import Input from '../components/common/Input';
import Button from '../components/common/Button';
import { useAuth } from '../context/AuthContext';

const NixLogoMark = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <path d="M5 3l14 9-14 9V3z" fill="currentColor" />
  </svg>
);

export default function Register() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || !trimmedEmail || !password || !confirmPassword) {
      setError('Please fill in all fields.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }

    setIsSubmitting(true);
    try {
      await register(trimmedName, trimmedEmail, password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-nix-bg flex relative overflow-hidden">
      {/* Ambient orbs */}
      <div className="absolute top-1/4 right-1/3 w-80 h-80 rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(137, 117, 201, 0.09) 0%, transparent 70%)', zIndex: 0 }} />
      <div className="absolute bottom-1/3 left-1/4 w-56 h-56 rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(244, 201, 218, 0.06) 0%, transparent 70%)', zIndex: 0 }} />

      {/* Left decorative panel */}
      <div
        className="hidden lg:flex lg:w-[45%] xl:w-[50%] flex-col justify-between p-12 relative overflow-hidden"
        style={{ background: 'linear-gradient(145deg, #1f1a30 0%, #1a1628 100%)', borderRight: '1px solid rgba(57, 51, 79, 0.5)' }}
      >
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-nix-pink/30 to-transparent" />

        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-nix-lavender-grad flex items-center justify-center text-nix-bg shadow-nix-glow">
            <NixLogoMark />
          </div>
          <span className="font-display font-bold text-nix-text text-xl tracking-tight">Nix</span>
        </Link>

        <div className="space-y-6">
          <p className="font-display text-3xl xl:text-4xl font-bold text-nix-text leading-snug max-w-sm">
            Join the{' '}
            <span className="text-gradient-pink">universe</span>
            {'. '}Begin your journey.
          </p>
          <p className="text-sm text-nix-muted leading-relaxed max-w-xs">
            Create your free account and start building Nooks — your own intimate digital spaces.
          </p>

          {/* Steps preview */}
          <div className="flex flex-col gap-4 pt-2">
            {[
              { step: '01', text: 'Create your account' },
              { step: '02', text: 'Set up your first Nook' },
              { step: '03', text: 'Invite your people' },
            ].map((s, i) => (
              <div key={i} className="flex items-center gap-4">
                <span
                  className="text-xs font-bold font-mono shrink-0"
                  style={{ color: 'rgba(182, 161, 245, 0.5)' }}
                >
                  {s.step}
                </span>
                <div className="flex-1 h-px" style={{ background: 'rgba(57, 51, 79, 0.6)' }} />
                <span className="text-sm text-nix-muted text-right max-w-[160px]">{s.text}</span>
              </div>
            ))}
          </div>
        </div>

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

          <div className="mb-8">
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-nix-text tracking-tight mb-2">
              Create your account
            </h1>
            <p className="text-sm text-nix-muted">
              Join Nix and start building your digital universe
            </p>
          </div>

          {error && (
            <div
              className="mb-5 p-3.5 rounded-xl flex items-start gap-3 animate-fade-in"
              style={{ background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)' }}
              role="alert"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span className="text-rose-400 text-xs leading-relaxed">{error}</span>
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-4">
            <Input
              label="Full name"
              id="register-name"
              type="text"
              required
              placeholder="Your name"
              value={name}
              onChange={(e) => { setName(e.target.value); if (error) setError(''); }}
              icon={User}
            />

            <Input
              label="Email address"
              id="register-email"
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => { setEmail(e.target.value); if (error) setError(''); }}
              icon={Mail}
            />

            <Input
              label="Password"
              id="register-password"
              type="password"
              required
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => { setPassword(e.target.value); if (error) setError(''); }}
              icon={Lock}
            />

            <Input
              label="Confirm password"
              id="register-confirm-password"
              type="password"
              required
              placeholder="Repeat password"
              value={confirmPassword}
              onChange={(e) => { setConfirmPassword(e.target.value); if (error) setError(''); }}
              icon={Lock}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={isSubmitting}
              disabled={isSubmitting}
              icon={ArrowRight}
              iconPosition="right"
              className="w-full mt-2"
            >
              {isSubmitting ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>

          <div className="flex items-center gap-4 my-6">
            <div className="flex-1 nix-divider" />
            <span className="text-xs text-nix-muted/50">or</span>
            <div className="flex-1 nix-divider" />
          </div>

          <p className="text-center text-sm text-nix-muted">
            Already have an account?{' '}
            <Link to="/login" className="text-nix-lavender hover:text-nix-light font-semibold transition-colors">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
