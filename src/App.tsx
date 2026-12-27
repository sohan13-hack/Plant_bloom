import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { LayerProvider } from '@astryxdesign/core/Layer';
import { Theme } from '@astryxdesign/core/theme';
import { matchaTheme } from '@astryxdesign/theme-matcha/built';
import { Mail, Menu } from 'lucide-react';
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
import { readStorage, writeStorage } from './utils/storage';
import { reportClientError } from './utils/api';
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
import { HamburgerMenu } from './components/HamburgerMenu';
import { GmailComposePreset, GmailWorkspaceDrawer } from './components/GmailWorkspaceDrawer';
import {
  BackToTopButton,
  CookieConsentBanner,
  FloatingContactMenu,
  PrivacyPolicyModal,
  ScrollProgressBar,
} from './components/SiteChromeExtras';
import { captureUtmParams, SITE_CONFIG } from './utils/siteEnhancements';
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
  updateReminderCycleCloud,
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
  const [isNight, setIsNight] = useState(() => {
    try {
      const raw = window.localStorage.getItem('pb_night');
      if (raw !== null) return JSON.parse(raw) === true;
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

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
  const [menuOpen, setMenuOpen] = useState(false);
  const [gmailOpen, setGmailOpen] = useState(false);
  const [gmailPreset, setGmailPreset] = useState<GmailComposePreset | null>(null);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(false);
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

  useEffect(() => {
    captureUtmParams();
    const onScroll = () => setHeaderScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const zCounterRef = useRef(75);
  const flySeqRef = useRef(0);

  // Sync theme class and data-theme attribute on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isNight);
    document.documentElement.setAttribute('data-theme', isNight ? 'dark' : 'light');
    writeStorage('pb_night', isNight);
  }, [isNight]);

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

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  const handleSyncError = useCallback(
    (event: string, err: unknown, userMsg?: string) => {
      const msg = err instanceof Error ? err.message : String(err ?? 'Unknown sync error');
      reportClientError(event, msg);
      if (userMsg) flashToast(userMsg);
    },
    [flashToast],
  );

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
      .catch((err) => {
        reportClientError('feedback_boot_load', err instanceof Error ? err.message : 'Failed');
      });
    loadCatalogOverrides()
      .then((ov) => {
        if (active) setCatalogOverrides(ov);
      })
      .catch((err) => {
        reportClientError('catalog_overrides_load', err instanceof Error ? err.message : 'Failed');
      });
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
          void syncNotificationCloud(uid, welcome).catch((err) =>
            handleSyncError('notif_welcome_sync', err),
          );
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
      } catch (err) {
        handleSyncError('account_initial_sync', err);
        if (active) flashToast('Signed in — cloud sync will retry on your next action.');
      }
    };
    void syncAccount();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, firebaseUser, firebaseUser?.emailVerified, flashToast, handleSyncError]);

  const handleGoogleSignIn = useCallback(async (): Promise<boolean> => {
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
        void syncCartItem(firebaseUser.uid, nextItem).catch((err) =>
          handleSyncError('cart_sync', err, 'Added locally — cloud cart sync failed.'),
        );
      }
      flashToast(`Added ${plant.name} (${potStyle}) to your pot!`);
    },
    [launchFlyToPot, flashToast, firebaseUser, handleSyncError],
  );

  const handleToggleWishlist = useCallback(
    (plantId: string) => {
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
        void op.catch((err) =>
          handleSyncError('wishlist_sync', err, 'Wishlist updated locally — cloud sync failed.'),
        );
      }
    },
    [firebaseUser, handleSyncError],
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
    const rect = e.currentTarget.getBoundingClientRect();
    spawnConfetti(rect.left + rect.width / 2, rect.top);
    const pick = PLANTS[Math.floor(Math.random() * PLANTS.length)];
    setInspectedPlant(pick);
  };

  const handleAddToGarden = (plant: Plant, room: RoomType = 'Living Room') => {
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
      void syncGardenPlant(firebaseUser.uid, newPlant).catch((err) =>
        handleSyncError('garden_add_sync', err, 'Added to garden locally — cloud sync failed.'),
      );
      void syncReminder(firebaseUser.uid, newReminder).catch((err) =>
        handleSyncError('reminder_add_sync', err),
      );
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
      <Theme theme={matchaTheme} mode={isNight ? 'dark' : 'light'}>
        <LayerProvider inset={{ blockStart: 64, blockEnd: 68 }}>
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
            onSearch={(term) => {
              setQuery(term);
              window.history.pushState({}, '', '/#shop');
              setIsNotFound(false);
              window.setTimeout(() => handleNavigate('shop'), 50);
            }}
          />
        </LayerProvider>
      </Theme>
    );
  }

  return (
    <Theme theme={matchaTheme} mode={isNight ? 'dark' : 'light'}>
      <LayerProvider inset={{ blockStart: 64, blockEnd: 68 }}>
        <div className="min-h-screen bg-[var(--pb-bg)] text-[var(--pb-ink)] transition-colors duration-500">
          <a href="#main-content" className="pb-skip-link">
            Skip to content
          </a>
          <ScrollProgressBar />
          <EffectsLayer
            isNight={isNight}
            showLoader={showLoader}
            onFinishLoader={() => setShowLoader(false)}
            flyItems={flyItems}
            confetti={confetti}
          />

          {/* Clean 3-Zone Top Navigation Bar */}
          <header
            className={`fixed top-0 left-0 right-0 z-50 h-16 px-3 sm:px-8 flex items-center justify-between gap-2 sm:gap-6 bg-[var(--pb-bg)]/92 backdrop-blur-md border-b border-[var(--pb-border)] transition-shadow duration-200 ${
              headerScrolled ? 'shadow-md shadow-forest-950/10 dark:shadow-black/35' : ''
            }`}
          >
            {/* Zone 1: Hamburger Menu Trigger + Brand Wordmark */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
              <Button
                variant="secondary"
                size="md"
                isIconOnly
                icon={<Menu size={18} aria-hidden="true" />}
                label="Open menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(true)}
              />
              <a
                href="#hero"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavigate('hero');
                }}
                className="pb-font-display text-[15px] sm:text-xl font-extrabold tracking-tight text-[var(--pb-ink)] truncate"
              >
                Planet Bloom
              </a>
            </div>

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

            {/* Zone 3: Gmail, Sign in / Account + Cart */}
            <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
              <div className="hidden sm:inline-flex">
                <Button
                  variant="secondary"
                  size="md"
                  isIconOnly
                  icon={<Mail size={18} aria-hidden="true" />}
                  label="Open Gmail and Care Journal"
                  onClick={() => setGmailOpen(true)}
                />
              </div>
              {firebaseUser ? (
                <Button
                  variant="secondary"
                  size="md"
                  label={(user?.name || firebaseUser.displayName || 'Account').split(' ')[0]}
                  endContent={
                    notifications.some((n) => !n.read) ? (
                      <span className="w-2 h-2 rounded-full bg-sunset shrink-0" aria-hidden="true" />
                    ) : undefined
                  }
                  onClick={() => setProfileOpen(true)}
                />
              ) : (
                <Button
                  variant="secondary"
                  size="md"
                  isLoading={authBusy}
                  label={authBusy ? 'Signing in…' : 'Sign in'}
                  onClick={() => {
                    setAuthModalTab('login');
                    setAuthModalOpen(true);
                  }}
                />
              )}
              <Button
                variant="primary"
                size="md"
                label={`Cart (${cartCount})`}
                onClick={() => setCartOpen(true)}
              />
            </div>
          </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="focus:outline-none">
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
            const nowIso = new Date().toISOString();
            const matchedReminders = reminders.filter((r) => r.gardenPlantId === gpId);
            setGarden((prev) =>
              prev.map((g) => (g.id === gpId ? { ...g, lastWateredAt: nowIso } : g)),
            );
            setReminders((prev) =>
              prev.map((r) => (r.gardenPlantId === gpId ? { ...r, done: true } : r)),
            );
            if (firebaseUser) {
              void updateGardenPlantWatered(firebaseUser.uid, gpId, nowIso).catch((err) =>
                handleSyncError('garden_water_sync', err, 'Logged locally — cloud sync failed.'),
              );
              matchedReminders.forEach((r) => {
                void toggleReminderCloud(firebaseUser.uid, r.id, true).catch((err) =>
                  handleSyncError('reminder_water_sync', err),
                );
              });
            }
            flashToast('Watering logged — happy leaves ahead!');
          }}
          onRemoveGardenPlant={(gpId) => {
            const matchedReminders = reminders.filter((r) => r.gardenPlantId === gpId);
            setGarden((prev) => prev.filter((g) => g.id !== gpId));
            setReminders((prev) => prev.filter((r) => r.gardenPlantId !== gpId));
            if (firebaseUser) {
              void deleteGardenPlantCloud(firebaseUser.uid, gpId).catch((err) =>
                handleSyncError('garden_delete_sync', err, 'Removed locally — cloud delete failed.'),
              );
              matchedReminders.forEach((r) => {
                void deleteReminderCloud(firebaseUser.uid, r.id).catch((err) =>
                  handleSyncError('reminder_delete_sync', err),
                );
              });
            }
          }}
          onToggleReminder={(remId) => {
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
              void toggleReminderCloud(firebaseUser.uid, remId, nextDone).catch((err) =>
                handleSyncError('reminder_toggle_sync', err, 'Updated locally — cloud sync failed.'),
              );
            }
          }}
          onCycleReminder={(remId) => {
            const target = reminders.find((r) => r.id === remId);
            const matchedPlant = target ? garden.find((g) => g.id === target.gardenPlantId) : undefined;
            const days = matchedPlant?.waterEveryDays ?? 7;
            const nextLabel = target?.type === 'Rotate'
              ? 'Next week · Rotate 90°'
              : `In ${days} days · Next cycle`;
            setReminders((prev) =>
              prev.map((r) => (r.id === remId ? { ...r, done: false, dueLabel: nextLabel } : r)),
            );
            if (firebaseUser) {
              void updateReminderCycleCloud(firebaseUser.uid, remId, nextLabel, false).catch((err) =>
                handleSyncError('reminder_cycle_sync', err, 'Rescheduled locally — cloud sync failed.'),
              );
            }
            flashToast(`Next cycle scheduled (${nextLabel}).`);
          }}
          onAddToCart={(plant, e) => handleAddToCart(plant, e)}
          onInspectPlant={(p) => setInspectedPlant(p)}
          onCelebrate={(x, y) => {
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
            spawnConfetti(x, y);
            setFeedbacks((prev) => [entry, ...prev]);
            if (firebaseUser) {
              void createFeedbackCloud(
                firebaseUser.uid,
                firebaseUser.displayName || 'Plant Lover',
                entry,
              ).catch((err) => {
                handleSyncError(
                  'feedback_create_sync',
                  err,
                  'Saved locally — sign in with a verified email to publish.',
                );
              });
            }
          }}
          onSubmitTicket={(ticket) => {
            setTickets((prev) => [ticket, ...prev]);
            if (firebaseUser) {
              void createTicketCloud(firebaseUser.uid, ticket).catch((err) =>
                handleSyncError('ticket_create_sync', err, 'Ticket saved locally — cloud sync failed.'),
              );
            }
            flashToast(`Support ticket ${ticket.ticketNumber} created!`);
          }}
        />
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--pb-border)] py-10 px-4 sm:px-8 text-xs text-[var(--pb-ink-muted)]">
        <div className="mx-auto max-w-[1380px] space-y-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 text-center md:text-left">
            <div className="space-y-1.5">
              <p className="pb-font-display font-bold text-sm text-[var(--pb-ink)]">
                Planet Bloom · Crafted for indoor jungles across India
              </p>
              <p className="font-medium text-[var(--pb-ink)]/85">
                Nursery Address: {SITE_CONFIG.address}
              </p>
              <p className="flex flex-wrap items-center justify-center md:justify-start gap-x-3 gap-y-1">
                <a
                  href={SITE_CONFIG.siteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold text-[var(--pb-ink)] hover:text-forest-700 dark:hover:text-lime-neon rounded"
                >
                  plant-bloom.sohanjana2013.workers.dev
                </a>
                {SITE_CONFIG.phoneE164 && (
                  <a
                    href={`tel:${SITE_CONFIG.phoneE164}`}
                    className="underline font-semibold text-[var(--pb-ink)] hover:text-forest-700 dark:hover:text-lime-neon rounded"
                  >
                    {SITE_CONFIG.phoneDisplay || SITE_CONFIG.phoneE164}
                  </a>
                )}
                {SITE_CONFIG.email && (
                  <a
                    href={`mailto:${SITE_CONFIG.email}`}
                    className="underline font-semibold text-[var(--pb-ink)] hover:text-forest-700 dark:hover:text-lime-neon rounded"
                  >
                    {SITE_CONFIG.email}
                  </a>
                )}
              </p>
            </div>

            <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center md:justify-end gap-x-5 gap-y-2 font-semibold text-[var(--pb-ink)]">
              <button type="button" onClick={() => handleNavigate('hero')} className="hover:text-forest-700 dark:hover:text-lime-neon cursor-pointer">
                Simulator
              </button>
              <button type="button" onClick={() => handleNavigate('shop')} className="hover:text-forest-700 dark:hover:text-lime-neon cursor-pointer">
                Shop
              </button>
              <button type="button" onClick={() => handleNavigate('care')} className="hover:text-forest-700 dark:hover:text-lime-neon cursor-pointer">
                Care Hub
              </button>
              <button type="button" onClick={() => handleNavigate('doctor')} className="hover:text-forest-700 dark:hover:text-lime-neon cursor-pointer">
                Plant Doctor
              </button>
              <button type="button" onClick={() => handleNavigate('about')} className="hover:text-forest-700 dark:hover:text-lime-neon cursor-pointer">
                About
              </button>
              <button type="button" onClick={() => handleNavigate('feedback')} className="hover:text-forest-700 dark:hover:text-lime-neon cursor-pointer">
                Support &amp; FAQ
              </button>
              <button type="button" onClick={() => setPrivacyOpen(true)} className="underline hover:text-forest-700 dark:hover:text-lime-neon cursor-pointer">
                Privacy Policy
              </button>
              <Button
                variant="secondary"
                size="sm"
                label="↑ Top"
                onClick={() => {
                  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                  window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
                }}
              />
            </nav>
          </div>

          <div className="pt-4 border-t border-[var(--pb-border)] flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
            <p className="text-xs text-[var(--pb-ink-muted)]">
              © {new Date().getFullYear()} {SITE_CONFIG.brand}. All rights reserved.
            </p>
            <p className="text-xs text-[var(--pb-ink-muted)]">
              Last updated: {SITE_CONFIG.lastUpdated} · Prices in INR ·{' '}
              {firebaseUser ? 'Synced to cloud account' : 'Sign in for cloud sync'}
            </p>
          </div>
        </div>
      </footer>

      {/* Product Detail Modal */}
      {inspectedPlant && (
        <ProductModal
          plant={inspectedPlant}
          isNight={isNight}
          wishlisted={wishlist.includes(inspectedPlant.id)}
          currentUid={firebaseUser?.uid ?? null}
          userName={user?.name || firebaseUser?.displayName || ''}
          userCity={user?.city || ''}
          isCloudSignedIn={Boolean(firebaseUser)}
          isEmailVerified={Boolean(firebaseUser?.emailVerified)}
          isAdmin={isAdmin}
          onOpenAuth={(tab) => {
            setInspectedPlant(null);
            setAuthModalTab(tab || 'login');
            setAuthModalOpen(true);
          }}
          onFlash={flashToast}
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
            if (updated) {
              void syncCartItem(firebaseUser.uid, updated).catch((err) =>
                handleSyncError('cart_qty_sync', err, 'Updated locally — cloud cart sync failed.'),
              );
            } else {
              void deleteCartItem(firebaseUser.uid, plantId, potStyle).catch((err) =>
                handleSyncError('cart_del_sync', err, 'Removed locally — cloud delete failed.'),
              );
            }
          }
        }}
        onRemoveItem={(plantId, potStyle) => {
          setCart((prev) => prev.filter((i) => !(i.plantId === plantId && i.potStyle === potStyle)));
          if (firebaseUser) {
            void deleteCartItem(firebaseUser.uid, plantId, potStyle).catch((err) =>
              handleSyncError('cart_del_sync', err, 'Removed locally — cloud delete failed.'),
            );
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
            void deleteCartItem(firebaseUser.uid, item.plantId, item.potStyle).catch((err) =>
              handleSyncError('save_later_del_sync', err),
            );
            void syncSavedItem(firebaseUser.uid, { plantId: item.plantId, potStyle: item.potStyle }).catch((err) =>
              handleSyncError('save_later_add_sync', err, 'Saved locally — cloud sync failed.'),
            );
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
            void deleteSavedItem(firebaseUser.uid, sItem.plantId, sItem.potStyle).catch((err) =>
              handleSyncError('saved_del_sync', err),
            );
          }
        }}
        onRemoveSaved={(sItem) => {
          setSaved((prev) =>
            prev.filter((s) => !(s.plantId === sItem.plantId && s.potStyle === sItem.potStyle)),
          );
          if (firebaseUser) {
            void deleteSavedItem(firebaseUser.uid, sItem.plantId, sItem.potStyle).catch((err) =>
              handleSyncError('saved_del_sync', err),
            );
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
            void placeOrderCloud(firebaseUser.uid, enriched, itemsSummary, previousCart).catch((err) =>
              handleSyncError('order_cloud_sync', err, 'Order saved locally — cloud sync failed. Check connection.'),
            );
            void syncNotificationCloud(firebaseUser.uid, notif).catch((err) =>
              handleSyncError('order_notif_sync', err),
            );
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
            await syncAddressCloud(firebaseUser.uid, nextAddr, isNew).catch((err) =>
              handleSyncError('address_save_sync', err, 'Address saved locally — cloud sync failed.'),
            );
            for (const prevDef of affectedPrevDefaults) {
              await syncAddressCloud(firebaseUser.uid, prevDef, false).catch((err) =>
                handleSyncError('address_default_reset_sync', err),
              );
            }
          }
          flashToast(isNew ? 'Address saved!' : 'Address updated!');
        }}
        onDeleteAddress={async (id) => {
          setAddresses((prev) => prev.filter((a) => a.id !== id));
          if (firebaseUser?.emailVerified) {
            await deleteAddressCloud(firebaseUser.uid, id).catch((err) =>
              handleSyncError('address_delete_sync', err, 'Deleted locally — cloud delete failed.'),
            );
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
              await syncAddressCloud(firebaseUser.uid, a, false).catch((err) =>
                handleSyncError('address_default_sync', err, 'Default updated locally — cloud sync failed.'),
              );
            }
          }
          flashToast('Default checkout address updated!');
        }}
        onMarkNotificationRead={async (id) => {
          setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
          if (firebaseUser?.emailVerified) {
            await markNotificationReadCloud(firebaseUser.uid, id).catch((err) =>
              handleSyncError('notif_read_sync', err),
            );
          }
        }}
        onClearNotifications={async () => {
          const prevIds = notifications.map((n) => n.id);
          setNotifications([]);
          if (firebaseUser?.emailVerified) {
            for (const nid of prevIds) {
              await deleteNotificationCloud(firebaseUser.uid, nid).catch((err) =>
                handleSyncError('notif_clear_sync', err),
              );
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
      <InvoiceModal
        order={invoiceOrder}
        onClose={() => setInvoiceOrder(null)}
        onEmailOrder={(ord) => {
          setInvoiceOrder(null);
          setGmailPreset({
            to: firebaseUser?.email || user?.email || '',
            subject: `Planet Bloom Order Receipt · ${ord.id}`,
            body: [
              `Hello ${ord.address.fullName},`,
              '',
              `Thank you for adopting plants from Planet Bloom!`,
              `Order ID: ${ord.id}`,
              `Items: ${ord.itemsSummary || `${ord.itemsCount ?? ord.items.length} item(s)`}`,
              `Grand Total: ₹${ord.total} (${ord.paymentMethod})`,
              `Shipping To: ${ord.address.street}, ${ord.address.city} - ${ord.address.pincode}`,
              '',
              `Warm regards,`,
              `Planet Bloom · QQQP+78F Raghurampur, West Bengal`,
            ].join('\n'),
            category: 'order_receipt',
          });
          setGmailOpen(true);
        }}
      />

      {/* Gmail Workspace & Botanical Care Journal Drawer */}
      <GmailWorkspaceDrawer
        open={gmailOpen}
        onClose={() => setGmailOpen(false)}
        composePreset={gmailPreset}
        onClearPreset={() => setGmailPreset(null)}
        onFlash={flashToast}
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

      {/* Floating Help Chat, Back-to-Top, Floating Contact & Cookie Consent */}
      <FloatingContactMenu onJumpToSupport={() => handleNavigate('feedback')} />
      <BackToTopButton />
      <ChatHelper />
      <CookieConsentBanner onOpenPrivacy={() => setPrivacyOpen(true)} />
      <PrivacyPolicyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />

      {/* Separate Slide-Out Hamburger Navigation Menu */}
      <HamburgerMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        isNight={isNight}
        onToggleTheme={() => setIsNight((n) => !n)}
        cartCount={cartCount}
        wishlistCount={wishlist.length}
        dueReminders={dueReminders}
        unreadNotifications={notifications.filter((n) => !n.read).length}
        user={user}
        isSignedIn={Boolean(firebaseUser)}
        isAdmin={isAdmin}
        onOpenAuth={() => {
          setAuthModalTab('login');
          setAuthModalOpen(true);
        }}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenAdmin={() => setAdminOpen(true)}
        onOpenCart={() => setCartOpen(true)}
        onOpenProducts={() => {
          setActiveCategory('All');
          handleNavigate('shop');
        }}
        onOpenSale={() => {
          setActiveCategory('Seasonal Offers');
          handleNavigate('shop');
        }}
        onNavigate={handleNavigate}
        onFocusSearch={handleFocusSearch}
        onOpenWindow={handleOpenWindow}
        onOpenGmail={() => setGmailOpen(true)}
      />

      {/* Retro 90s × Gen Z Fixed Bottom Taskbar */}
      <RetroTaskbar
        isNight={isNight}
        onToggleTheme={() => setIsNight((n) => !n)}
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
      />

      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[145] max-w-[calc(100vw-24px)] px-4 py-2 rounded-xl bg-[var(--color-background-inverted)] text-[var(--color-on-accent)] text-xs font-bold shadow-2xl text-center whitespace-normal break-words"
        >
          {toast}
        </div>
      )}
        </div>
      </LayerProvider>
    </Theme>
  );
}
