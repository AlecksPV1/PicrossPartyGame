import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { Music, Music2, Volume2, VolumeX } from 'lucide-react';
import clsx from 'clsx';
import { getSoundSettings, setSoundSettings, sfx, subscribeSound } from '../lib/sound';

function useSoundSettings() {
  return useSyncExternalStore(subscribeSound, getSoundSettings);
}

/** Floating music / sound effects switches. */
export function SoundToggle() {
  const settings = useSoundSettings();
  return (
    <div className="fixed z-50 flex gap-2" style={{ top: 'calc(var(--safe-y) + 0.75rem)', right: 'calc(var(--safe-x) + 0.75rem)' }}>
      <button
        aria-label={settings.music ? 'Silenciar música' : 'Activar música'}
        title={settings.music ? 'Silenciar música' : 'Activar música'}
        onClick={() => setSoundSettings({ music: !settings.music })}
        className={clsx('btn btn-light w-[2.75rem] h-[2.75rem] p-0 rounded-xl', !settings.music && 'opacity-60')}
      >
        {settings.music ? <Music size={20} /> : <Music2 size={20} className="opacity-40" />}
      </button>
      <button
        aria-label={settings.sfx ? 'Silenciar efectos' : 'Activar efectos'}
        title={settings.sfx ? 'Silenciar efectos' : 'Activar efectos'}
        onClick={() => {
          setSoundSettings({ sfx: !settings.sfx });
          sfx.click();
        }}
        className={clsx('btn btn-light w-[2.75rem] h-[2.75rem] p-0 rounded-xl', !settings.sfx && 'opacity-60')}
      >
        {settings.sfx ? <Volume2 size={20} /> : <VolumeX size={20} />}
      </button>
    </div>
  );
}

/** Current window size, updated on resize / rotation. */
export function useViewport() {
  const [size, setSize] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  useEffect(() => {
    const onResize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return size;
}

const CONFETTI_COLORS = ['#e53935', '#fb8c00', '#fdd835', '#43c04a', '#4fc3f7', '#1e5fd6', '#9c27b0', '#ff80b5'];

/** Burst of falling confetti over the whole screen. */
export function Confetti({ count = 90 }: { count?: number }) {
  const [pieces] = useState(() => Array.from({ length: count }, (_, i) => ({
    id: i,
    left: Math.random() * 100,
    size: 6 + Math.random() * 8,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    duration: 2.2 + Math.random() * 2,
    delay: Math.random() * 0.8,
    drift: (Math.random() - 0.5) * 200,
    spin: (Math.random() - 0.5) * 1440,
    round: Math.random() > 0.6,
  })));

  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden>
      {pieces.map((p) => (
        <span
          key={p.id}
          className="absolute top-0"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.round ? p.size : p.size * 0.5,
            backgroundColor: p.color,
            borderRadius: p.round ? '50%' : 2,
            animation: `confetti-fall ${p.duration}s cubic-bezier(.3,.6,.6,1) ${p.delay}s both`,
            '--drift': `${p.drift}px`,
            '--spin': `${p.spin}deg`,
          } as CSSProperties}
        />
      ))}
    </div>
  );
}

const LOGO_PIXELS = [
  '.KK.KK.',
  'KRRKRRK',
  'KRRRRRK',
  '.KRRRK.',
  '..KRK..',
  '...K...',
];
const LOGO_COLORS: Record<string, string> = { K: '#ff80b5', R: '#e53935' };

/** Game logo with a pixel heart that fills in cell by cell. */
export function Logo({ size = 'lg' }: { size?: 'lg' | 'sm' }) {
  const px = size === 'lg' ? 0.75 : 0.45; // rem, so it scales with the screen
  return (
    <div className="flex flex-col items-center">
      <div
        className="grid gap-[2px] mb-3 animate-float"
        style={{ gridTemplateColumns: `repeat(7, ${px}rem)` }}
        aria-hidden
      >
        {LOGO_PIXELS.flatMap((row, r) => [...row].map((ch, c) => (
          <span
            key={`${r}-${c}`}
            className={clsx('rounded-[3px]', ch !== '.' && 'animate-pop-in')}
            style={{
              width: `${px}rem`,
              height: `${px}rem`,
              backgroundColor: ch === '.' ? 'transparent' : LOGO_COLORS[ch],
              animationDelay: `${(r * 7 + c) * 25}ms`,
            }}
          />
        )))}
      </div>
      <h1 className={clsx('title-outline leading-none text-center', size === 'lg' ? 'text-5xl sm:text-6xl' : 'text-3xl')}>
        PARTY<br />
        <span className="text-amber-300">PICROSS</span>
      </h1>
    </div>
  );
}

/** Full screen "3, 2, 1, ¡YA!" countdown; calls onDone when it finishes. */
export function Countdown({ onDone }: { onDone: () => void }) {
  const [n, setN] = useState(3);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  });

  useEffect(() => {
    if (n < 0) {
      onDoneRef.current();
      return;
    }
    sfx.countdown(n === 0);
    const t = setTimeout(() => setN((v) => v - 1), n === 0 ? 700 : 800);
    return () => clearTimeout(t);
  }, [n]);

  if (n < 0) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-violet-950/40 backdrop-blur-sm">
      <span key={n} className="title-outline text-[10rem] leading-none animate-count-pop">
        {n === 0 ? '¡YA!' : n}
      </span>
    </div>
  );
}

/** Small colored pixel preview of a grid. */
export function PixelArt({ grid, pixel = 8, empty = '#ffffff', className }: {
  grid: (string | null)[][];
  pixel?: number;
  empty?: string;
  className?: string;
}) {
  const width = grid[0]?.length ?? 0;
  return (
    <div
      className={clsx('grid', className)}
      style={{ gridTemplateColumns: `repeat(${width}, ${pixel}px)`, gridAutoRows: `${pixel}px` }}
    >
      {grid.flat().map((color, i) => (
        <span key={i} style={{ backgroundColor: color ?? empty }} />
      ))}
    </div>
  );
}

export function Loading({ text = 'Cargando...' }: { text?: string }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 text-white">
      <div className="grid grid-cols-3 gap-1.5">
        {Array.from({ length: 9 }).map((_, i) => (
          <span
            key={i}
            className="w-4 h-4 rounded bg-white/90 animate-pulse"
            style={{ animationDelay: `${(i % 3 + Math.floor(i / 3)) * 120}ms` }}
          />
        ))}
      </div>
      <p className="font-display text-xl font-semibold">{text}</p>
    </div>
  );
}

const AVATAR_COLORS = ['#e53935', '#fb8c00', '#43c04a', '#1e5fd6', '#9c27b0', '#ff80b5', '#4fc3f7', '#8d5524'];

function avatarColor(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function Avatar({ id, name, size = 40 }: { id: string, name: string, size?: number }) {
  return (
    <span
      className="rounded-xl flex items-center justify-center font-display font-bold text-white shrink-0"
      style={{ width: `${size / 16}rem`, height: `${size / 16}rem`, fontSize: `${(size * 0.45) / 16}rem`, backgroundColor: avatarColor(id), boxShadow: 'inset 0 -3px 0 rgba(0,0,0,0.2)' }}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
