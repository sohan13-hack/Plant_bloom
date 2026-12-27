import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PLANTS } from './data/plants';
import {
  CareReminder,
  CartItem,
  CatalogOverride,
  DemoUser,
  FeedbackEntry,
  GardenPlant,
  Order,
  Plant,
  PlantCategory,
  PotStyle,
  QueryTicket,
  ReturnRequest,
  RoomType,
  SavedAddress,
  SavedItem,
  UserNotification,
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
import { NotFoundView } from './components/NotFoundView';
import { AuthModal } from './components/AuthModal';
import { ProfileSection } from './components/ProfileSection';
import { AdminPanel } from './components/AdminPanel';
import { InvoiceModal } from './components/InvoiceModal';
import { useFirebase } from './components/FirebaseProvider';
import {
  addWishlistCloud,
  createFeedbackCloud,
  createReturnRequestCloud,
  createTicketCloud,
  deleteAddressCloud,
  deleteAllUserCloudData,
  deleteCartItem,
  deleteGardenPlantCloud,
  deleteNotificationCloud,
  deleteReminderCloud,
  deleteSavedItem,
  generateShortCode,
  loadCatalogOverrides,
  loadPublicFeedback,
  loadUserCloudData,
  loadUserReturns,
  markNotificationReadCloud,
  placeOrderCloud,
  removeWishlistCloud,
  saveUserProfileDetails,
  seedGuestDataToCloud,
  syncAddressCloud,
  syncCartItem,
  syncGardenPlant,
  syncNotificationCloud,
  syncReminder,
  syncSavedItem,
  toggleReminderCloud,
  updateGardenPlantWatered,
  upsertUserProfile,
} from './utils/cloudSync';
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
  const {
    authReady,
    firebaseUser,
    authBusy,
    authError,
    signInWithGoogle,
    signOutUser,
    updateUserDisplayProfile,
    reauthenticateCurrentUser,
    deleteCurrentAccount,
    clearAuthError,
  } = useFirebase();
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
  const [addresses, setAddresses] = useState<SavedAddress[]>(() =>
    readStorage<SavedAddress[]>('pb_addresses', []),
  );
  const [notifications, setNotifications] = useState<UserNotification[]>(() =>
    readStorage<UserNotification[]>('pb_notifications', []),
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'signup' | 'reset'>('login');
  const [profileOpen, setProfileOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [catalogOverrides, setCatalogOverrides] = useState<Record<string, CatalogOverride>>({});

  const isAdmin = Boolean(
    firebaseUser?.emailVerified &&
      firebaseUser.email?.toLowerCase() === 'santanu77jana@gmail.com',
  );

  const effectivePlants = useMemo(() => {
    return PLANTS.filter((p) => catalogOverrides[p.id]?.active !== false).map((p) => {
      const ov = catalogOverrides[p.id];
      return ov ? { ...p, stock: ov.stock, price: ov.price } : p;
    });
  }, [catalogOverrides]);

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
  const [isNotFound, setIsNotFound] = useState(() => {
    const p = window.location.pathname;
    return p !== '/' && p !== '/index.html';
  });

  useEffect(() => {
    const onPopState = () => {
      const p = window.location.pathname;
      setIsNotFound(p !== '/' && p !== '/index.html');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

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
  useEffect(() => writeStorage('pb_addresses', addresses), [addresses]);
  useEffect(() => writeStorage('pb_notifications', notifications), [notifications]);

  // Stop music cleanly on unmount
  useEffect(() => () => audioEngine.stopLoFi(), []);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  // Surface Firebase auth errors via toast
  useEffect(() => {
    if (authError) {
      flashToast(authError);
      clearAuthError();
    }
  }, [authError, flashToast, clearAuthError]);

  // Load public non-PII community feedback & catalog stock/price overrides once on boot
  useEffect(() => {
    let active = true;
    loadPublicFeedback()
      .then((remote) => {
        if (!active || remote.length === 0) return;
        setFeedbacks(remote);
      })
      .catch(() => {
        // Fallback keeps local cached feedback notes
      });
    loadCatalogOverrides()
      .then((ov) => {
        if (active) setCatalogOverrides(ov);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Sync user account & cloud data when Firebase Auth resolves
  const syncedUidRef = useRef<string | null>(null);
  const localSnapshotRef = useRef({ cart, saved, wishlist, garden, reminders });
  localSnapshotRef.current = { cart, saved, wishlist, garden, reminders };

  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser) {
      syncedUidRef.current = null;
      // Clear any stale cached guest/demo profile so it can never bypass real login
      setUser(null);
      return;
    }

    const baseProfile: DemoUser = {
      name: firebaseUser.displayName || 'Plant Lover',
      email: firebaseUser.email || 'user@planetbloom.in',
      city: user?.city || 'Raghurampur, West Bengal',
      photoUrl: firebaseUser.photoURL || undefined,
    };

    if (!firebaseUser.emailVerified) {
      syncedUidRef.current = null;
      setUser(baseProfile);
      return;
    }

    const uid = firebaseUser.uid;
    if (syncedUidRef.current === uid) return;
    syncedUidRef.current = uid;

    let active = true;
    const syncAccount = async () => {
      try {
        const upsertedProfile = await upsertUserProfile(firebaseUser);
        const bundle = await loadUserCloudData(uid);
        if (!active) return;

        setUser(bundle.profile ?? upsertedProfile);

        if (bundle.isNewAccount) {
          await seedGuestDataToCloud(uid, localSnapshotRef.current);
          const welcome: UserNotification = {
            id: generateShortCode('NTF', 10),
            title: 'Welcome to Planet Bloom!',
            body: 'Your cart, wishlist, saved addresses, and My Garden are now synced to the cloud.',
            type: 'account',
            read: false,
            createdAt: new Date().toISOString(),
          };
          setNotifications((prev) => [welcome, ...prev]);
          void syncNotificationCloud(uid, welcome).catch(() => {});
        } else {
          setCart(bundle.cart);
          setSaved(bundle.saved);
          setWishlist(bundle.wishlist);
          if (bundle.garden.length > 0) setGarden(bundle.garden);
          if (bundle.reminders.length > 0) setReminders(bundle.reminders);
          setOrders(bundle.orders);
          setTickets(bundle.tickets);
          setAddresses(bundle.addresses);
          setNotifications(bundle.notifications);
          void loadUserReturns(uid).then((r) => {
            if (active) setReturns(r);
          });
        }
        flashToast(`Cloud synced for ${bundle.profile?.name || firebaseUser.displayName || 'your account'}!`);
      } catch {
        if (active) flashToast('Signed in — cloud sync will retry on your next action.');
      }
    };
    void syncAccount();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, firebaseUser, firebaseUser?.emailVerified, flashToast]);

  const handleGoogleSignIn = useCallback(async (): Promise<boolean> => {
    audioEngine.playClick();
    const u = await signInWithGoogle();
    return Boolean(u);
  }, [signInWithGoogle]);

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
      let nextItem: CartItem = { plantId: plant.id, quantity: 1, potStyle, unitPrice };
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.plantId === plant.id && i.potStyle === potStyle);
        if (idx >= 0) {
          const copy = [...prev];
          nextItem = { ...copy[idx], quantity: Math.min(50, copy[idx].quantity + 1) };
          copy[idx] = nextItem;
          return copy;
        }
        return [...prev, nextItem];
      });
      if (firebaseUser) {
        void syncCartItem(firebaseUser.uid, nextItem).catch(() => {});
      }
      flashToast(`Added ${plant.name} (${potStyle}) to your pot!`);
    },
    [launchFlyToPot, flashToast, firebaseUser],
  );

  const handleToggleWishlist = useCallback(
    (plantId: string) => {
      audioEngine.playBloom();
      let added = false;
      setWishlist((prev) => {
        if (prev.includes(plantId)) {
          added = false;
          return prev.filter((id) => id !== plantId);
        }
        added = true;
        return [...prev, plantId];
      });
      if (firebaseUser) {
        const op = added
          ? addWishlistCloud(firebaseUser.uid, plantId)
          : removeWishlistCloud(firebaseUser.uid, plantId);
        void op.catch(() => {});
      }
    },
    [firebaseUser],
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
    const newPlant: GardenPlant = {
      id: gpId,
      plantId: plant.id,
      nickname: plant.name,
      room,
      addedAt: new Date().toISOString(),
      lastWateredAt: new Date().toISOString(),
      waterEveryDays: plant.waterEveryDays,
      health: 'Thriving',
      notes: 'Freshly added from Planet Bloom.',
    };
    const newReminder: CareReminder = {
      id: `rem-${Date.now()}`,
      gardenPlantId: gpId,
      plantName: plant.name,
      dueLabel: `In ${plant.waterEveryDays} days`,
      done: false,
      type: 'Water',
    };
    setGarden((prev) => [newPlant, ...prev]);
    setReminders((prev) => [newReminder, ...prev]);
    if (firebaseUser) {
      void syncGardenPlant(firebaseUser.uid, newPlant).catch(() => {});
      void syncReminder(firebaseUser.uid, newReminder).catch(() => {});
    }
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

  if (isNotFound) {
    return (
      <NotFoundView
        onGoHome={() => {
          window.history.pushState({}, '', '/');
          setIsNotFound(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onGoShop={() => {
          window.history.pushState({}, '', '/#shop');
          setIsNotFound(false);
          window.setTimeout(() => handleNavigate('shop'), 50);
        }}
      />
    );
  }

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

        {/* Zone 3: Sign in / Account + Cart */}
        <div className="shrink-0 flex items-center gap-2">
          {firebaseUser ? (
            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                setProfileOpen(true);
              }}
              aria-label="Open account and profile"
              className="relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] text-[var(--pb-ink)] text-xs font-semibold hover:border-lime-neon cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="max-w-[84px] truncate">
                {(user?.name || firebaseUser.displayName || 'Account').split(' ')[0]}
              </span>
              {notifications.some((n) => !n.read) && (
                <span className="w-2 h-2 rounded-full bg-sunset-pink shrink-0" aria-hidden="true" />
              )}
            </button>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => {
                audioEngine.playClick();
                setAuthModalTab('login');
                setAuthModalOpen(true);
              }}
              className="px-3 py-2 rounded-xl border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] text-[var(--pb-ink)] text-xs font-bold hover:border-lime-neon cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {authBusy ? 'Signing in…' : 'Sign in'}
            </button>
          )}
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
          plants={effectivePlants}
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
          isCloudSignedIn={Boolean(firebaseUser)}
          garden={garden}
          reminders={reminders}
          onAddGardenPlant={handleAddToGarden}
          onWaterGardenPlant={(gpId) => {
            audioEngine.playDrop();
            const nowIso = new Date().toISOString();
            const matchedReminders = reminders.filter((r) => r.gardenPlantId === gpId);
            setGarden((prev) =>
              prev.map((g) => (g.id === gpId ? { ...g, lastWateredAt: nowIso } : g)),
            );
            setReminders((prev) =>
              prev.map((r) => (r.gardenPlantId === gpId ? { ...r, done: true } : r)),
            );
            if (firebaseUser) {
              void updateGardenPlantWatered(firebaseUser.uid, gpId, nowIso).catch(() => {});
              matchedReminders.forEach((r) => {
                void toggleReminderCloud(firebaseUser.uid, r.id, true).catch(() => {});
              });
            }
            flashToast('Watering logged — happy leaves ahead!');
          }}
          onRemoveGardenPlant={(gpId) => {
            const matchedReminders = reminders.filter((r) => r.gardenPlantId === gpId);
            setGarden((prev) => prev.filter((g) => g.id !== gpId));
            setReminders((prev) => prev.filter((r) => r.gardenPlantId !== gpId));
            if (firebaseUser) {
              void deleteGardenPlantCloud(firebaseUser.uid, gpId).catch(() => {});
              matchedReminders.forEach((r) => {
                void deleteReminderCloud(firebaseUser.uid, r.id).catch(() => {});
              });
            }
          }}
          onToggleReminder={(remId) => {
            audioEngine.playClick();
            let nextDone = true;
            setReminders((prev) =>
              prev.map((r) => {
                if (r.id === remId) {
                  nextDone = !r.done;
                  return { ...r, done: nextDone };
                }
                return r;
              }),
            );
            if (firebaseUser) {
              void toggleReminderCloud(firebaseUser.uid, remId, nextDone).catch(() => {});
            }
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
          isCloudSignedIn={Boolean(firebaseUser)}
          onSubmitFeedback={(entry, x, y) => {
            audioEngine.playBloom();
            spawnConfetti(x, y);
            setFeedbacks((prev) => [entry, ...prev]);
            if (firebaseUser) {
              void createFeedbackCloud(
                firebaseUser.uid,
                firebaseUser.displayName || 'Plant Lover',
                entry,
              ).catch(() => {
                flashToast('Saved locally — sign in with a verified email to publish.');
              });
            }
          }}
          onSubmitTicket={(ticket) => {
            audioEngine.playPop();
            setTickets((prev) => [ticket, ...prev]);
            if (firebaseUser) {
              void createTicketCloud(firebaseUser.uid, ticket).catch(() => {});
            }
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
            <p>
              Live Site:{' '}
              <a
                href="https://plant-bloom.sohanjana2013.workers.dev"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-[var(--pb-ink)] hover:text-forest-700 dark:hover:text-lime-neon focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-neon rounded"
              >
                plant-bloom.sohanjana2013.workers.dev
              </a>
            </p>
          </div>
          <p>
            Prices in INR · {firebaseUser ? 'Synced to your Planet Bloom cloud account' : 'Sign in for cloud sync'} · Tap START 🌱 for Dewdrop Mini-Game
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
          let updated: CartItem | null = null;
          setCart((prev) =>
            prev
              .map((item) => {
                if (item.plantId === plantId && item.potStyle === potStyle) {
                  const nextQty = item.quantity + delta;
                  updated = nextQty > 0 ? { ...item, quantity: Math.min(50, nextQty) } : null;
                  return { ...item, quantity: nextQty };
                }
                return item;
              })
              .filter((item) => item.quantity > 0),
          );
          if (firebaseUser) {
            if (updated) void syncCartItem(firebaseUser.uid, updated).catch(() => {});
            else void deleteCartItem(firebaseUser.uid, plantId, potStyle).catch(() => {});
          }
        }}
        onRemoveItem={(plantId, potStyle) => {
          audioEngine.playPop();
          setCart((prev) => prev.filter((i) => !(i.plantId === plantId && i.potStyle === potStyle)));
          if (firebaseUser) {
            void deleteCartItem(firebaseUser.uid, plantId, potStyle).catch(() => {});
          }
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
          if (firebaseUser) {
            void deleteCartItem(firebaseUser.uid, item.plantId, item.potStyle).catch(() => {});
            void syncSavedItem(firebaseUser.uid, { plantId: item.plantId, potStyle: item.potStyle }).catch(() => {});
          }
          flashToast('Saved for later!');
        }}
        onMoveToCart={(sItem) => {
          const p = PLANTS.find((x) => x.id === sItem.plantId);
          if (p) handleAddToCart(p, undefined, sItem.potStyle, 0);
          setSaved((prev) =>
            prev.filter((s) => !(s.plantId === sItem.plantId && s.potStyle === sItem.potStyle)),
          );
          if (firebaseUser) {
            void deleteSavedItem(firebaseUser.uid, sItem.plantId, sItem.potStyle).catch(() => {});
          }
        }}
        onRemoveSaved={(sItem) => {
          setSaved((prev) =>
            prev.filter((s) => !(s.plantId === sItem.plantId && s.potStyle === sItem.potStyle)),
          );
          if (firebaseUser) {
            void deleteSavedItem(firebaseUser.uid, sItem.plantId, sItem.potStyle).catch(() => {});
          }
        }}
        onLogin={setUser}
        onGoogleSignIn={handleGoogleSignIn}
        onOpenAuth={(tab) => {
          setAuthModalTab(tab || 'login');
          setAuthModalOpen(true);
        }}
        onOpenProfile={() => {
          setCartOpen(false);
          setProfileOpen(true);
        }}
        defaultAddress={addresses.find((a) => a.isDefault) ?? addresses[0] ?? null}
        authBusy={authBusy}
        isCloudSignedIn={Boolean(firebaseUser)}
        isEmailVerified={Boolean(firebaseUser?.emailVerified)}
        onLogout={() => {
          if (firebaseUser) void signOutUser();
          setUser(null);
        }}
        onPlaceOrder={(order) => {
          audioEngine.playBloom();
          spawnConfetti(window.innerWidth * 0.72, window.innerHeight * 0.3);
          const itemsSummary = order.items
            .map((i) => {
              const p = PLANTS.find((x) => x.id === i.plantId);
              return `${p?.name || i.plantId} ×${i.quantity}`;
            })
            .join(', ')
            .slice(0, 400);
          const enriched: Order = {
            ...order,
            itemsCount: order.items.reduce((s, i) => s + i.quantity, 0),
            itemsSummary,
          };
          const previousCart = [...cart];
          setOrders((prev) => [enriched, ...prev]);
          setCart([]);
          const notif: UserNotification = {
            id: generateShortCode('NTF', 10),
            title: `Order ${order.id} placed (demo mode)`,
            body: `${itemsSummary} · ${order.paymentMethod}. Track your seed order inside Cart or Profile.`,
            type: 'order',
            read: false,
            createdAt: new Date().toISOString(),
          };
          setNotifications((prev) => [notif, ...prev]);
          if (firebaseUser && firebaseUser.emailVerified) {
            void placeOrderCloud(firebaseUser.uid, enriched, itemsSummary, previousCart).catch(() => {});
            void syncNotificationCloud(firebaseUser.uid, notif).catch(() => {});
          }
          flashToast(`Order ${order.id} planted!`);
        }}
        onViewInvoice={(o) => setInvoiceOrder(o)}
      />

      {/* Real Auth Modal (Email/Password + Google + Verification + Reset) */}
      <AuthModal
        open={authModalOpen}
        initialTab={authModalTab}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(msg) => flashToast(msg)}
      />

      {/* Account & Profile Panel */}
      <ProfileSection
        open={profileOpen}
        userProfile={user}
        addresses={addresses}
        orders={orders}
        notifications={notifications}
        wishlistCount={wishlist.length}
        gardenCount={garden.length}
        onClose={() => setProfileOpen(false)}
        onSaveProfile={async (next) => {
          if (!firebaseUser) return { ok: false, error: 'Not signed in.' };
          const authRes = await updateUserDisplayProfile(next.name, next.photoUrl);
          if (!authRes.ok) return authRes;
          const updated: DemoUser = {
            name: next.name,
            email: firebaseUser.email || user?.email || 'user@planetbloom.in',
            city: next.city,
            photoUrl: next.photoUrl,
          };
          setUser(updated);
          if (firebaseUser.emailVerified) {
            try {
              await saveUserProfileDetails(firebaseUser.uid, {
                displayName: updated.name,
                email: updated.email,
                city: updated.city,
                photoUrl: updated.photoUrl || '',
              });
            } catch {
              return { ok: false, error: 'Auth profile updated, but cloud profile sync failed.' };
            }
          }
          flashToast('Profile updated!');
          return { ok: true };
        }}
        onSaveAddress={async (addr, editId) => {
          const isNew = !editId;
          const id = editId || generateShortCode('ADR', 10);
          const nextAddr: SavedAddress = { ...addr, id, updatedAt: new Date().toISOString() };
          let affectedPrevDefaults: SavedAddress[] = [];
          setAddresses((prev) => {
            if (nextAddr.isDefault) {
              affectedPrevDefaults = prev.filter((a) => a.isDefault && a.id !== id).map((a) => ({ ...a, isDefault: false }));
            }
            const cleaned = prev.map((a) => (nextAddr.isDefault && a.id !== id ? { ...a, isDefault: false } : a));
            return isNew ? [nextAddr, ...cleaned] : cleaned.map((a) => (a.id === id ? nextAddr : a));
          });
          if (firebaseUser?.emailVerified) {
            await syncAddressCloud(firebaseUser.uid, nextAddr, isNew).catch(() => {});
            for (const prevDef of affectedPrevDefaults) {
              await syncAddressCloud(firebaseUser.uid, prevDef, false).catch(() => {});
            }
          }
          flashToast(isNew ? 'Address saved!' : 'Address updated!');
        }}
        onDeleteAddress={async (id) => {
          setAddresses((prev) => prev.filter((a) => a.id !== id));
          if (firebaseUser?.emailVerified) {
            await deleteAddressCloud(firebaseUser.uid, id).catch(() => {});
          }
          flashToast('Address deleted.');
        }}
        onSetDefaultAddress={async (id) => {
          let updatedList: SavedAddress[] = [];
          setAddresses((prev) => {
            updatedList = prev.map((a) => ({ ...a, isDefault: a.id === id }));
            return updatedList;
          });
          if (firebaseUser?.emailVerified) {
            for (const a of updatedList) {
              await syncAddressCloud(firebaseUser.uid, a, false).catch(() => {});
            }
          }
          flashToast('Default checkout address updated!');
        }}
        onMarkNotificationRead={async (id) => {
          setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
          if (firebaseUser?.emailVerified) {
            await markNotificationReadCloud(firebaseUser.uid, id).catch(() => {});
          }
        }}
        onClearNotifications={async () => {
          const prevIds = notifications.map((n) => n.id);
          setNotifications([]);
          if (firebaseUser?.emailVerified) {
            for (const nid of prevIds) {
              await deleteNotificationCloud(firebaseUser.uid, nid).catch(() => {});
            }
          }
        }}
        onOpenCartTracker={() => setCartOpen(true)}
        onOpenWishlist={() => handleOpenWindow('wishlist')}
        onJumpToGarden={() => handleNavigate('care')}
        onDeleteAccountFlow={async (currentPassword) => {
          if (!firebaseUser) return { ok: false, error: 'Not signed in.' };
          const reauth = await reauthenticateCurrentUser(currentPassword);
          if (!reauth.ok) return reauth;
          const uid = firebaseUser.uid;
          await deleteAllUserCloudData(uid);
          const del = await deleteCurrentAccount();
          if (!del.ok) return del;
          setUser(null);
          setAddresses([]);
          setNotifications([]);
          setOrders([]);
          setCart([]);
          setSaved([]);
          setWishlist([]);
          setTickets([]);
          setGarden(STARTER_GARDEN);
          setReminders(STARTER_REMINDERS);
          flashToast('Account permanently deleted.');
          return { ok: true };
        }}
        onSignedOut={() => {
          setUser(null);
          setReturns([]);
          setAdminOpen(false);
          flashToast('Signed out.');
        }}
        onFlash={flashToast}
        isAdmin={isAdmin}
        onOpenAdmin={() => setAdminOpen(true)}
        returns={returns}
        onViewInvoice={(o) => setInvoiceOrder(o)}
        onRequestReturn={async (orderCode, reason, details) => {
          const req: ReturnRequest = {
            id: generateShortCode('RET', 10),
            userId: firebaseUser?.uid,
            orderCode,
            reason,
            details,
            status: 'Requested',
            createdAt: new Date().toISOString(),
          };
          setReturns((prev) => [req, ...prev]);
          if (firebaseUser?.emailVerified) {
            try {
              await createReturnRequestCloud(firebaseUser.uid, req);
            } catch {
              flashToast('Return saved locally — cloud sync will retry.');
              return;
            }
          }
          flashToast(`Return request submitted for ${orderCode}.`);
        }}
      />

      {/* Admin Console (strictly gated by verified admin email + Firestore rules) */}
      {isAdmin && (
        <AdminPanel
          open={adminOpen}
          overrides={catalogOverrides}
          feedbacks={feedbacks}
          onClose={() => setAdminOpen(false)}
          onOverrideSaved={(ov) =>
            setCatalogOverrides((prev) => ({ ...prev, [ov.plantId]: ov }))
          }
          onFeedbackDeleted={(id) =>
            setFeedbacks((prev) => prev.filter((f) => f.id !== id))
          }
          onViewInvoice={(o) => setInvoiceOrder(o)}
          onFlash={flashToast}
        />
      )}

      {/* Safe In-App Invoice Viewer & HTML Downloader */}
      <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />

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
