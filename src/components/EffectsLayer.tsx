import React, { useEffect, useState } from 'react';

export interface FlyItem {
  id: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  color: string;
}

export interface ConfettiLeaf {
  id: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  color: string;
  rot: number;
}

interface EffectsLayerProps {
  isNight: boolean;
  showLoader: boolean;
  onFinishLoader: () => void;
  flyItems: FlyItem[];
  confetti: ConfettiLeaf[];
}

const LEAF_PARTICLES = Array.from({ length: 12 }, (_, i) => ({
  id: i,
  left: `${(i * 8.4 + 4) % 96}%`,
  delay: `${(i * 1.45) % 14}s`,
  duration: `${13 + (i % 5) * 3.2}s`,
  size: 10 + (i % 4) * 4,
  color: i % 3 === 0 ? '#7CB342' : i % 3 === 1 ? '#C6FF3D' : '#FF7FA8',
}));

const FIREFLIES = Array.from({ length: 20 }, (_, i) => ({
  id: i,
  left: `${(i * 5.2 + 3) % 95}%`,
  top: `${(i * 11.7 + 6) % 86}%`,
  delay: `${(i * 0.7) % 6}s`,
  duration: `${4 + (i % 4) * 1.4}s`,
  size: 4 + (i % 3) * 2,
  color: i % 3 === 0 ? '#C6FF3D' : i % 3 === 1 ? '#FFE47A' : '#C8B6FF',
}));

