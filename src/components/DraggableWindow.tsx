import React, { useEffect, useRef, useState } from 'react';
import { Minus, X, Heart, Trash2, ShoppingBag, Play, RotateCcw } from 'lucide-react';
import { PLANTS } from '../data/plants';
import { Order, Plant, WindowId, WindowState } from '../types';
import { formatINR, readStorage, writeStorage } from '../utils/storage';
import { PlantMedia } from './BotanicalArt';

interface DraggableWindowProps {
  win: WindowState;
  isTopMost?: boolean;
  onFocus: (id: WindowId) => void;
  onClose: (id: WindowId) => void;
  onMinimize: (id: WindowId) => void;
  onMove: (id: WindowId, x: number, y: number) => void;
  children: React.ReactNode;
}

export const DraggableWindow: React.FC<DraggableWindowProps> = ({
  win,
  isTopMost = true,
  onFocus,
  onClose,
  onMinimize,
  onMove,
  children,
}) => {
  const dragOffset = useRef<{ dx: number; dy: number } | null>(null);
  const [vw, setVw] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1024));
  const [vh, setVh] = useState(() => (typeof window !== 'undefined' ? window.innerHeight : 768));

  useEffect(() => {
    const onResize = () => {
      setVw(window.innerWidth);
      setVh(window.innerHeight);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!win.isOpen || win.minimized || !isTopMost) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose(win.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [win.isOpen, win.minimized, win.id, isTopMost, onClose]);

  if (!win.isOpen || win.minimized) return null;

  const onHeaderDown = (e: React.PointerEvent<HTMLDivElement>) => {
    onFocus(win.id);
    dragOffset.current = { dx: e.clientX - win.x, dy: e.clientY - win.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onHeaderMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOffset.current) return;
    const nx = Math.max(8, Math.min(vw - 260, e.clientX - dragOffset.current.dx));
    const ny = Math.max(16, Math.min(vh - 200, e.clientY - dragOffset.current.dy));
    onMove(win.id, nx, ny);
  };

  const onHeaderUp = () => {
    dragOffset.current = null;
  };

  const safeLeft = Math.max(8, Math.min(win.x, Math.max(8, vw - 310)));
  const safeTop = Math.max(16, Math.min(win.y, Math.max(20, vh - 260)));

  return (
    <div
      style={{
        left: safeLeft,
        top: safeTop,
        zIndex: win.z,
      }}
      onMouseDown={() => onFocus(win.id)}
      role="dialog"
      aria-modal="false"
      aria-label={win.title}
      className="fixed w-[min(360px,calc(100vw-16px))] rounded-xl pb-bevel bg-[var(--pb-surface-solid)] text-[var(--pb-ink)] shadow-2xl overflow-hidden"
    >
      {/* Retro titlebar */}
      <div
        onPointerDown={onHeaderDown}
        onPointerMove={onHeaderMove}
        onPointerUp={onHeaderUp}
        className="flex items-center justify-between gap-2 px-3 py-2 cursor-move select-none bg-gradient-to-r from-[#112D21] via-[#245741] to-[#5B459E] text-cream"
      >
        <span className="pb-font-pixel text-[10px] tracking-wider truncate">{win.title}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMinimize(win.id);
            }}
            aria-label={`Minimize ${win.title}`}
            className="w-8 h-8 rounded bg-cream/90 text-forest-950 flex items-center justify-center hover:bg-lime-neon cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose(win.id);
            }}
            aria-label={`Close ${win.title}`}
            className="w-8 h-8 rounded bg-sunset text-forest-950 flex items-center justify-center hover:brightness-95 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div className="p-4 max-h-[60vh] overflow-y-auto">{children}</div>
    </div>
  );
};

