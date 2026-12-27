import React, { useEffect, useRef, useState } from 'react';
import {
  Gamepad2,
  Heart,
  Home,
  Info,
  MessageSquare,
  Moon,
  Music,
  Search,
  ShoppingBag,
  Sparkles,
  Sprout,
  Stethoscope,
  Store,
  Sun,
  Tag,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { WindowId } from '../types';

interface RetroTaskbarProps {
  isNight: boolean;
  onToggleTheme: () => void;
  musicOn: boolean;
  onToggleMusic: () => void;
  muted: boolean;
  onToggleMute: () => void;
  cartCount: number;
  wishlistCount: number;
  dueReminders: number;
  onNavigate: (sectionId: string) => void;
  onOpenProducts: () => void;
  onOpenSale: () => void;
  onOpenCart: () => void;
  onOpenWindow: (id: WindowId) => void;
  onFocusSearch: () => void;
  onPlayClick: () => void;
}

export const RetroTaskbar: React.FC<RetroTaskbarProps> = ({
  isNight,
  onToggleTheme,
  musicOn,
  onToggleMusic,
  muted,
  onToggleMute,
  cartCount,
  wishlistCount,
  dueReminders,
  onNavigate,
  onOpenProducts,
  onOpenSale,
  onOpenCart,
  onOpenWindow,
  onFocusSearch,
  onPlayClick,
}) => {
  const [startOpen, setStartOpen] = useState(false);
  const [timeStr, setTimeStr] = useState('');
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setTimeStr(
        now.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        }),
      );
    };
    updateClock();
    const t = window.setInterval(updateClock, 15000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setStartOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStartOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const wrap = (fn: () => void) => () => {
    onPlayClick();
    setStartOpen(false);
    fn();
  };

  const dockItems = [
    {
      key: 'products',
      label: 'Products',
      icon: Store,
      badge: 0,
      variant: 'default' as const,
      act: onOpenProducts,
    },
    {
      key: 'sale',
      label: 'Sale',
      icon: Tag,
      badge: 0,
      variant: 'sale' as const,
      act: onOpenSale,
    },
    {
      key: 'wishlist',
      label: 'Wishlist',
      icon: Heart,
      badge: wishlistCount,
      variant: 'default' as const,
      act: () => onOpenWindow('wishlist'),
    },
    {
      key: 'cart',
      label: 'Cart',
      icon: ShoppingBag,
      badge: cartCount,
      variant: 'cart' as const,
      act: onOpenCart,
    },
    {
      key: 'about',
      label: 'About',
      icon: Info,
      badge: 0,
      variant: 'default' as const,
      act: () => onNavigate('about'),
    },
  ];

  return (
    <div ref={menuRef} className="fixed bottom-0 left-0 right-0 z-[95]">
      {/* START pop-up menu */}
      {startOpen && (
        <div
          className="absolute bottom-[68px] left-2 sm:left-4 w-[264px] rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-surface-solid)]/95 backdrop-blur-xl text-[var(--pb-ink)] shadow-2xl overflow-hidden"
          role="menu"
          aria-label="Planet Bloom Menu"
        >
          <div className="px-4 py-3 bg-gradient-to-r from-[#112D21] via-[#245741] to-[#6B4EC0] text-cream flex items-center justify-between">
            <span className="pb-font-pixel text-[10px] tracking-wide">PLANET BLOOM</span>
            <span className="text-sm" aria-hidden="true">
              🌱
            </span>
          </div>

          <div className="p-2 space-y-0.5 text-xs font-semibold max-h-[65vh] overflow-y-auto">
            {[
              { label: '3D Plant Care Simulator', icon: Home, act: () => onNavigate('hero') },
              { label: 'Featured Slides', icon: Sparkles, act: () => onNavigate('slides') },
              { label: 'All Products', icon: Store, act: onOpenProducts },
              { label: 'Seasonal Sale', icon: Tag, act: onOpenSale },
              { label: 'Search Plants', icon: Search, act: onFocusSearch },
              {
                label: 'Care Hub & Garden',
                icon: Sprout,
                badge: dueReminders,
                act: () => onNavigate('care'),
              },
              { label: 'Plant Doctor Lab', icon: Stethoscope, act: () => onNavigate('doctor') },
              { label: 'About Sohan Jana', icon: Info, act: () => onNavigate('about') },
              { label: 'Feedback & FAQ', icon: MessageSquare, act: () => onNavigate('feedback') },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={wrap(item.act)}
                  className="w-full px-3 py-2 rounded-xl flex items-center justify-between gap-2.5 hover:bg-lime-neon hover:text-forest-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-neon transition-colors cursor-pointer text-left"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-sunset text-forest-950 text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}

            <div className="my-1.5 border-t border-[var(--pb-border)]" />

            <button
              type="button"
              onClick={wrap(() => onOpenWindow('minigame'))}
              className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 hover:bg-sunset hover:text-forest-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sunset transition-colors cursor-pointer text-left"
            >
              <Gamepad2 className="w-4 h-4 shrink-0" />
              <span>Dewdrop Mini-Game</span>
            </button>
            <button
              type="button"
              onClick={wrap(() => onOpenWindow('orders'))}
              className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 hover:bg-lavender hover:text-forest-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender transition-colors cursor-pointer text-left"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>My Orders</span>
            </button>
            <button
              type="button"
              onClick={wrap(() => onOpenWindow('stickers'))}
              className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 hover:bg-lime-neon hover:text-forest-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-neon transition-colors cursor-pointer text-left"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>90s Sticker Pack</span>
            </button>
          </div>
        </div>
      )}

      {/* Subtle holographic top accent line */}
      <div className="h-[2px] w-full pb-holo-border opacity-90" aria-hidden="true" />

      {/* Fixed Bottom Taskbar */}
      <nav
        aria-label="Planet Bloom Taskbar"
        className="h-[58px] px-2.5 sm:px-4 flex items-center justify-between gap-2 sm:gap-4 bg-[var(--pb-surface-solid)]/92 backdrop-blur-xl text-[var(--pb-ink)] shadow-[0_-10px_30px_-10px_rgba(10,25,19,0.22)]"
      >
        {/* Left: START Menu Button */}
        <button
          type="button"
          onClick={() => {
            onPlayClick();
            setStartOpen((s) => !s);
          }}
          aria-expanded={startOpen}
          aria-haspopup="menu"
          className="h-10 px-3 sm:px-3.5 rounded-xl bg-forest-900 dark:bg-lime-neon text-cream dark:text-forest-950 font-bold text-xs flex items-center gap-1.5 shrink-0 hover:opacity-95 active:scale-95 transition-all cursor-pointer whitespace-nowrap shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-neon"
        >
          <span className="pb-font-pixel text-[9px] sm:text-[10px]">START</span>
          <span aria-hidden="true" className="text-sm leading-none">
            🌱
          </span>
        </button>

        {/* Center: Clean 5-item primary dock (Products, Sale, Wishlist, Cart, About) */}
        <div className="flex-1 flex items-center sm:justify-center gap-1.5 sm:gap-2 overflow-x-auto pb-no-scrollbar py-1">
          {dockItems.map((item) => {
            const Icon = item.icon;
            const styleClass =
              item.variant === 'cart'
                ? 'bg-lime-neon text-forest-950 border border-forest-900/15 shadow-sm hover:brightness-95'
                : item.variant === 'sale'
                  ? 'bg-sunset/20 dark:bg-sunset/25 text-[#9c1d4b] dark:text-[#ffd6e4] border border-sunset/45 hover:bg-sunset/35'
                  : 'bg-[var(--pb-bg)]/80 text-[var(--pb-ink)] border border-[var(--pb-border)] hover:border-forest-700/40 dark:hover:border-lime-neon/50 hover:bg-[var(--pb-surface-muted)]/70';

            const badgeClass =
              item.variant === 'cart'
                ? 'bg-forest-900 text-lime-neon'
                : 'bg-sunset text-forest-950';

            return (
              <button
                key={item.key}
                type="button"
                onClick={wrap(item.act)}
                aria-label={
                  item.badge > 0 ? `${item.label} (${item.badge})` : item.label
                }
                className={`h-10 px-3 sm:px-4 rounded-xl flex items-center gap-1.5 text-xs font-bold shrink-0 whitespace-nowrap transition-all hover:-translate-y-0.5 active:translate-y-0 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-neon ${styleClass}`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
                {item.badge > 0 && (
                  <span
                    className={`ml-0.5 min-w-[19px] h-[19px] px-1 rounded-full text-[10px] font-extrabold flex items-center justify-center tabular-nums ${badgeClass}`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right: Minimal System Tray */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              onPlayClick();
              onToggleMusic();
            }}
            aria-label={musicOn ? 'Turn off lo-fi music' : 'Turn on lo-fi music'}
            title={musicOn ? 'Lo-fi ON' : 'Lo-fi OFF'}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-neon ${
              musicOn
                ? 'bg-lavender text-forest-950 border-lavender-deep/40'
                : 'bg-[var(--pb-bg)]/80 text-[var(--pb-ink)] border-[var(--pb-border)] hover:bg-[var(--pb-surface-muted)]/70'
            }`}
          >
            <Music className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute click sounds' : 'Mute click sounds'}
            title={muted ? 'SFX muted' : 'SFX on'}
            className="hidden sm:flex w-9 h-9 rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)]/80 text-[var(--pb-ink)] items-center justify-center cursor-pointer hover:bg-[var(--pb-surface-muted)]/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-neon"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              onPlayClick();
              onToggleTheme();
            }}
            aria-label={isNight ? 'Switch to day mode' : 'Switch to night mode'}
            title={isNight ? 'Day mode' : 'Night mode'}
            className="w-9 h-9 rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)]/80 text-[var(--pb-ink)] flex items-center justify-center cursor-pointer hover:bg-[var(--pb-surface-muted)]/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-neon"
          >
            {isNight ? (
              <Sun className="w-4 h-4 text-lime-neon" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>

          <span className="hidden lg:inline-block pb-font-pixel text-[9px] tabular-nums px-2.5 py-1.5 rounded-lg bg-[var(--pb-surface-muted)]/70 text-[var(--pb-ink-muted)] border border-[var(--pb-border)] whitespace-nowrap">
            {timeStr || '12:00 PM'}
          </span>
        </div>
      </nav>
    </div>
  );
};
