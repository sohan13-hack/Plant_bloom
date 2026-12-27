export type PlantCategory =
  | 'Trending Plants'
  | 'Orchard & Palms'
  | 'Rare & Exotic'
  | 'Indoor Jungle'
  | 'Air Purifiers'
  | 'Medicinal Herbs'
  | 'Succulents'
  | 'Flowering Plants'
  | 'Seasonal Offers';

export type SunlightLevel = 'Low' | 'Indirect' | 'Bright' | 'Full Sun';
export type WateringLevel = 'Low' | 'Moderate' | 'Frequent';
export type RoomType = 'Living Room' | 'Bedroom' | 'Desk' | 'Balcony' | 'Kitchen';
export type PlantSize = 'Small' | 'Medium' | 'Large';
export type PaymentMethod = 'UPI' | 'Card' | 'NetBanking' | 'Wallet' | 'COD';

export type BotanicalArtKey =
  | 'monstera'
  | 'pink_princess'
  | 'snake'
  | 'fiddle'
  | 'pothos'
  | 'calathea'
  | 'fern'
  | 'aloe'
  | 'cactus'
  | 'jade'
  | 'echeveria'
  | 'orchid'
  | 'peace_lily'
  | 'tulsi'
  | 'rosemary'
  | 'mint'
  | 'bonsai'
  | 'bird_paradise'
  | 'anthurium'
  | 'rubber'
  | 'zz'
  | 'string_pearls'
  | 'lavender'
  | 'bamboo'
  | 'hibiscus'
  | 'jasmine'
  | 'alocasia'
  | 'marigold'
  | 'palm_supari'
  | 'coconut'
  | 'mango'
  | 'lemon'
  | 'guava';

export interface PlantReview {
  id: string;
  authorId?: string;
  author: string;
  city: string;
  rating: number;
  date: string;
  comment: string;
  photoUrl?: string;
  isRemote?: boolean;
}

export interface PlantQuestion {
  id: number;
  plantId: string;
  authorName: string;
  question: string;
  answer: string | null;
  answeredBy: string | null;
  createdAt: string;
  answeredAt: string | null;
}

export interface Plant {
  id: string;
  name: string;
  scientificName: string;
  category: PlantCategory;
  tags: string[];
  regionId: string;
  origin: string;
  price: number;
  originalPrice: number;
  discountPct: number;
  rating: number;
  reviewsCount: number;
  stock: number;
  sunlight: SunlightLevel;
  watering: WateringLevel;
  waterEveryDays: number;
  petSafe: boolean;
  roomTypes: RoomType[];
  soil: string;
  fertilizer: string;
  tempRange: string;
  difficulty: 'Beginner' | 'Easy' | 'Intermediate';
  hasFlowers: boolean;
  funFact: string;
  description: string;
  imageUrl?: string;
  galleryImages?: string[];
  careVideoTip?: string;
  isCombo?: boolean;
  hsnCode?: string;
  gstRatePct?: number;
  active?: boolean;
  artKey: BotanicalArtKey;
  palette: {
    bg: string;
    bgDark: string;
    leaf: string;
    leafDark: string;
    accent: string;
    pot: string;
  };
  reviews: PlantReview[];
}

export interface SlideItem {
  id: string;
  title: string;
  category: PlantCategory;
  tagline: string;
  description: string;
  accentColor: string;
  surfaceLight: string;
  surfaceDark: string;
  textLight: string;
  textDark: string;
  animationStyle: 'float' | 'tilt' | 'rise' | 'drift' | 'zoom';
  featuredPlantIds: string[];
  heroImage?: string;
  offerCode?: string;
}

export type PotStyle = 'Terracotta' | 'Cream Ceramic' | 'Lavender Stone' | 'Forest Matte';

export interface CartItem {
  plantId: string;
  quantity: number;
  potStyle: PotStyle;
  plantSize?: PlantSize;
  unitPrice: number;
}

export interface SavedItem {
  plantId: string;
  potStyle: PotStyle;
  plantSize?: PlantSize;
}