/* Hidden Retro Mini-Game: Catch the Falling Dewdrops */
export const DewdropMiniGame: React.FC = () => {
  const [playing, setPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [highScore, setHighScore] = useState(() => readStorage<number>('pb_minigame_hi', 0));
  const [potX, setPotX] = useState(50);
  const [drops, setDrops] = useState<{ id: number; x: number; y: number; kind: 'drop' | 'sun' | 'bug' }[]>([]);

  const stateRef = useRef({ potX: 50, score: 0, lives: 3 });
  stateRef.current = { potX, score, lives };

  useEffect(() => {
    if (!playing) return;
    let idSeq = 0;
    const spawn = window.setInterval(() => {
      const r = Math.random();
      const kind: 'drop' | 'sun' | 'bug' = r < 0.56 ? 'drop' : r < 0.8 ? 'sun' : 'bug';
      setDrops((prev) => [...prev.slice(-12), { id: ++idSeq, x: 8 + Math.random() * 84, y: 0, kind }]);
    }, 680);

    const step = window.setInterval(() => {
      setDrops((prev) => {
        const next: typeof prev = [];
        for (const d of prev) {
          const ny = d.y + 4.8;
          if (ny >= 82 && ny <= 94 && Math.abs(d.x - stateRef.current.potX) < 12) {
            if (d.kind === 'bug') {
              const nl = stateRef.current.lives - 1;
              setLives(nl);
              if (nl <= 0) setPlaying(false);
            } else {
              const add = d.kind === 'sun' ? 3 : 1;
              const ns = stateRef.current.score + add;
              setScore(ns);
              if (ns > highScore) {
                setHighScore(ns);
                writeStorage('pb_minigame_hi', ns);
              }
            }
            continue;
          }
          if (ny < 102) next.push({ ...d, y: ny });
        }
        return next;
      });
    }, 55);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setPotX((x) => Math.max(8, x - 9));
      if (e.key === 'ArrowRight') setPotX((x) => Math.min(92, x + 9));
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.clearInterval(spawn);
      window.clearInterval(step);
      window.removeEventListener('keydown', onKey);
    };
  }, [playing, highScore]);

  const start = () => {
    setScore(0);
    setLives(3);
    setDrops([]);
    setPotX(50);
    setPlaying(true);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-bold tabular-nums">
        <span>Score: {score}</span>
        <span>Best: {highScore}</span>
        <span>{'❤️'.repeat(Math.max(0, lives))}</span>
      </div>

      <div
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setPotX(Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100)));
        }}
        className="relative h-56 w-full rounded-xl overflow-hidden border border-[var(--pb-border)] bg-gradient-to-b from-[#133325] to-[#0A1913] select-none touch-none"
      >
        {drops.map((d) => (
          <span
            key={d.id}
            style={{ left: `${d.x}%`, top: `${d.y}%` }}
            className="absolute -translate-x-1/2 text-lg leading-none"
          >
            {d.kind === 'drop' ? '💧' : d.kind === 'sun' ? '☀️' : '🐛'}
          </span>
        ))}

        {/* Player Pot */}
        <div
          style={{ left: `${potX}%` }}
          className="absolute bottom-2 -translate-x-1/2 flex flex-col items-center pointer-events-none"
        >
          <span className="text-2xl leading-none">🪴</span>
        </div>

        {!playing && (
          <div className="absolute inset-0 bg-[#0A1913]/80 flex flex-col items-center justify-center gap-3 p-4 text-center text-cream">
            <p className="pb-font-pixel text-[11px] text-lime-neon">
              {lives <= 0 ? 'GAME OVER!' : 'DEWDROP CATCHER'}
            </p>
            <p className="text-xs text-cream/80">
              Catch 💧 (+1) and ☀️ (+3), dodge 🐛! Slide mouse/finger or use ← → arrows.
            </p>
            <button
              type="button"
              onClick={start}
              className="px-4 py-2 rounded-lg bg-lime-neon text-forest-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              {lives <= 0 ? <RotateCcw className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {lives <= 0 ? 'Play Again' : 'Start Game'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const WishlistWindowBody: React.FC<{
  wishlistIds: string[];
  isNight: boolean;
  onRemove: (id: string) => void;
  onAddToCart: (plant: Plant, e: React.MouseEvent<HTMLElement>) => void;
}> = ({ wishlistIds, isNight, onRemove, onAddToCart }) => {
  const list = wishlistIds
    .map((id) => PLANTS.find((p) => p.id === id))
    .filter((p): p is Plant => Boolean(p));

  if (list.length === 0) {
    return (
      <div className="text-center py-6 space-y-2 text-xs text-[var(--pb-ink-muted)]">
        <Heart className="w-7 h-7 mx-auto text-sunset" />
        <p className="font-bold text-[var(--pb-ink)]">No saved favourites yet</p>
        <p>Tap the heart on any plant card to watch it bloom into your wishlist!</p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {list.map((p) => (
        <div key={p.id} className="flex items-center gap-2.5 p-2 rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)]">
          <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0">
            <PlantMedia plant={p} isNight={isNight} preferPhoto={Boolean(p.imageUrl)} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold truncate">{p.name}</p>
            <p className="text-[11px] text-[var(--pb-ink-muted)] tabular-nums">{formatINR(p.price)}</p>
          </div>
          <button
            type="button"
            onClick={(e) => onAddToCart(p, e)}
            className="p-2 rounded-lg bg-lime-neon text-forest-950 cursor-pointer"
            aria-label={`Add ${p.name} to cart`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onRemove(p.id)}
            className="p-1.5 text-[var(--pb-ink-muted)] hover:text-sunset-deep cursor-pointer"
            aria-label="Remove from wishlist"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

export const OrdersWindowBody: React.FC<{ orders: Order[] }> = ({ orders }) => {
  if (orders.length === 0) {
    return (
      <p className="text-xs text-[var(--pb-ink-muted)] text-center py-6">
        No orders yet — place a demo order in your Cart Drawer to watch a seed sprout!
      </p>
    );
  }
  const stageLabels = ['Seed Planted', 'Sprouting', 'Moss Packed', 'On The Way', 'Bloomed!'];
  return (
    <div className="space-y-2.5">
      {orders.map((o) => (
        <div key={o.id} className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 text-xs space-y-1">
          <div className="flex justify-between font-bold tabular-nums">
            <span>{o.id}</span>
            <span>{formatINR(o.total)}</span>
          </div>
          <p className="text-[var(--pb-ink-muted)]">
            {o.itemsCount ?? o.items.length} item(s) · {stageLabels[o.stage]} · {o.address.city}
          </p>
          {o.itemsSummary && (
            <p className="text-[11px] text-[var(--pb-ink-muted)] truncate">{o.itemsSummary}</p>
          )}
        </div>
      ))}
    </div>
  );
};

export const StickersWindowBody: React.FC = () => (
  <div className="space-y-3 text-xs">
    <p className="text-[var(--pb-ink-muted)]">
      Planet Bloom retro desktop pack — peel your fave vibe!
    </p>
    <div className="grid grid-cols-3 gap-2 text-center">
      {[
        { e: '🌱', t: 'Plant Kid' },
        { e: '🪩', t: '90s Sun' },
        { e: '🪴', t: 'No Kill' },
        { e: '🌸', t: 'Bloom On' },
        { e: '💧', t: 'Hydrate' },
        { e: '🦋', t: 'Glow Up' },
      ].map((s) => (
        <div key={s.t} className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 hover:-rotate-3 transition-transform">
          <span className="text-2xl block mb-1">{s.e}</span>
          <span className="pb-font-pixel text-[8px]">{s.t}</span>
        </div>
      ))}
    </div>
    <p className="text-[11px] text-[var(--pb-ink-muted)] pt-2 border-t border-[var(--pb-border)]">
      Tip: Tap any taskbar icon twice to pop out desktop widgets, or drag this window by its purple bar!
    </p>
  </div>
);