export const EffectsLayer: React.FC<EffectsLayerProps> = ({
  isNight,
  showLoader,
  onFinishLoader,
  flyItems,
  confetti,
}) => {
  const [trail, setTrail] = useState<{ id: number; x: number; y: number; color: string }[]>([]);

  useEffect(() => {
    if (!showLoader) return;
    const timer = window.setTimeout(onFinishLoader, 1150);
    return () => window.clearTimeout(timer);
  }, [showLoader, onFinishLoader]);

  // Subtle leaf cursor trail (desktop pointer only, respects reduced motion)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    let lastTime = 0;
    let idCounter = 0;
    const colors = ['#C6FF3D', '#79D964', '#C8B6FF', '#FF7FA8'];

    const onMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastTime < 75) return;
      lastTime = now;
      const id = ++idCounter;
      setTrail((prev) => [
        ...prev.slice(-7),
        { id, x: e.clientX, y: e.clientY, color: colors[id % colors.length] },
      ]);
      window.setTimeout(() => {
        setTrail((prev) => prev.filter((p) => p.id !== id));
      }, 520);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  const [ambientEnabled, setAmbientEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const evaluate = () => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setAmbientEnabled(!reduced && window.innerWidth >= 640);
    };
    evaluate();
    window.addEventListener('resize', evaluate);
    return () => window.removeEventListener('resize', evaluate);
  }, []);

  return (
    <>
      {/* Grain texture overlay */}
      <div className="pb-grain hidden sm:block" aria-hidden="true" />

      {/* Day floating leaves OR Night glowing fireflies (desktop/tablet only for mobile smoothness) */}
      {ambientEnabled && (
        <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden" aria-hidden="true">
          {!isNight
            ? LEAF_PARTICLES.map((leaf) => (
                <svg
                  key={leaf.id}
                  width={leaf.size}
                  height={leaf.size}
                  viewBox="0 0 24 24"
                  className="absolute opacity-0"
                  style={{
                    left: leaf.left,
                    top: '-24px',
                    animation: `pb-float-leaf ${leaf.duration} linear ${leaf.delay} infinite`,
                  }}
                >
                  <path
                    d="M12 2 C18 6 20 14 12 22 C4 14 6 6 12 2 Z"
                    fill={leaf.color}
                    fillOpacity="0.48"
                  />
                </svg>
              ))
            : FIREFLIES.map((ff) => (
                <span
                  key={ff.id}
                  className="absolute rounded-full"
                  style={{
                    left: ff.left,
                    top: ff.top,
                    width: ff.size,
                    height: ff.size,
                    backgroundColor: ff.color,
                    boxShadow: `0 0 12px 3px ${ff.color}`,
                    animation: `pb-firefly ${ff.duration} ease-in-out ${ff.delay} infinite`,
                  }}
                />
              ))}
        </div>
      )}

      {/* Desktop leaf cursor trail */}
      <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
        {trail.map((dot) => (
          <svg
            key={dot.id}
            width="12"
            height="12"
            viewBox="0 0 24 24"
            className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-500 ease-out"
            style={{
              left: dot.x,
              top: dot.y,
              opacity: 0.72,
              transform: `translate(-50%, -50%) rotate(${(dot.id * 37) % 360}deg) scale(0.9)`,
            }}
          >
            <path d="M12 2 C18 6 20 14 12 22 C4 14 6 6 12 2 Z" fill={dot.color} />
          </svg>
        ))}
      </div>

      {/* Flying plants into Cart Pot */}
      {flyItems.map((item) => (
        <div
          key={item.id}
          className="pointer-events-none fixed z-[80] w-7 h-7 rounded-full flex items-center justify-center shadow-lg"
          style={{
            left: item.startX,
            top: item.startY,
            backgroundColor: item.color,
            transition: 'transform 0.65s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.65s ease',
            transform: `translate(${item.targetX - item.startX}px, ${item.targetY - item.startY}px) scale(0.42)`,
            opacity: 0.9,
          }}
          aria-hidden="true"
        >
          <svg width="16" height="16" viewBox="0 0 24 24">
            <path d="M12 2 C18 7 19 14 12 22 C5 14 6 7 12 2 Z" fill="#112D21" />
          </svg>
        </div>
      ))}

      {/* Confetti leaves burst */}
      <div className="pointer-events-none fixed inset-0 z-[90] overflow-hidden" aria-hidden="true">
        {confetti.map((c) => (
          <svg
            key={c.id}
            width="14"
            height="14"
            viewBox="0 0 24 24"
            className="absolute"
            style={
              {
                left: c.x,
                top: c.y,
                '--tx': `${c.tx}px`,
                '--ty': `${c.ty}px`,
                animation: 'pb-petal-burst 0.95s cubic-bezier(0.16, 1, 0.3, 1) forwards',
              } as React.CSSProperties
            }
          >
            <path
              d="M12 2 C18 6 20 14 12 22 C4 14 6 6 12 2 Z"
              fill={c.color}
              transform={`rotate(${c.rot} 12 12)`}
            />
          </svg>
        ))}
      </div>

      {/* Sprouting-seed loading screen */}
      {showLoader && (
        <div
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#112D21] text-[#F7F3EA] transition-opacity duration-500"
          role="status"
          aria-live="polite"
        >
          <div className="relative flex flex-col items-center gap-5">
            <svg width="110" height="110" viewBox="0 0 110 110" className="overflow-visible">
              {/* Soil hill */}
              <ellipse cx="55" cy="86" rx="34" ry="8" fill="#1E4B38" />
              {/* Seed */}
              <ellipse cx="55" cy="82" rx="10" ry="7" fill="#C97B55" />
              {/* Stem + Leaves sprouting */}
              <g
                style={{
                  transformOrigin: '55px 80px',
                  animation: 'pb-sprout-grow 0.85s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                }}
              >
                <path
                  d="M55 80 C55 62 55 48 55 34"
                  stroke="#C6FF3D"
                  strokeWidth="5"
                  strokeLinecap="round"
                  fill="none"
                />
                <path d="M54 54 C32 48 26 30 38 24 C50 22 54 38 54 54 Z" fill="#C6FF3D" />
                <path d="M56 48 C78 40 84 22 72 16 C60 14 56 32 56 48 Z" fill="#FF7FA8" />
                <circle cx="55" cy="24" r="5" fill="#C8B6FF" />
              </g>
            </svg>
            <div className="text-center space-y-1.5">
              <p className="pb-font-display text-3xl font-extrabold tracking-tight text-[#F7F3EA]">
                Planet Bloom
              </p>
              <p className="pb-font-pixel text-[11px] tracking-wider text-[#C6FF3D]">
                Sprouting your green universe...
              </p>
            </div>
            <button
              type="button"
              onClick={onFinishLoader}
              className="mt-2 px-4 py-1.5 text-xs font-medium text-[#F7F3EA]/80 hover:text-[#C6FF3D] underline underline-offset-4 cursor-pointer"
            >
              Skip intro
            </button>
          </div>
        </div>
      )}
    </>
  );
};