export interface Order {
  id: string;
  userId?: string;
  createdAt: string;
  items: CartItem[];
  itemsCount?: number;
  itemsSummary?: string;
  subtotal?: number;
  deliveryFee?: number;
  gstPotAmount?: number;
  total: number;
  discount: number;
  couponCode: string | null;
  address: {
    fullName: string;
    phone: string;
    pincode: string;
    city: string;
    stateName?: string;
    street: string;
  };
  customerEmail?: string;
  isGuest?: boolean;
  guestTrackingToken?: string;
  giftWrap?: boolean;
  giftNote?: string;
  hidePriceOnInvoice?: boolean;
  paymentMethod: PaymentMethod;
  paymentStatus?: 'pending' | 'paid' | 'cod_due' | 'refunded' | 'failed';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  status?: 'Confirmed' | 'Cancelled' | 'Returned' | 'Refunded';
  cancelReason?: string;
  stage: number; // 0..4 (Bloomed), 99 = Cancelled
}

export interface GardenPlant {
  id: string;
  plantId: string;
  nickname: string;
  room: RoomType;
  addedAt: string;
  lastWateredAt: string;
  waterEveryDays: number;
  health: 'Thriving' | 'Happy' | 'Thirsty' | 'Needs Care';
  notes: string;
}

export interface CareReminder {
  id: string;
  gardenPlantId: string;
  plantName: string;
  dueLabel: string;
  done: boolean;
  type: 'Water' | 'Mist' | 'Fertilise' | 'Rotate';
}

export interface DiagnosisEntry {
  id: string;
  label: string;
  chipLabel: string;
  keywords: string[];
  severity: 'Mild' | 'Moderate' | 'Urgent';
  summary: string;
  causes: string[];
  remedies: string[];
  prevention: string[];
  recommendedPlantIds: string[];
  doctorQuote: string;
}

export interface FeedbackEntry {
  id: string;
  rating: number;
  reaction: string;
  comment: string;
  createdAt: string;
}

export interface QueryTicket {
  id?: string;
  userId?: string;
  ticketNumber: string;
  name: string;
  email: string;
  phone?: string;
  orderCode?: string;
  category: string;
  message: string;
  createdAt: string;
  status: string;
}

export interface ReturnRequest {
  id: string;
  userId?: string;
  orderCode: string;
  resolutionType?: 'Replacement' | 'Refund';
  reason: 'Damaged Plant' | 'Wrong Item' | 'Delayed Delivery' | 'Changed Mind' | 'Other';
  details: string;
  photoUrl?: string;
  status: 'Requested' | 'Approved' | 'Replaced' | 'Refunded' | 'Rejected';
  createdAt: string;
}

export interface CatalogOverride {
  plantId: string;
  stock: number;
  price: number;
  active: boolean;
  updatedAt?: string;
}

export interface StoreCoupon {
  code: string;
  desc: string;
  type: 'percent' | 'flat';
  value: number;
  minCart: number;
  active: boolean;
}

export interface StoreBanner {
  slug: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  accentHex: string;
  active: boolean;
}

export interface StaffMember {
  email: string;
  role: 'owner' | 'manager' | 'support';
  addedByEmail: string;
  active: boolean;
  createdAt?: string;
}

export interface AdminActivityLog {
  id: number;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface NotificationConsentState {
  emailUpdates: boolean;
  smsUpdates: boolean;
  whatsappUpdates: boolean;
}

export interface DemoUser {
  name: string;
  email: string;
  city: string;
  phone?: string;
  photoUrl?: string;
}

export interface SavedAddress {
  id: string;
  label: 'Home' | 'Work' | 'Other';
  fullName: string;
  phone: string;
  pincode: string;
  city: string;
  street: string;
  isDefault: boolean;
  updatedAt?: string;
}

export interface UserNotification {
  id: string;
  title: string;
  body: string;
  type: 'order' | 'care' | 'promo' | 'account';
  read: boolean;
  createdAt: string;
}

export type WindowId = 'wishlist' | 'orders' | 'minigame' | 'stickers';

export interface WindowState {
  id: WindowId;
  title: string;
  isOpen: boolean;
  minimized: boolean;
  x: number;
  y: number;
  z: number;
}
