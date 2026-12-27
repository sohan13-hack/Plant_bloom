import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PLANTS } from './data/plants';
import {
  CareReminder,
  CartItem,
  DemoUser,
  FeedbackEntry,
  GardenPlant,
  Order,
  Plant,
  PlantCategory,
  PotStyle,
  QueryTicket,
  RoomType,
  SavedItem,
  WindowId,
  WindowState,
} from './types';
import { audioEngine } from './utils/audio';
import { readStorage, writeStorage } from './utils/storage';
import { ConfettiLeaf, EffectsLayer, FlyItem } from './components/EffectsLayer';
import { PlantSimulatorHero } from './components/PlantSimulatorHero';
import { AboutSection } from './components/AboutSection';
import { ParallaxSlides } from './components/ParallaxSlides';
import { ShopFilters } from './components/MagicalSearchBar';
import { ShopSection } from './components/ShopSection';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { CareHub } from './components/CareHub';
import { PlantDoctor } from './components/PlantDoctor';
import { FeedbackSection } from './components/FeedbackSection';
import { RetroTaskbar } from './components/RetroTaskbar';
import { ChatHelper } from './components/ChatHelper';
import {
  DewdropMiniGame,
  DraggableWindow,
  OrdersWindowBody,
  StickersWindowBody,
  WishlistWindowBody,
} from './components/DraggableWindow';

const STARTER_GARDEN: GardenPlant[] = [
  {
    id: 'starter-monstera',
    plantId: 'monstera-deliciosa',
    nickname: 'Monty (Living Room)',
    room: 'Living Room',
    addedAt: new Date(Date.now() - 20 * 86400000).toISOString(),
    lastWateredAt: new Date(Date.now() - 6 * 86400000).toISOString(),
    waterEveryDays: 7,
    health: 'Thriving',
    notes: 'New leaf unfurling near east window.',
  },
  {
    id: 'starter-tulsi',
    plantId: 'tulsi-holy-basil',
    nickname: 'Chai Tulsi',
    room: 'Balcony',
    addedAt: new Date(Date.now() - 14 * 86400000).toISOString(),
    lastWateredAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    waterEveryDays: 2,
    health: 'Happy',
    notes: 'Pinch flower tops for bushier growth.',
  },
];

const STARTER_REMINDERS: CareReminder[] = [
  { id: 'rem-1', gardenPlantId: 'starter-tulsi', plantName: 'Chai Tulsi', dueLabel: 'Due today · Morning sip', done: false, type: 'Water' },
  { id: 'rem-2', gardenPlantId: 'starter-monstera', plantName: 'Monty (Monstera)', dueLabel: 'Tomorrow · Rotate 90°', done: false, type: 'Rotate' },
  { id: 'rem-3', gardenPlantId: 'starter-monstera', plantName: 'Monty (Monstera)', dueLabel: 'This weekend · Wipe leaves', done: true, type: 'Mist' },
];

const INITIAL_WINDOWS: Record<WindowId, WindowState> = {
  wishlist: { id: 'wishlist', title: 'WISHLIST.EXE', isOpen: false, minimized: false, x: 36, y: 92, z: 70 },
  orders: { id: 'orders', title: 'SEED_ORDERS.EXE', isOpen: false, minimized: false, x: 84, y: 120, z: 71 },
  minigame: { id: 'minigame', title: 'DEWDROP_CATCHER.EXE', isOpen: false, minimized: false, x: 130, y: 100, z: 72 },
  stickers: { id: 'stickers', title: 'STICKERS_99.EXE', isOpen: false, minimized: false, x: 180, y: 140, z: 73 },
};

