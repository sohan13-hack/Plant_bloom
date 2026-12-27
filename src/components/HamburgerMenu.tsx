import React from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { Drawer } from '@astryxdesign/core/Drawer';
import { Switch } from '@astryxdesign/core/Switch';
import {
  ExternalLink,
  Gamepad2,
  Heart,
  Home,
  Info,
  LogIn,
  Mail,
  MapPin,
  MessageSquare,
  Moon,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sprout,
  Stethoscope,
  Store,
  Sun,
  Tag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { DemoUser, WindowId } from '../types';

interface HamburgerMenuProps {
  open: boolean;
  onClose: () => void;
  isNight: boolean;
  onToggleTheme: () => void;
  cartCount: number;
  wishlistCount: number;
  dueReminders: number;
  unreadNotifications: number;
  user: DemoUser | null;
  isSignedIn: boolean;
  isAdmin: boolean;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  onOpenAdmin: () => void;
  onOpenCart: () => void;
  onOpenProducts: () => void;
  onOpenSale: () => void;
  onNavigate: (sectionId: string) => void;
  onFocusSearch: () => void;
  onOpenWindow: (id: WindowId) => void;
  onOpenGmail: () => void;
}

export const HamburgerMenu: React.FC<HamburgerMenuProps> = ({
  open,
  onClose,
  isNight,
  onToggleTheme,
  cartCount,
  wishlistCount,
  dueReminders,
  unreadNotifications,
  user,
  isSignedIn,
  isAdmin,
  onOpenAuth,
  onOpenProfile,
  onOpenAdmin,
  onOpenCart,
  onOpenProducts,
  onOpenSale,
  onNavigate,
  onFocusSearch,
  onOpenWindow,
  onOpenGmail,
}) => {
  const act = (fn: () => void) => () => {
    onClose();
    fn();
  };

  const sections = [
    { label: '3D Plant Simulator', icon: Home, onClick: () => onNavigate('hero') },
    { label: 'Featured Slides', icon: Sparkles, onClick: () => onNavigate('slides') },
    { label: 'Shop All Plants', icon: Store, onClick: onOpenProducts },
    { label: 'Seasonal Sale', icon: Tag, accent: true, onClick: onOpenSale },
    {
      label: 'Care Hub & My Garden',
      icon: Sprout,
      badge: dueReminders,
      onClick: () => onNavigate('care'),
    },
    { label: 'Plant Doctor Lab', icon: Stethoscope, onClick: () => onNavigate('doctor') },
    { label: 'About & Founder', icon: Info, onClick: () => onNavigate('about') },
    { label: 'Feedback & FAQ', icon: MessageSquare, onClick: () => onNavigate('feedback') },
  ];

  const tools = [
    { label: 'Search Plants', icon: Search, onClick: onFocusSearch },
    {
      label: 'Wishlist',
      icon: Heart,
      badge: wishlistCount,
      onClick: () => onOpenWindow('wishlist'),
    },
    {
      label: 'Shopping Cart',
      icon: ShoppingBag,
      badge: cartCount,
      onClick: onOpenCart,
    },
    { label: 'Gmail & Care Journal', icon: Mail, onClick: onOpenGmail },
    { label: 'My Orders', icon: ShoppingBag, onClick: () => onOpenWindow('orders') },
    { label: 'Dewdrop Mini-Game', icon: Gamepad2, onClick: () => onOpenWindow('minigame') },
    { label: '90s Sticker Pack', icon: Sparkles, onClick: () => onOpenWindow('stickers') },
  ];

  return (
    <Drawer
      isOpen={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      side="start"
      width={320}
      padding={0}
      label="Planet Bloom navigation menu"
    >
      <div className="flex flex-col min-h-full bg-[var(--pb-surface-solid)] text-[var(--pb-ink)]">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-[var(--pb-border)] bg-gradient-to-r from-[#1a1c14] via-[#2b3214] to-[#3e481d] text-cream flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <p className="pb-font-display text-lg font-extrabold leading-tight truncate text-white">
              Planet Bloom
            </p>
            <p className="pb-font-pixel text-[9px] text-lime-neon tracking-wider">
              NAVIGATION MENU
            </p>
          </div>
          <Button
            variant="ghost"
            size="md"
            isIconOnly
            icon={<X className="w-5 h-5 text-white" />}
            label="Close navigation menu"
            onClick={onClose}
          />
        </div>

        {/* Body */}
        <div className="flex-1 p-4 space-y-5">
          {/* Account quick card */}
          <Card variant="muted" padding={3} className="space-y-2.5">
            {isSignedIn ? (
              <>
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[var(--color-background-green)] border border-[var(--color-border-green)] flex items-center justify-center text-[var(--color-text-green)] shrink-0">
                    <UserIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold truncate">{user?.name || 'Plant Lover'}</p>
                    <p className="text-[11px] text-[var(--pb-ink-muted)] truncate">
                      {user?.email || 'Signed in'}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    width="100%"
                    label="My Profile"
                    endContent={
                      unreadNotifications > 0 ? (
                        <Badge variant="warning" label={String(unreadNotifications)} />
                      ) : undefined
                    }
                    onClick={act(onOpenProfile)}
                  />
                  {isAdmin && (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<ShieldCheck className="w-3.5 h-3.5" />}
                      label="Admin"
                      onClick={act(onOpenAdmin)}
                    />
                  )}
                </div>
              </>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-[var(--pb-ink-muted)] leading-relaxed">
                  Sign in to sync your cart, wishlist, addresses, orders, and My Garden across devices.
                </p>
                <Button
                  variant="primary"
                  size="md"
                  width="100%"
                  icon={<LogIn className="w-4 h-4" />}
                  label="Sign In / Create Account"
                  onClick={act(onOpenAuth)}
                />
              </div>
            )}
          </Card>

          {/* Explore sections */}
          <div className="space-y-1.5">
            <p className="pb-font-pixel text-[9px] text-[var(--pb-ink-muted)] tracking-widest px-2">
              EXPLORE
            </p>
            <nav aria-label="Primary sections" className="space-y-1">
              {sections.map((item) => {
                const Icon = item.icon;
                return (
                  <Button
                    key={item.label}
                    variant="ghost"
                    size="md"
                    width="100%"
                    icon={<Icon className="w-4 h-4 shrink-0" />}
                    label={item.label}
                    endContent={
                      item.badge && item.badge > 0 ? (
                        <Badge variant="warning" label={String(item.badge)} />
                      ) : item.accent ? (
                        <Badge variant="pink" label="Offer" />
                      ) : undefined
                    }
                    className="justify-between"
                    onClick={act(item.onClick)}
                  />
                );
              })}
            </nav>
          </div>

          <Divider />

          {/* Quick tools */}
          <div className="space-y-1.5">
            <p className="pb-font-pixel text-[9px] text-[var(--pb-ink-muted)] tracking-widest px-2">
              SHOP &amp; EXTRAS
            </p>
            <div className="space-y-1">
              {tools.map((item) => {
                const Icon = item.icon;
                return (
                  <Button
                    key={item.label}
                    variant="ghost"
                    size="md"
                    width="100%"
                    icon={<Icon className="w-4 h-4 shrink-0" />}
                    label={item.label}
                    endContent={
                      item.badge && item.badge > 0 ? (
                        <Badge variant="green" label={String(item.badge)} />
                      ) : undefined
                    }
                    className="justify-between"
                    onClick={act(item.onClick)}
                  />
                );
              })}
            </div>
          </div>

          <Divider />

          {/* Preferences */}
          <div className="space-y-2 px-1">
            <p className="pb-font-pixel text-[9px] text-[var(--pb-ink-muted)] tracking-widest">
              APPEARANCE
            </p>
            <Switch
              label={isNight ? 'Night Mode' : 'Day Mode'}
              description="Matches system preference until toggled"
              labelIcon={isNight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              labelSpacing="spread"
              width="100%"
              value={isNight}
              onChange={() => onToggleTheme()}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-[var(--pb-border)] bg-[var(--pb-bg)] text-[11px] text-[var(--pb-ink-muted)] space-y-1 shrink-0 pb-[calc(12px+env(safe-area-inset-bottom,0px))]">
          <p className="flex items-center gap-1.5 font-medium text-[var(--pb-ink)]">
            <MapPin className="w-3.5 h-3.5 text-sunset shrink-0" />
            <span className="truncate">QQQP+78F Raghurampur, West Bengal</span>
          </p>
          <a
            href="https://plant-bloom.sohanjana2013.workers.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 underline hover:opacity-80 font-semibold"
          >
            plant-bloom.sohanjana2013.workers.dev
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </Drawer>
  );
};
