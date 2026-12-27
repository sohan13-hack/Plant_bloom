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
  isRemote?: boolean;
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
  unitPrice: number;
}

export interface SavedItem {
  plantId: string;
  potStyle: PotStyle;
}

export interface Order {
  id: string;
  userId?: string;
  createdAt: string;
  items: CartItem[];
  itemsCount?: number;
  itemsSummary?: string;
  total: number;
  discount: number;
  couponCode: string | null;
  address: {
    fullName: string;
    phone: string;
    pincode: string;
    city: string;
    street: string;
  };
  paymentMethod: 'UPI' | 'Card' | 'COD';
  stage: number; // 0: Seed Planted, 1: Sprouting, 2: Packed with Moss, 3: Out for Delivery, 4: Bloomed at Door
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
  category: string;
  message: string;
  createdAt: string;
  status: string;
}

export interface ReturnRequest {
  id: string;
  userId?: string;
  orderCode: string;
  reason: 'Damaged Plant' | 'Wrong Item' | 'Delayed Delivery' | 'Changed Mind' | 'Other';
  details: string;
  status: 'Requested' | 'Approved' | 'Refunded' | 'Rejected';
  createdAt: string;
}

export interface CatalogOverride {
  plantId: string;
  stock: number;
  price: number;
  active: boolean;
  updatedAt?: string;
}

export interface DemoUser {
  name: string;
  email: string;
  city: string;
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