export default function App() {
  const [showLoader, setShowLoader] = useState(true);
  const [isNight, setIsNight] = useState(() => readStorage<boolean>('pb_night', false));
  const [muted, setMuted] = useState(() => readStorage<boolean>('pb_muted', false));
  const [musicOn, setMusicOn] = useState(false); // Strictly OFF by default

  const [cart, setCart] = useState<CartItem[]>(() => readStorage<CartItem[]>('pb_cart', []));
  const [saved, setSaved] = useState<SavedItem[]>(() => readStorage<SavedItem[]>('pb_saved', []));
  const [wishlist, setWishlist] = useState<string[]>(() =>
    readStorage<string[]>('pb_wishlist', ['pink-princess-philo', 'sunset-orchid']),
  );
  const [orders, setOrders] = useState<Order[]>(() => readStorage<Order[]>('pb_orders', []));
  const [user, setUser] = useState<DemoUser | null>(() => readStorage<DemoUser | null>('pb_user', null));
  const [garden, setGarden] = useState<GardenPlant[]>(() =>
    readStorage<GardenPlant[]>('pb_garden', STARTER_GARDEN),
  );
  const [reminders, setReminders] = useState<CareReminder[]>(() =>
    readStorage<CareReminder[]>('pb_reminders', STARTER_REMINDERS),
  );
  const [feedbacks, setFeedbacks] = useState<FeedbackEntry[]>(() =>
    readStorage<FeedbackEntry[]>('pb_feedbacks', []),
  );
  const [tickets, setTickets] = useState<QueryTicket[]>(() =>
    readStorage<QueryTicket[]>('pb_tickets', []),
  );

  const [activeCategory, setActiveCategory] = useState<'All' | PlantCategory>('All');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<ShopFilters>({
    maxPrice: 2500,
    sunlight: 'All',
    watering: 'All',
    petSafeOnly: false,
    room: 'All',
  });

  const [inspectedPlant, setInspectedPlant] = useState<Plant | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [potBounce, setPotBounce] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [flyItems, setFlyItems] = useState<FlyItem[]>([]);
  const [confetti, setConfetti] = useState<ConfettiLeaf[]>([]);
  const [windows, setWindows] = useState<Record<WindowId, WindowState>>(INITIAL_WINDOWS);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const zCounterRef = useRef(75);
  const flySeqRef = useRef(0);

  // Sync theme class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isNight);
    writeStorage('pb_night', isNight);
  }, [isNight]);

  useEffect(() => {
    audioEngine.setMuted(muted);
    writeStorage('pb_muted', muted);
  }, [muted]);

  // Persist user collections
  useEffect(() => writeStorage('pb_cart', cart), [cart]);
  useEffect(() => writeStorage('pb_saved', saved), [saved]);
  useEffect(() => writeStorage('pb_wishlist', wishlist), [wishlist]);
  useEffect(() => writeStorage('pb_orders', orders), [orders]);
  useEffect(() => writeStorage('pb_user', user), [user]);
  useEffect(() => writeStorage('pb_garden', garden), [garden]);
  useEffect(() => writeStorage('pb_reminders', reminders), [reminders]);
  useEffect(() => writeStorage('pb_feedbacks', feedbacks), [feedbacks]);
  useEffect(() => writeStorage('pb_tickets', tickets), [tickets]);

  // Stop music cleanly on unmount
  useEffect(() => () => audioEngine.stopLoFi(), []);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  const spawnConfetti = useCallback((x: number, y: number) => {
    const colors = ['#C6FF3D', '#FF7FA8', '#C8B6FF', '#4BA356', '#FFD166'];
    const burst: ConfettiLeaf[] = Array.from({ length: 18 }, (_, i) => {
      const ang = (Math.PI * 2 * i) / 18 + Math.random() * 0.35;
      const dist = 55 + Math.random() * 95;
      return {
        id: Date.now() + i,
        x,
        y,
        tx: Math.cos(ang) * dist,
        ty: Math.sin(ang) * dist - 40,
        color: colors[i % colors.length],
        rot: Math.floor(Math.random() * 360),
      };
    });
    setConfetti((prev) => [...prev, ...burst]);
    window.setTimeout(() => {
      const ids = new Set(burst.map((b) => b.id));
      setConfetti((prev) => prev.filter((c) => !ids.has(c.id)));
    }, 1050);
  }, []);

  const launchFlyToPot = useCallback((e?: React.MouseEvent<HTMLElement>, color = '#C6FF3D') => {
    if (!e || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const id = ++flySeqRef.current;
    const startX = rect.left + rect.width / 2;
    const startY = rect.top + rect.height / 2;
    const targetX = window.innerWidth * 0.45;
    const targetY = window.innerHeight - 28;
    setFlyItems((prev) => [...prev, { id, startX, startY, targetX, targetY, color }]);
    window.setTimeout(() => {
      setFlyItems((prev) => prev.filter((f) => f.id !== id));
      setPotBounce(true);
      window.setTimeout(() => setPotBounce(false), 500);
    }, 660);
  }, []);

  const handleAddToCart = useCallback(
    (plant: Plant, e?: React.MouseEvent<HTMLElement>, potStyle: PotStyle = 'Terracotta', extra = 0) => {
      audioEngine.playDrop();
      launchFlyToPot(e, plant.palette.accent);
      const unitPrice = plant.price + extra;
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.plantId === plant.id && i.potStyle === potStyle);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
          return copy;
        }
        return [...prev, { plantId: plant.id, quantity: 1, potStyle, unitPrice }];
      });
      flashToast(`Added ${plant.name} (${potStyle}) to your pot!`);
    },
    [launchFlyToPot, flashToast],
  );

  const handleToggleWishlist = useCallback(
    (plantId: string) => {
      audioEngine.playBloom();
      setWishlist((prev) =>
        prev.includes(plantId) ? prev.filter((id) => id !== plantId) : [...prev, plantId],
      );
    },
    [],
  );

  const handleNavigate = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleFocusSearch = useCallback(() => {
    handleNavigate('search');
    window.setTimeout(() => searchInputRef.current?.focus(), 420);
  }, [handleNavigate]);

  const handleSurpriseMe = (e: React.MouseEvent<HTMLButtonElement>) => {
    audioEngine.playBloom();
    const rect = e.currentTarget.getBoundingClientRect();
    spawnConfetti(rect.left + rect.width / 2, rect.top);
    const pick = PLANTS[Math.floor(Math.random() * PLANTS.length)];
    setInspectedPlant(pick);
  };

  const handleAddToGarden = (plant: Plant, room: RoomType = 'Living Room') => {
    audioEngine.playBloom();
    const gpId = `gp-${Date.now()}`;
    setGarden((prev) => [
      {
        id: gpId,
        plantId: plant.id,
        nickname: plant.name,
        room,
        addedAt: new Date().toISOString(),
        lastWateredAt: new Date().toISOString(),
        waterEveryDays: plant.waterEveryDays,
        health: 'Thriving',
        notes: 'Freshly added from Planet Bloom.',
      },
      ...prev,
    ]);
    setReminders((prev) => [
      {
        id: `rem-${Date.now()}`,
        gardenPlantId: gpId,
        plantName: plant.name,
        dueLabel: `In ${plant.waterEveryDays} days`,
        done: false,
        type: 'Water',
      },
      ...prev,
    ]);
    flashToast(`${plant.name} added to My Garden!`);
  };

  const handleOpenWindow = (id: WindowId) => {
    zCounterRef.current += 1;
    setWindows((prev) => ({
      ...prev,
      [id]: { ...prev[id], isOpen: true, minimized: false, z: zCounterRef.current },
    }));
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const dueReminders = reminders.filter((r) => !r.done).length;

  return (
    <div className="min-h-screen bg-[var(--pb-bg)] text-[var(--pb-ink)] transition-colors duration-500">
      <EffectsLayer
        isNight={isNight}
        showLoader={showLoader}
        onFinishLoader={() => setShowLoader(false)}
        flyItems={flyItems}
        confetti={confetti}
      />

      {/* Clean 3-Zone Top Navigation Bar */}
      <header className="fixed top-0 left-0 right-0 z-50 h-16 px-4 sm:px-8 flex items-center justify-between gap-8 bg-[var(--pb-bg)]/90 backdrop-blur-md border-b border-[var(--pb-border)]">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#hero"
          onClick={(e) => {
            e.preventDefault();
            handleNavigate('hero');
          }}
          className="pb-font-display text-xl font-extrabold tracking-tight text-[var(--pb-ink)] whitespace-nowrap shrink-0"
        >
          Planet Bloom
        </a>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--pb-ink-muted)]">
          <button type="button" onClick={() => handleNavigate('hero')} className="hover:text-[var(--pb-ink)] cursor-pointer whitespace-nowrap shrink-0">
            Simulator
          </button>
          <button type="button" onClick={() => handleNavigate('shop')} className="hover:text-[var(--pb-ink)] cursor-pointer whitespace-nowrap shrink-0">
            Shop
          </button>
          <button type="button" onClick={() => handleNavigate('care')} className="hover:text-[var(--pb-ink)] cursor-pointer whitespace-nowrap shrink-0">
            Care
          </button>
          <button type="button" onClick={() => handleNavigate('doctor')} className="hover:text-[var(--pb-ink)] cursor-pointer whitespace-nowrap shrink-0">
            Doctor
          </button>
          <button type="button" onClick={() => handleNavigate('about')} className="hover:text-[var(--pb-ink)] cursor-pointer whitespace-nowrap shrink-0">
            About
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              setCartOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-lime-neon text-forest-950 font-bold text-xs tabular-nums hover:brightness-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            Cart ({cartCount})
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main>
        <PlantSimulatorHero
          isNight={isNight}
          onExploreShop={() => handleNavigate('shop')}
          onInspectPlant={(p) => setInspectedPlant(p)}
        />

        <ParallaxSlides
          isNight={isNight}
          onSelectCategory={(cat) => {
            setActiveCategory(cat);
            handleNavigate('shop');
          }}
          onInspectPlant={(p) => setInspectedPlant(p)}
          onAddToCart={(plant, e) => handleAddToCart(plant, e)}
        />

        <ShopSection
          plants={PLANTS}
          isNight={isNight}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          query={query}
          onQueryChange={setQuery}
          filters={filters}
          onFiltersChange={setFilters}
          wishlistIds={wishlist}
          onToggleWishlist={handleToggleWishlist}
          onInspectPlant={(p) => setInspectedPlant(p)}
          onAddToCart={(plant, e) => handleAddToCart(plant, e)}
          onSurpriseMe={handleSurpriseMe}
          searchInputRef={searchInputRef}
        />

        <CareHub
          isNight={isNight}
          garden={garden}
          reminders={reminders}
          onAddGardenPlant={handleAddToGarden}
          onWaterGardenPlant={(gpId) => {
            audioEngine.playDrop();
            setGarden((prev) =>
              prev.map((g) => (g.id === gpId ? { ...g, lastWateredAt: new Date().toISOString() } : g)),
            );
            setReminders((prev) =>
              prev.map((r) => (r.gardenPlantId === gpId ? { ...r, done: true } : r)),
            );
            flashToast('Watering logged — happy leaves ahead!');
          }}
          onRemoveGardenPlant={(gpId) => {
            setGarden((prev) => prev.filter((g) => g.id !== gpId));
            setReminders((prev) => prev.filter((r) => r.gardenPlantId !== gpId));
          }}
          onToggleReminder={(remId) => {
            audioEngine.playClick();
            setReminders((prev) =>
              prev.map((r) => (r.id === remId ? { ...r, done: !r.done } : r)),
            );
          }}
          onAddToCart={(plant, e) => handleAddToCart(plant, e)}
          onInspectPlant={(p) => setInspectedPlant(p)}
          onCelebrate={(x, y) => {
            audioEngine.playBloom();
            spawnConfetti(x, y);
          }}
        />

        <PlantDoctor
          isNight={isNight}
          onInspectPlant={(p) => setInspectedPlant(p)}
          onAddToCart={(plant, e) => handleAddToCart(plant, e)}
        />

        <AboutSection
          onExploreShop={() => handleNavigate('shop')}
          onJumpToSupport={() => handleNavigate('feedback')}
        />

        <FeedbackSection
          feedbacks={feedbacks}
          tickets={tickets}
          onSubmitFeedback={(entry, x, y) => {
            audioEngine.playBloom();
            spawnConfetti(x, y);
            setFeedbacks((prev) => [entry, ...prev]);
          }}
          onSubmitTicket={(ticket) => {
            audioEngine.playPop();
            setTickets((prev) => [ticket, ...prev]);
            flashToast(`Support ticket ${ticket.ticketNumber} created!`);
          }}
        />
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[var(--pb-border)] py-10 px-4 sm:px-8 text-xs text-[var(--pb-ink-muted)]">
        <div className="mx-auto max-w-[1380px] flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="space-y-1">
            <p className="pb-font-display font-bold text-sm text-[var(--pb-ink)]">
              Planet Bloom · Crafted for indoor jungles across India
            </p>
            <p className="font-medium text-[var(--pb-ink)]/85">
              Nursery Address: QQQP+78F Raghurampur, West Bengal
            </p>
          </div>
          <p>
            Prices in INR · Demo checkout & localStorage persistence · Tap START 🌱 for Dewdrop Mini-Game
          </p>
        </div>
      </footer>

      {/* Product Detail Modal */}
      {inspectedPlant && (
        <ProductModal
          plant={inspectedPlant}
          isNight={isNight}
          wishlisted={wishlist.includes(inspectedPlant.id)}
          onClose={() => setInspectedPlant(null)}
          onToggleWishlist={handleToggleWishlist}
          onAddToCart={handleAddToCart}
          onBuyNow={(plant, potStyle, extra) => {
            handleAddToCart(plant, undefined, potStyle, extra);
            setInspectedPlant(null);
            setCartOpen(true);
          }}
          onAddToGarden={(p) => handleAddToGarden(p)}
          onInspectPlant={(p) => setInspectedPlant(p)}
        />
      )}

      {/* Slide-Over Cart Drawer */}
      <CartDrawer
        open={cartOpen}
        isNight={isNight}
        potBounce={potBounce}
        cart={cart}
        saved={saved}
        user={user}
        orders={orders}
        onClose={() => setCartOpen(false)}
        onUpdateQty={(plantId, potStyle, delta) => {
          audioEngine.playClick();
          setCart((prev) =>
            prev
              .map((item) =>
                item.plantId === plantId && item.potStyle === potStyle
                  ? { ...item, quantity: item.quantity + delta }
                  : item,
              )
              .filter((item) => item.quantity > 0),
          );
        }}
        onRemoveItem={(plantId, potStyle) => {
          audioEngine.playPop();
          setCart((prev) => prev.filter((i) => !(i.plantId === plantId && i.potStyle === potStyle)));
        }}
        onSaveForLater={(item) => {
          setCart((prev) =>
            prev.filter((i) => !(i.plantId === item.plantId && i.potStyle === item.potStyle)),
          );
          setSaved((prev) =>
            prev.some((s) => s.plantId === item.plantId && s.potStyle === item.potStyle)
              ? prev
              : [{ plantId: item.plantId, potStyle: item.potStyle }, ...prev],
          );
          flashToast('Saved for later!');
        }}
        onMoveToCart={(sItem) => {
          const p = PLANTS.find((x) => x.id === sItem.plantId);
          if (p) handleAddToCart(p, undefined, sItem.potStyle, 0);
          setSaved((prev) =>
            prev.filter((s) => !(s.plantId === sItem.plantId && s.potStyle === sItem.potStyle)),
          );
        }}
        onRemoveSaved={(sItem) =>
          setSaved((prev) =>
            prev.filter((s) => !(s.plantId === sItem.plantId && s.potStyle === sItem.potStyle)),
          )
        }
        onLogin={setUser}
        onLogout={() => setUser(null)}
        onPlaceOrder={(order) => {
          audioEngine.playBloom();
          spawnConfetti(window.innerWidth * 0.72, window.innerHeight * 0.3);
          setOrders((prev) => [order, ...prev]);
          setCart([]);
          flashToast(`Order ${order.id} planted!`);
        }}
        onAdvanceOrderStage={(orderId) => {
          audioEngine.playPop();
          setOrders((prev) =>
            prev.map((o) => (o.id === orderId ? { ...o, stage: Math.min(4, o.stage + 1) } : o)),
          );
        }}
      />

      {/* Draggable Retro Desktop Pop-Up Windows */}
      {(Object.keys(windows) as WindowId[]).map((id) => {
        const win = windows[id];
        return (
          <DraggableWindow
            key={id}
            win={win}
            onFocus={(wid) => {
              zCounterRef.current += 1;
              setWindows((prev) => ({
                ...prev,
                [wid]: { ...prev[wid], z: zCounterRef.current },
              }));
            }}
            onClose={(wid) =>
              setWindows((prev) => ({ ...prev, [wid]: { ...prev[wid], isOpen: false } }))
            }
            onMinimize={(wid) =>
              setWindows((prev) => ({ ...prev, [wid]: { ...prev[wid], minimized: true } }))
            }
            onMove={(wid, x, y) =>
              setWindows((prev) => ({ ...prev, [wid]: { ...prev[wid], x, y } }))
            }
          >
            {id === 'wishlist' && (
              <WishlistWindowBody
                wishlistIds={wishlist}
                isNight={isNight}
                onRemove={handleToggleWishlist}
                onAddToCart={(plant, e) => handleAddToCart(plant, e)}
              />
            )}
            {id === 'orders' && <OrdersWindowBody orders={orders} />}
            {id === 'minigame' && <DewdropMiniGame />}
            {id === 'stickers' && <StickersWindowBody />}
          </DraggableWindow>
        );
      })}

      {/* Floating Help Chat */}
      <ChatHelper />

      {/* Retro 90s × Gen Z Fixed Bottom Taskbar */}
      <RetroTaskbar
        isNight={isNight}
        onToggleTheme={() => setIsNight((n) => !n)}
        musicOn={musicOn}
        onToggleMusic={() => setMusicOn(audioEngine.toggleLoFi())}
        muted={muted}
        onToggleMute={() => setMuted((m) => !m)}
        cartCount={cartCount}
        wishlistCount={wishlist.length}
        dueReminders={dueReminders}
        onNavigate={handleNavigate}
        onOpenProducts={() => {
          setActiveCategory('All');
          handleNavigate('shop');
        }}
        onOpenSale={() => {
          setActiveCategory('Seasonal Offers');
          handleNavigate('shop');
        }}
        onOpenCart={() => setCartOpen(true)}
        onOpenWindow={handleOpenWindow}
        onFocusSearch={handleFocusSearch}
        onPlayClick={() => audioEngine.playClick()}
      />

      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[115] px-4 py-2 rounded-xl bg-forest-900 text-lime-neon border border-lime-neon/50 text-xs font-bold shadow-2xl whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
