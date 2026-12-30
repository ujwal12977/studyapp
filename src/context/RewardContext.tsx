import React, { createContext, useContext, useCallback, useRef, useState, useEffect } from 'react';
import { Sparkles, Trophy } from 'lucide-react';

export interface RewardTriggerOptions {
  title?: string;
  subtitle?: string;
  color?: string;
  intensity?: 'normal' | 'major'; // major = full day complete / big milestone
  x?: number; // viewport px (optional origin)
  y?: number;
}

interface RewardBannerState {
  id: number;
  title: string;
  subtitle?: string;
  color: string;
  intensity: 'normal' | 'major';
}

interface RewardContextValue {
  triggerReward: (options?: RewardTriggerOptions) => void;
  soundEnabled: boolean;
  toggleSound: () => void;
}

const SOUND_PREF_KEY = 'studyos_reward_sound_v1';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vr: number;
  alpha: number;
  decay: number;
  shape: 'rect' | 'circle' | 'star';
}

const PALETTE = [
  '#22c55e',
  '#10b981',
  '#6366f1',
  '#8b5cf6',
  '#0ea5e9',
  '#f59e0b',
  '#ec4899',
  '#f97316',
  '#facc15',
];

function playRewardChime(intensity: 'normal' | 'major') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = intensity === 'major' ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];
    const now = ctx.currentTime;

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(intensity === 'major' ? 0.09 : 0.06, now + i * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.35);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {}
}

const RewardContext = createContext<RewardContextValue | null>(null);

export const RewardProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [banner, setBanner] = useState<RewardBannerState | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SOUND_PREF_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SOUND_PREF_KEY, String(next));
      } catch {}
      return next;
    });
  }, []);

  const drawStar = (ctx: CanvasRenderingContext2D, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const outerA = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const innerA = outerA + Math.PI / 5;
      const ox = Math.cos(outerA) * r;
      const oy = Math.sin(outerA) * r;
      const ix = Math.cos(innerA) * (r * 0.45);
      const iy = Math.sin(innerA) * (r * 0.45);
      if (i === 0) ctx.moveTo(ox, oy);
      else ctx.lineTo(ox, oy);
      ctx.lineTo(ix, iy);
    }
    ctx.closePath();
    ctx.fill();
  };

  const animateRef = useRef<() => void>(() => {});

  const animate = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      rafRef.current = null;
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      rafRef.current = null;
      return;
    }

    const dpr = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const alive: Particle[] = [];
    for (const p of particlesRef.current) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.24; // gravity
      p.vx *= 0.985; // air drag
      p.rotation += p.vr;
      p.alpha -= p.decay;

      if (p.alpha <= 0.02 || p.y > height + 40) continue;

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;

      if (p.shape === 'rect') {
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.52);
      } else if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawStar(ctx, p.size * 0.65);
      }

      ctx.restore();
      alive.push(p);
    }

    particlesRef.current = alive;
    if (alive.length > 0) {
      rafRef.current = requestAnimationFrame(() => animateRef.current());
    } else {
      ctx.clearRect(0, 0, width, height);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    animateRef.current = animate;
  }, [animate]);

  const spawnBurst = useCallback(
    (originX: number, originY: number, color: string | undefined, intensity: 'normal' | 'major') => {
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reduced) return;

      const count = intensity === 'major' ? 90 : 38;
      const colors = color ? [color, '#facc15', '#ffffff', ...PALETTE.slice(0, 5)] : PALETTE;
      const shapes: Particle['shape'][] = ['rect', 'circle', 'star'];

      for (let i = 0; i < count; i++) {
        const angle = intensity === 'major'
          ? Math.random() * Math.PI * 2
          : -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
        const speed = intensity === 'major'
          ? 4 + Math.random() * 9.5
          : 3.5 + Math.random() * 6.5;
        particlesRef.current.push({
          x: originX + (Math.random() - 0.5) * 18,
          y: originY + (Math.random() - 0.5) * 14,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (intensity === 'major' ? 2 : 1.5),
          size: intensity === 'major' ? 6 + Math.random() * 6 : 5 + Math.random() * 5,
          color: colors[Math.floor(Math.random() * colors.length)],
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.25,
          alpha: 1,
          decay: intensity === 'major' ? 0.011 + Math.random() * 0.008 : 0.016 + Math.random() * 0.01,
          shape: shapes[Math.floor(Math.random() * shapes.length)],
        });
      }

      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(animate);
      }
    },
    [animate]
  );

  const triggerReward = useCallback(
    (options: RewardTriggerOptions = {}) => {
      const intensity = options.intensity || 'normal';
      const w = typeof window !== 'undefined' ? window.innerWidth : 1024;
      const h = typeof window !== 'undefined' ? window.innerHeight : 768;
      const x = options.x ?? w / 2;
      const y = options.y ?? (intensity === 'major' ? h * 0.34 : h * 0.45);

      spawnBurst(x, y, options.color, intensity);
      if (intensity === 'major') {
        setTimeout(() => spawnBurst(w * 0.28, h * 0.38, undefined, 'normal'), 160);
        setTimeout(() => spawnBurst(w * 0.72, h * 0.38, undefined, 'normal'), 300);
      }

      if (soundEnabled && typeof window !== 'undefined') {
        playRewardChime(intensity);
      }

      if (options.title) {
        if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
        setBanner({
          id: Date.now(),
          title: options.title,
          subtitle: options.subtitle,
          color: options.color || '#10b981',
          intensity,
        });
        bannerTimerRef.current = setTimeout(() => {
          setBanner(null);
        }, intensity === 'major' ? 3600 : 2200);
      }
    },
    [spawnBurst, soundEnabled]
  );

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, []);

  return (
    <RewardContext.Provider value={{ triggerReward, soundEnabled, toggleSound }}>
      {children}

      {/* Non-blocking particle burst layer */}
      <canvas
        ref={canvasRef}
        className="reward-confetti-canvas"
        aria-hidden="true"
      />

      {/* Animated Reward Milestone Pill */}
      {banner && (
        <div
          key={banner.id}
          className={`reward-banner ${banner.intensity === 'major' ? 'reward-banner-major' : ''}`}
          style={{ '--reward-color': banner.color } as React.CSSProperties}
          role="status"
          aria-live="polite"
        >
          <div className="reward-banner-icon">
            {banner.intensity === 'major' ? <Trophy size={18} /> : <Sparkles size={16} />}
          </div>
          <div className="reward-banner-text">
            <div className="reward-banner-title">{banner.title}</div>
            {banner.subtitle && <div className="reward-banner-subtitle">{banner.subtitle}</div>}
          </div>
        </div>
      )}
    </RewardContext.Provider>
  );
};

export const useReward = (): RewardContextValue => {
  const ctx = useContext(RewardContext);
  if (!ctx) {
    return {
      triggerReward: () => {},
      soundEnabled: false,
      toggleSound: () => {},
    };
  }
  return ctx;
};
