import React, { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Sparkles, Users, Tv, Mic, Star } from 'lucide-react';
import Button from '../components/common/Button';

const features = [
  {
    icon: Mic,
    title: 'Voice Rooms',
    description: 'Crystal-clear voice chat with WebRTC — talk to your people like you\'re in the same room.',
  },
  {
    icon: Tv,
    title: 'Watch Together',
    description: 'Stream any video in perfect sync. React, laugh, and discover things together in real time.',
  },
  {
    icon: Users,
    title: 'Nooks',
    description: 'Your own persistent digital spaces to hang out, collaborate, and create with friends.',
  },
  {
    icon: Sparkles,
    title: 'Alive & Connected',
    description: 'Real-time presence, live member activity, and seamless room state synchronized across everyone.',
  },
];

const NixLogoMark = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M5 3l14 9-14 9V3z" fill="currentColor" />
  </svg>
);

export default function Landing() {
  const navigate = useNavigate();
  const canvasRef = useRef(null);

  // Animated star field
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animFrame;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const stars = Array.from({ length: 80 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 1.2 + 0.2,
      opacity: Math.random() * 0.5 + 0.1,
      speed: Math.random() * 0.3 + 0.05,
      phase: Math.random() * Math.PI * 2,
    }));

    let t = 0;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      t += 0.008;
      stars.forEach((s) => {
        const opacity = s.opacity * (0.6 + 0.4 * Math.sin(t * s.speed + s.phase));
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(182, 161, 245, ${opacity})`;
        ctx.fill();
      });
      animFrame = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(animFrame);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="min-h-screen bg-nix-bg flex flex-col relative overflow-x-hidden">
      {/* Star canvas */}
      <canvas
        ref={canvasRef}
        className="fixed inset-0 pointer-events-none"
        style={{ zIndex: 0, opacity: 0.7 }}
        aria-hidden="true"
      />

      {/* Ambient orbs */}
      <div className="fixed top-0 left-1/4 w-[500px] h-[500px] rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(137, 117, 201, 0.08) 0%, transparent 70%)', zIndex: 0 }} />
      <div className="fixed bottom-0 right-1/4 w-[400px] h-[400px] rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(244, 201, 218, 0.06) 0%, transparent 70%)', zIndex: 0 }} />

      {/* ── Navigation ── */}
      <header
        className="relative z-30 fixed top-0 w-full"
        style={{
          background: 'rgba(23, 21, 38, 0.8)',
          backdropFilter: 'blur(20px)',
          borderBottom: '1px solid rgba(57, 51, 79, 0.4)',
        }}
      >
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-xl bg-nix-lavender-grad flex items-center justify-center text-nix-bg shadow-nix-glow">
              <NixLogoMark size={16} />
            </div>
            <span className="font-display font-bold text-nix-text tracking-tight text-base">Nix</span>
          </Link>

          <div className="flex items-center gap-3">
            <Link to="/login">
              <Button variant="ghost" size="sm">Sign In</Button>
            </Link>
            <Link to="/register">
              <Button variant="primary" size="sm" icon={ArrowRight} iconPosition="right">
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* ── Hero ── */}
      <main className="relative z-10 flex-1 flex flex-col">
        <section className="flex-1 flex flex-col items-center justify-center text-center pt-32 pb-24 px-5">
          {/* Eyebrow badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-8 animate-fade-in"
            style={{
              background: 'rgba(182, 161, 245, 0.08)',
              border: '1px solid rgba(182, 161, 245, 0.2)',
            }}
          >
            <Star className="w-3.5 h-3.5 text-nix-lavender" />
            <span className="text-xs font-semibold text-nix-lavender tracking-wide">Your social universe awaits</span>
          </div>

          {/* Headline */}
          <h1
            className="font-display font-bold text-5xl sm:text-7xl lg:text-8xl text-nix-text max-w-4xl leading-[1.05] mb-6 animate-slide-up tracking-tight"
            style={{ animationDelay: '0.1s' }}
          >
            A place to
            <br />
            <span className="text-gradient-lavender">hang out</span>
            <br />
            together
          </h1>

          <p
            className="text-base sm:text-lg text-nix-muted max-w-xl mb-12 leading-relaxed animate-slide-up"
            style={{ animationDelay: '0.2s' }}
          >
            Nix is your intimate corner of the internet — a universe of cozy spaces where you can
            talk, watch, and just exist with the people you love.
          </p>

          {/* CTAs */}
          <div
            className="flex flex-col sm:flex-row items-center gap-3 mb-20 w-full sm:w-auto animate-slide-up"
            style={{ animationDelay: '0.3s' }}
          >
            <Button
              size="lg"
              variant="primary"
              onClick={() => navigate('/register')}
              icon={ArrowRight}
              iconPosition="right"
              className="w-full sm:w-auto text-sm"
            >
              Create your universe
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => navigate('/login')}
              className="w-full sm:w-auto text-sm"
            >
              Sign in
            </Button>
          </div>

          {/* Hero visual — abstract Nook preview */}
          <div
            className="w-full max-w-3xl rounded-2xl overflow-hidden animate-slide-up relative"
            style={{
              animationDelay: '0.4s',
              background: 'linear-gradient(145deg, #28233C 0%, #231e38 100%)',
              border: '1px solid rgba(57, 51, 79, 0.8)',
              boxShadow: '0 32px 80px rgba(23, 21, 38, 0.8)',
            }}
          >
            {/* Top accent */}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-nix-lavender/40 to-transparent" />

            {/* Mock room header */}
            <div
              className="flex items-center justify-between px-5 py-3"
              style={{ borderBottom: '1px solid rgba(57, 51, 79, 0.6)', background: 'rgba(23, 21, 38, 0.5)' }}
            >
              <div className="flex items-center gap-3">
                <div className="flex gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500/70" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500/70" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/70" />
                </div>
                <span className="text-xs font-mono text-nix-muted">Nix · Movie Night</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-nix-lavender">
                <span className="w-1.5 h-1.5 rounded-full bg-nix-lavender animate-pulse" />
                <span>4 in nook</span>
              </div>
            </div>

            {/* Mock participant grid */}
            <div className="p-4 grid grid-cols-2 gap-3" style={{ minHeight: '200px' }}>
              {[
                { name: 'Mia', color: 'from-violet-600 to-indigo-700', initial: 'M', speaking: true },
                { name: 'Jake', color: 'from-rose-500 to-pink-600', initial: 'J', speaking: false },
                { name: 'Priya', color: 'from-emerald-500 to-teal-600', initial: 'P', speaking: false },
                { name: 'You', color: 'from-amber-500 to-orange-600', initial: 'Y', speaking: false },
              ].map((p, i) => (
                <div
                  key={i}
                  className="relative rounded-xl flex items-center justify-center"
                  style={{
                    background: 'rgba(40, 35, 60, 0.8)',
                    border: p.speaking ? '1px solid rgba(182, 161, 245, 0.5)' : '1px solid rgba(57, 51, 79, 0.6)',
                    minHeight: '90px',
                    boxShadow: p.speaking ? '0 0 12px rgba(182, 161, 245, 0.15)' : 'none',
                  }}
                >
                  <div className={`w-12 h-12 rounded-full bg-gradient-to-br ${p.color} flex items-center justify-center text-white font-bold text-base`}>
                    {p.initial}
                  </div>
                  <div
                    className="absolute bottom-2 left-2 text-[10px] font-medium text-nix-muted px-2 py-0.5 rounded-md"
                    style={{ background: 'rgba(23, 21, 38, 0.7)' }}
                  >
                    {p.name}
                    {p.speaking && <span className="text-nix-lavender ml-1">♪</span>}
                  </div>
                  {p.speaking && (
                    <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-nix-lavender animate-pulse" />
                  )}
                </div>
              ))}
            </div>

            {/* Mock controls bar */}
            <div
              className="px-5 py-3 flex items-center justify-center gap-3"
              style={{ borderTop: '1px solid rgba(57, 51, 79, 0.6)', background: 'rgba(23, 21, 38, 0.5)' }}
            >
              {['Mic', 'Camera', 'Watch', 'Chat', '·'].map((label, i) => (
                <div
                  key={i}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-[10px] font-medium"
                  style={{
                    background: i === 2 ? 'rgba(182, 161, 245, 0.2)' : 'rgba(52, 42, 84, 0.6)',
                    border: i === 2 ? '1px solid rgba(182, 161, 245, 0.3)' : '1px solid rgba(57, 51, 79, 0.5)',
                    color: i === 2 ? '#B6A1F5' : '#B9B2CD',
                  }}
                >
                  {label}
                </div>
              ))}
              <div
                className="ml-4 px-4 py-2 rounded-xl text-[10px] font-semibold text-rose-400"
                style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)' }}
              >
                Leave
              </div>
            </div>
          </div>
        </section>

        {/* ── Features ── */}
        <section className="relative z-10 px-5 pb-24 max-w-6xl mx-auto w-full">
          <div className="text-center mb-14">
            <h2 className="font-display font-bold text-3xl sm:text-4xl text-nix-text tracking-tight mb-3">
              Everything you need,<br />
              <span className="text-gradient-lavender">nothing you don't</span>
            </h2>
            <p className="text-sm text-nix-muted max-w-md mx-auto">
              Built for the moments that matter — hanging out, watching things, talking freely.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {features.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <div
                  key={idx}
                  className="group p-6 rounded-2xl border border-nix-border hover:border-nix-border-strong transition-all duration-300 cursor-default"
                  style={{ background: 'linear-gradient(145deg, #28233C 0%, #231e38 100%)' }}
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center mb-4 text-nix-lavender transition-transform duration-300 group-hover:scale-110"
                    style={{ background: 'rgba(182, 161, 245, 0.1)', border: '1px solid rgba(182, 161, 245, 0.15)' }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-nix-text mb-2 tracking-tight">{feat.title}</h3>
                  <p className="text-xs text-nix-muted leading-relaxed">{feat.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── CTA Banner ── */}
        <section className="relative z-10 px-5 pb-24">
          <div
            className="max-w-3xl mx-auto rounded-3xl p-10 text-center relative overflow-hidden"
            style={{
              background: 'linear-gradient(135deg, rgba(137, 117, 201, 0.15) 0%, rgba(52, 42, 84, 0.4) 100%)',
              border: '1px solid rgba(182, 161, 245, 0.2)',
            }}
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-nix-lavender/40 to-transparent" />
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-nix-text mb-3">
              Your universe is waiting
            </h2>
            <p className="text-sm text-nix-muted mb-8 max-w-xs mx-auto">
              Create a Nook, invite your people, and start building your corner of the internet.
            </p>
            <Button
              size="lg"
              variant="primary"
              onClick={() => navigate('/register')}
              icon={ArrowRight}
              iconPosition="right"
            >
              Enter Nix
            </Button>
          </div>
        </section>
      </main>

      {/* ── Footer ── */}
      <footer
        className="relative z-10 py-6"
        style={{ borderTop: '1px solid rgba(57, 51, 79, 0.4)' }}
      >
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-nix-muted">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-lg bg-nix-lavender-grad flex items-center justify-center text-nix-bg">
              <NixLogoMark size={10} />
            </div>
            <span className="font-semibold text-nix-text/80">Nix</span>
            <span className="text-nix-muted/40">· Digital Social Universe</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-nix-lavender transition-colors">Sign In</Link>
            <Link to="/register" className="hover:text-nix-lavender transition-colors">Register</Link>
            <Link to="/dashboard" className="hover:text-nix-lavender transition-colors">Dashboard</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
