import { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CareReminder,
  CartItem,
  CatalogOverride,
  DemoUser,
  FeedbackEntry,
  GardenPlant,
  Order,
  PlantReview,
  PotStyle,
  QueryTicket,
  ReturnRequest,
  RoomType,
  SavedAddress,
  SavedItem,
  UserNotification,
} from '../types';

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
const ID_PATTERN = /[^a-zA-Z0-9_-]/g;
const CODE_PATTERN = /[^A-Z0-9-]/g;

const POT_STYLES: readonly PotStyle[] = [
  'Terracotta',
  'Cream Ceramic',
  'Lavender Stone',
  'Forest Matte',
];
const ROOM_TYPES: readonly RoomType[] = [
  'Living Room',
  'Bedroom',
  'Desk',
  'Balcony',
  'Kitchen',
];
const HEALTH_VALUES = ['Thriving', 'Happy', 'Thirsty', 'Needs Care'] as const;
const REMINDER_TYPES = ['Water', 'Mist', 'Fertilise', 'Rotate'] as const;
const REACTIONS = ['Wilted', 'Sprouting', 'Leafy', 'Budding', 'Blooming'] as const;
const PAYMENTS = ['UPI', 'Card', 'NetBanking', 'Wallet', 'COD'] as const;
const ADDRESS_LABELS = ['Home', 'Work', 'Other'] as const;
const NOTIF_TYPES = ['order', 'care', 'promo', 'account'] as const;

export const generateShortCode = (prefix = 'PB', length = 8): string => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = (Date.now() + i * 31) % 256;
  }
  const suffix = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  return `${prefix}-${suffix}`;
};

const safeHttpsPhoto = (raw: unknown): string => {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return '';
  return trimmed.startsWith('https://') || trimmed.startsWith('/uploads/') ? trimmed : '';
};

const sanitizeId = (raw: string, maxLen = 128): string => {
  const cleaned = raw.replace(ID_PATTERN, '_').slice(0, maxLen);
  return cleaned || `id_${Date.now()}`;
};

const sanitizeCode = (raw: string, maxLen = 32): string => {
  const cleaned = raw.toUpperCase().replace(CODE_PATTERN, '-').slice(0, maxLen);
  return cleaned.length >= 3 ? cleaned : `PB-${Date.now().toString().slice(-6)}`;
};

const clampStr = (raw: string, minLen: number, maxLen: number, fallback: string): string => {
  const trimmed = (raw ?? '').trim().slice(0, maxLen);
  return trimmed.length >= minLen ? trimmed : fallback.slice(0, maxLen);
};

const clampInt = (raw: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, Math.round(Number.isFinite(raw) ? raw : min)));

const clampNum = (raw: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, Number.isFinite(raw) ? raw : min));

const pickEnum = <T extends string>(val: string, allowed: readonly T[], fallback: T): T =>
  (allowed as readonly string[]).includes(val) ? (val as T) : fallback;

const toIsoDate = (val: unknown): string => {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val.length > 0) return val;
  return new Date().toISOString();
};

export const makeCartDocId = (plantId: string, potStyle: string, plantSize?: string): string => {
  const sizeSuffix = plantSize && plantSize !== 'Medium' ? `__${plantSize.toLowerCase()}` : '';
  return sanitizeId(`${plantId}__${potStyle.toLowerCase().replace(/\s+/g, '_')}${sizeSuffix}`, 128);
};

export interface CloudUserBundle {
  profile: DemoUser | null;
  cart: CartItem[];
  saved: SavedItem[];
  wishlist: string[];
  garden: GardenPlant[];
  reminders: CareReminder[];
  orders: Order[];
  tickets: QueryTicket[];
  addresses: SavedAddress[];
  notifications: UserNotification[];
  isNewAccount: boolean;
}

export async function upsertUserProfile(user: User, city = 'Raghurampur, West Bengal'): Promise<DemoUser> {
  const path = `users/${user.uid}/private/profile`;
  try {
    const ref = doc(db, 'users', user.uid, 'private', 'profile');
    const snap = await getDoc(ref);
    const displayName = clampStr(user.displayName || 'Plant Lover', 1, 80, 'Plant Lover');
    const email = clampStr(user.email || 'user@planetbloom.in', 3, 120, 'user@planetbloom.in');
    const safeCity = clampStr(city, 1, 120, 'Raghurampur, West Bengal');
    const photoUrl = safeHttpsPhoto(user.photoURL || '');

    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        city: safeCity,
        photoUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { name: displayName, email, city: safeCity, photoUrl };
    }

    const existing = snap.data();
    const nextCity = clampStr(String(existing.city || safeCity), 1, 120, safeCity);
    const nextPhoto = safeHttpsPhoto(existing.photoUrl ?? photoUrl);
    const nextName = clampStr(String(existing.displayName || displayName), 1, 80, displayName);
    if (existing.email !== email) {
      await updateDoc(ref, {
        displayName: nextName,
        email,
        city: nextCity,
        photoUrl: nextPhoto,
        updatedAt: serverTimestamp(),
      });
    }
    return { name: nextName, email, city: nextCity, photoUrl: nextPhoto };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserProfileDetails(
  uid: string,
  details: { displayName: string; email: string; city: string; photoUrl: string },
): Promise<void> {
  const path = `users/${uid}/private/profile`;
  try {
    const ref = doc(db, 'users', uid, 'private', 'profile');
    await updateDoc(ref, {
      displayName: clampStr(details.displayName, 1, 80, 'Plant Lover'),
      email: clampStr(details.email, 3, 120, 'user@planetbloom.in'),
      city: clampStr(details.city, 1, 120, 'Raghurampur, West Bengal'),
      photoUrl: safeHttpsPhoto(details.photoUrl),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadUserCloudData(uid: string): Promise<CloudUserBundle> {
  const userScope = where('userId', '==', uid);
  const fetchList = async (sub: string) => {
    const path = `users/${uid}/${sub}`;
    try {
      const q = query(collection(db, 'users', uid, sub), userScope, limit(50));
      return await getDocs(q);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  const [
    profileSnap,
    cartSnap,
    savedSnap,
    wishSnap,
    gardenSnap,
    remSnap,
    orderSnap,
    ticketSnap,
    addrSnap,
    notifSnap,
  ] = await Promise.all([
    getDoc(doc(db, 'users', uid, 'private', 'profile')).catch(() => null),
    fetchList('cartItems'),
    fetchList('savedItems'),
    fetchList('wishlist'),
    fetchList('garden'),
    fetchList('reminders'),
    fetchList('orders'),
    fetchList('tickets'),
    fetchList('addresses'),
    fetchList('notifications'),
  ]);

  const profileData = profileSnap && profileSnap.exists() ? profileSnap.data() : null;
  const profile: DemoUser | null = profileData
    ? {
        name: String(profileData.displayName || 'Plant Lover'),
        email: String(profileData.email || ''),
        city: String(profileData.city || 'Raghurampur, West Bengal'),
        photoUrl: safeHttpsPhoto(profileData.photoUrl),
      }
    : null;

  const cart: CartItem[] = cartSnap.docs.map((d) => {
    const data = d.data();
    return {
      plantId: String(data.plantId),
      potStyle: pickEnum(String(data.potStyle), POT_STYLES, 'Terracotta'),
      quantity: Number(data.quantity) || 1,
      unitPrice: Number(data.unitPrice) || 1,
    };
  });

  const saved: SavedItem[] = savedSnap.docs.map((d) => {
    const data = d.data();
    return {
      plantId: String(data.plantId),
      potStyle: pickEnum(String(data.potStyle), POT_STYLES, 'Terracotta'),
    };
  });

  const wishlist: string[] = wishSnap.docs.map((d) => String(d.data().plantId));

  const garden: GardenPlant[] = gardenSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      plantId: String(data.plantId),
      nickname: String(data.nickname),
      room: pickEnum(String(data.room), ROOM_TYPES, 'Living Room'),
      addedAt: String(data.addedAt),
      lastWateredAt: String(data.lastWateredAt),
      waterEveryDays: Number(data.waterEveryDays) || 7,
      health: pickEnum(String(data.health), HEALTH_VALUES, 'Happy'),
      notes: String(data.notes ?? ''),
    };
  });

  const reminders: CareReminder[] = remSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      gardenPlantId: String(data.gardenPlantId),
      plantName: String(data.plantName),
      dueLabel: String(data.dueLabel),
      done: Boolean(data.done),
      type: pickEnum(String(data.type), REMINDER_TYPES, 'Water'),
    };
  });

  const orders: Order[] = orderSnap.docs
    .map((d) => {
      const data = d.data();
      const addr = (data.address ?? {}) as Record<string, unknown>;
      return {
        id: String(data.orderCode || d.id),
        createdAt: toIsoDate(data.createdAt),
        items: [],
        itemsCount: Number(data.itemsCount) || 1,
        itemsSummary: String(data.itemsSummary || ''),
        total: Number(data.total) || 0,
        discount: Number(data.discount) || 0,
        couponCode: data.couponCode ? String(data.couponCode) : null,
        address: {
          fullName: String(addr.fullName ?? ''),
          phone: String(addr.phone ?? ''),
          pincode: String(addr.pincode ?? '721101'),
          city: String(addr.city ?? 'Raghurampur, West Bengal'),
          street: String(addr.street ?? 'QQQP+78F Raghurampur, West Bengal'),
        },
        paymentMethod: pickEnum(String(data.paymentMethod), PAYMENTS, 'UPI'),
        stage: clampInt(Number(data.stage ?? 0), 0, 4),
      } as Order & { itemsCount?: number; itemsSummary?: string };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const tickets: QueryTicket[] = ticketSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        ticketNumber: String(data.ticketNumber || d.id),
        name: String(data.name ?? ''),
        email: String(data.email ?? ''),
        category: String(data.category ?? 'Plant Care Help'),
        message: String(data.message ?? ''),
        createdAt: new Date(toIsoDate(data.createdAt)).toLocaleDateString('en-IN'),
        status: String(data.status ?? 'Open'),
      };
    });

  const addresses: SavedAddress[] = addrSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      label: pickEnum(String(data.label), ADDRESS_LABELS, 'Home'),
      fullName: String(data.fullName ?? ''),
      phone: String(data.phone ?? ''),
      pincode: String(data.pincode ?? '721101'),
      city: String(data.city ?? ''),
      street: String(data.street ?? ''),
      isDefault: Boolean(data.isDefault),
      updatedAt: toIsoDate(data.updatedAt),
    };
  });

  const notifications: UserNotification[] = notifSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title ?? ''),
        body: String(data.body ?? ''),
        type: pickEnum(String(data.type), NOTIF_TYPES, 'account'),
        read: Boolean(data.read),
        createdAt: toIsoDate(data.createdAt),
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const isNewAccount =
    cart.length === 0 &&
    saved.length === 0 &&
    wishlist.length === 0 &&
    garden.length === 0 &&
    orders.length === 0 &&
    addresses.length === 0;

  return {
    profile,
    cart,
    saved,
    wishlist,
    garden,
    reminders,
    orders,
    tickets,
    addresses,
    notifications,
    isNewAccount,
  };
}

export async function syncCartItem(uid: string, item: CartItem): Promise<void> {
  const docId = makeCartDocId(item.plantId, item.potStyle, item.plantSize);
  const path = `users/${uid}/cartItems/${docId}`;
  try {
    const ref = doc(db, 'users', uid, 'cartItems', docId);
    await setDoc(ref, {
      userId: uid,
      plantId: sanitizeId(item.plantId, 64),
      potStyle: pickEnum(item.potStyle, POT_STYLES, 'Terracotta'),
      quantity: clampInt(item.quantity, 1, 50),
      unitPrice: clampNum(item.unitPrice, 1, 100000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCartItem(uid: string, plantId: string, potStyle: string, plantSize?: string): Promise<void> {
  const docId = makeCartDocId(plantId, potStyle, plantSize);
  const path = `users/${uid}/cartItems/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cartItems', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncSavedItem(uid: string, item: SavedItem): Promise<void> {
  const docId = makeCartDocId(item.plantId, item.potStyle);
  const path = `users/${uid}/savedItems/${docId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'savedItems', docId), {
      userId: uid,
      plantId: sanitizeId(item.plantId, 64),
      potStyle: pickEnum(item.potStyle, POT_STYLES, 'Terracotta'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSavedItem(uid: string, plantId: string, potStyle: string): Promise<void> {
  const docId = makeCartDocId(plantId, potStyle);
  const path = `users/${uid}/savedItems/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedItems', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addWishlistCloud(uid: string, plantId: string): Promise<void> {
  const id = sanitizeId(plantId, 64);
  const path = `users/${uid}/wishlist/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'wishlist', id), {
      userId: uid,
      plantId: id,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeWishlistCloud(uid: string, plantId: string): Promise<void> {
  const id = sanitizeId(plantId, 64);
  const path = `users/${uid}/wishlist/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'wishlist', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncGardenPlant(uid: string, gp: GardenPlant): Promise<void> {
  const id = sanitizeId(gp.id, 128);
  const path = `users/${uid}/garden/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'garden', id), {
      userId: uid,
      plantId: sanitizeId(gp.plantId, 64),
      nickname: clampStr(gp.nickname, 1, 80, 'My Plant'),
      room: pickEnum(gp.room, ROOM_TYPES, 'Living Room'),
      addedAt: clampStr(gp.addedAt, 1, 40, new Date().toISOString()),
      lastWateredAt: clampStr(gp.lastWateredAt, 1, 40, new Date().toISOString()),
      waterEveryDays: clampInt(gp.waterEveryDays, 1, 90),
      health: pickEnum(gp.health, HEALTH_VALUES, 'Happy'),
      notes: clampStr(gp.notes, 0, 300, ''),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateGardenPlantWatered(
  uid: string,
  gpId: string,
  isoDate: string,
): Promise<void> {
  const id = sanitizeId(gpId, 128);
  const path = `users/${uid}/garden/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'garden', id), {
      lastWateredAt: clampStr(isoDate, 1, 40, new Date().toISOString()),
      health: 'Thriving',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGardenPlantCloud(uid: string, gpId: string): Promise<void> {
  const id = sanitizeId(gpId, 128);
  const path = `users/${uid}/garden/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'garden', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncReminder(uid: string, rem: CareReminder): Promise<void> {
  const id = sanitizeId(rem.id, 128);
  const path = `users/${uid}/reminders/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'reminders', id), {
      userId: uid,
      gardenPlantId: sanitizeId(rem.gardenPlantId, 64),
      plantName: clampStr(rem.plantName, 1, 80, 'Plant'),
      dueLabel: clampStr(rem.dueLabel, 1, 80, 'Soon'),
      done: Boolean(rem.done),
      type: pickEnum(rem.type, REMINDER_TYPES, 'Water'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleReminderCloud(
  uid: string,
  remId: string,
  done: boolean,
): Promise<void> {
  const id = sanitizeId(remId, 128);
  const path = `users/${uid}/reminders/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'reminders', id), {
      done: Boolean(done),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateReminderCycleCloud(
  uid: string,
  remId: string,
  dueLabel: string,
  done: boolean,
): Promise<void> {
  const id = sanitizeId(remId, 128);
  const path = `users/${uid}/reminders/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'reminders', id), {
      dueLabel: clampStr(dueLabel, 1, 80, 'Next cycle'),
      done: Boolean(done),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReminderCloud(uid: string, remId: string): Promise<void> {
  const id = sanitizeId(remId, 128);
  const path = `users/${uid}/reminders/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'reminders', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function placeOrderCloud(
  uid: string,
  order: Order,
  itemSummaryText: string,
  cartItemsToDelete: CartItem[],
): Promise<void> {
  const orderId = sanitizeId(order.id, 128);
  const path = `users/${uid}/orders/${orderId}`;
  try {
    const batch = writeBatch(db);
    const orderRef = doc(db, 'users', uid, 'orders', orderId);
    const pincodeDigits = order.address.pincode.replace(/\D/g, '').padEnd(6, '0').slice(0, 6);

    batch.set(orderRef, {
      userId: uid,
      orderCode: sanitizeCode(order.id, 32),
      total: clampNum(order.total, 0, 500000),
      discount: clampNum(order.discount, 0, 500000),
      couponCode: clampStr(order.couponCode || '', 0, 32, ''),
      paymentMethod: pickEnum(order.paymentMethod, PAYMENTS, 'UPI'),
      stage: 0,
      itemsCount: clampInt(
        order.items.reduce((s, i) => s + i.quantity, 0),
        1,
        100,
      ),
      itemsSummary: clampStr(itemSummaryText, 1, 400, 'Planet Bloom order'),
      address: {
        fullName: clampStr(order.address.fullName, 1, 80, 'Customer'),
        phone: clampStr(order.address.phone, 6, 20, '9876543210'),
        pincode: pincodeDigits,
        city: clampStr(order.address.city, 1, 100, 'Raghurampur, West Bengal'),
        street: clampStr(order.address.street, 1, 200, 'QQQP+78F Raghurampur, West Bengal'),
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const item of order.items.slice(0, 25)) {
      const itemId = makeCartDocId(item.plantId, item.potStyle);
      const itemRef = doc(db, 'users', uid, 'orders', orderId, 'items', itemId);
      batch.set(itemRef, {
        userId: uid,
        orderId,
        plantId: sanitizeId(item.plantId, 64),
        potStyle: pickEnum(item.potStyle, POT_STYLES, 'Terracotta'),
        quantity: clampInt(item.quantity, 1, 50),
        unitPrice: clampNum(item.unitPrice, 1, 100000),
      });
    }

    for (const ci of cartItemsToDelete.slice(0, 25)) {
      const cid = makeCartDocId(ci.plantId, ci.potStyle);
      batch.delete(doc(db, 'users', uid, 'cartItems', cid));
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function advanceOrderStageCloud(
  uid: string,
  orderId: string,
  currentStage: number,
): Promise<void> {
  if (currentStage >= 4) return;
  const id = sanitizeId(orderId, 128);
  const path = `users/${uid}/orders/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'orders', id), {
      stage: clampInt(currentStage + 1, 1, 4),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createTicketCloud(uid: string, ticket: QueryTicket): Promise<void> {
  const id = sanitizeId(ticket.ticketNumber, 128);
  const path = `users/${uid}/tickets/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'tickets', id), {
      userId: uid,
      ticketNumber: sanitizeCode(ticket.ticketNumber, 32),
      name: clampStr(ticket.name, 1, 80, 'Customer'),
      email: clampStr(ticket.email, 3, 120, 'user@planetbloom.in'),
      category: clampStr(ticket.category, 1, 60, 'Plant Care Help'),
      message: clampStr(ticket.message, 1, 1000, 'Plant query'),
      status: 'Open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadPublicFeedback(): Promise<FeedbackEntry[]> {
  const path = 'feedback';
  try {
    const q = query(
      collection(db, path),
      where('rating', '>=', 1),
      where('rating', '<=', 5),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          rating: Number(data.rating) || 5,
          reaction: String(data.reaction || 'Blooming'),
          comment: String(data.comment || ''),
          createdAt: toIsoDate(data.createdAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((entry) => ({
        ...entry,
        createdAt: new Date(entry.createdAt).toLocaleDateString('en-IN'),
      }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createFeedbackCloud(
  uid: string,
  authorName: string,
  entry: FeedbackEntry,
): Promise<void> {
  const id = sanitizeId(entry.id, 128);
  const path = `feedback/${id}`;
  try {
    await setDoc(doc(db, 'feedback', id), {
      authorId: uid,
      authorName: clampStr(authorName || 'Plant Lover', 1, 60, 'Plant Lover'),
      rating: clampInt(entry.rating, 1, 5),
      reaction: pickEnum(entry.reaction, REACTIONS, 'Blooming'),
      comment: clampStr(entry.comment, 1, 500, 'Loved exploring Planet Bloom!'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function seedGuestDataToCloud(
  uid: string,
  local: {
    cart: CartItem[];
    saved: SavedItem[];
    wishlist: string[];
    garden: GardenPlant[];
    reminders: CareReminder[];
  },
): Promise<void> {
  const path = `users/${uid}/seed`;
  try {
    const batch = writeBatch(db);
    for (const item of local.cart.slice(0, 10)) {
      const id = makeCartDocId(item.plantId, item.potStyle);
      batch.set(doc(db, 'users', uid, 'cartItems', id), {
        userId: uid,
        plantId: sanitizeId(item.plantId, 64),
        potStyle: pickEnum(item.potStyle, POT_STYLES, 'Terracotta'),
        quantity: clampInt(item.quantity, 1, 50),
        unitPrice: clampNum(item.unitPrice, 1, 100000),
        updatedAt: serverTimestamp(),
      });
    }
    for (const item of local.saved.slice(0, 10)) {
      const id = makeCartDocId(item.plantId, item.potStyle);
      batch.set(doc(db, 'users', uid, 'savedItems', id), {
        userId: uid,
        plantId: sanitizeId(item.plantId, 64),
        potStyle: pickEnum(item.potStyle, POT_STYLES, 'Terracotta'),
        updatedAt: serverTimestamp(),
      });
    }
    for (const pid of local.wishlist.slice(0, 10)) {
      const id = sanitizeId(pid, 64);
      batch.set(doc(db, 'users', uid, 'wishlist', id), {
        userId: uid,
        plantId: id,
        createdAt: serverTimestamp(),
      });
    }
    for (const gp of local.garden.slice(0, 8)) {
      const id = sanitizeId(gp.id, 128);
      batch.set(doc(db, 'users', uid, 'garden', id), {
        userId: uid,
        plantId: sanitizeId(gp.plantId, 64),
        nickname: clampStr(gp.nickname, 1, 80, 'My Plant'),
        room: pickEnum(gp.room, ROOM_TYPES, 'Living Room'),
        addedAt: clampStr(gp.addedAt, 1, 40, new Date().toISOString()),
        lastWateredAt: clampStr(gp.lastWateredAt, 1, 40, new Date().toISOString()),
        waterEveryDays: clampInt(gp.waterEveryDays, 1, 90),
        health: pickEnum(gp.health, HEALTH_VALUES, 'Happy'),
        notes: clampStr(gp.notes, 0, 300, ''),
        updatedAt: serverTimestamp(),
      });
    }
    for (const rem of local.reminders.slice(0, 8)) {
      const id = sanitizeId(rem.id, 128);
      batch.set(doc(db, 'users', uid, 'reminders', id), {
        userId: uid,
        gardenPlantId: sanitizeId(rem.gardenPlantId, 64),
        plantName: clampStr(rem.plantName, 1, 80, 'Plant'),
        dueLabel: clampStr(rem.dueLabel, 1, 80, 'Soon'),
        done: Boolean(rem.done),
        type: pickEnum(rem.type, REMINDER_TYPES, 'Water'),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncAddressCloud(uid: string, addr: SavedAddress, isNew: boolean): Promise<void> {
  const id = sanitizeId(addr.id, 128);
  const path = `users/${uid}/addresses/${id}`;
  const pincode = addr.pincode.replace(/\D/g, '').padEnd(6, '0').slice(0, 6);
  try {
    const ref = doc(db, 'users', uid, 'addresses', id);
    const payload = {
      userId: uid,
      label: pickEnum(addr.label, ADDRESS_LABELS, 'Home'),
      fullName: clampStr(addr.fullName, 1, 80, 'Customer'),
      phone: clampStr(addr.phone, 6, 20, '9876543210'),
      pincode,
      city: clampStr(addr.city, 1, 100, 'Raghurampur, West Bengal'),
      street: clampStr(addr.street, 1, 200, 'QQQP+78F Raghurampur, West Bengal'),
      isDefault: Boolean(addr.isDefault),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteAddressCloud(uid: string, addrId: string): Promise<void> {
  const id = sanitizeId(addrId, 128);
  const path = `users/${uid}/addresses/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'addresses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncNotificationCloud(uid: string, notif: UserNotification): Promise<void> {
  const id = sanitizeId(notif.id, 128);
  const path = `users/${uid}/notifications/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'notifications', id), {
      userId: uid,
      title: clampStr(notif.title, 1, 100, 'Update'),
      body: clampStr(notif.body, 1, 300, 'Planet Bloom update'),
      type: pickEnum(notif.type, NOTIF_TYPES, 'account'),
      read: Boolean(notif.read),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markNotificationReadCloud(uid: string, notifId: string): Promise<void> {
  const id = sanitizeId(notifId, 128);
  const path = `users/${uid}/notifications/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', id), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNotificationCloud(uid: string, notifId: string): Promise<void> {
  const id = sanitizeId(notifId, 128);
  const path = `users/${uid}/notifications/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notifications', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllUserCloudData(uid: string): Promise<void> {
  // Note: Orders are intentionally non-deletable by clients per firestore.rules audit lock.
  const deletableSubs = ['cartItems', 'savedItems', 'wishlist', 'garden', 'reminders', 'tickets', 'addresses', 'notifications'];
  for (const sub of deletableSubs) {
    const path = `users/${uid}/${sub}`;
    try {
      const snap = await getDocs(query(collection(db, 'users', uid, sub), where('userId', '==', uid), limit(50)));
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    } catch {
      // Best-effort cleanup during account deletion
    }
  }
  try {
    await deleteDoc(doc(db, 'users', uid, 'private', 'profile'));
  } catch {
    // Ignore if profile doc didn't exist yet
  }
}

const RETURN_REASONS = ['Damaged Plant', 'Wrong Item', 'Delayed Delivery', 'Changed Mind', 'Other'] as const;
const RETURN_STATUSES = ['Requested', 'Approved', 'Replaced', 'Refunded', 'Rejected'] as const;

export async function createReturnRequestCloud(uid: string, req: ReturnRequest): Promise<void> {
  const id = sanitizeId(req.id, 128);
  const path = `users/${uid}/returns/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'returns', id), {
      userId: uid,
      orderCode: sanitizeCode(req.orderCode, 32),
      reason: pickEnum(req.reason, RETURN_REASONS, 'Other'),
      details: clampStr(req.details, 0, 500, ''),
      photoUrl: safeHttpsPhoto(req.photoUrl || ''),
      status: 'Requested',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadUserReturns(uid: string): Promise<ReturnRequest[]> {
  const path = `users/${uid}/returns`;
  try {
    const snap = await getDocs(query(collection(db, path), where('userId', '==', uid), limit(30)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || uid),
        orderCode: String(data.orderCode || ''),
        reason: pickEnum(String(data.reason), RETURN_REASONS, 'Other'),
        details: String(data.details ?? ''),
        photoUrl: safeHttpsPhoto(data.photoUrl) || undefined,
        status: pickEnum(String(data.status), RETURN_STATUSES, 'Requested'),
        createdAt: toIsoDate(data.createdAt),
      };
    });
  } catch {
    return [];
  }
}

export async function loadCatalogOverrides(): Promise<Record<string, CatalogOverride>> {
  try {
    const snap = await getDocs(query(collection(db, 'catalogOverrides'), limit(100)));
    const map: Record<string, CatalogOverride> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      map[d.id] = {
        plantId: String(data.plantId || d.id),
        stock: clampInt(Number(data.stock ?? 0), 0, 500),
        price: clampNum(Number(data.price ?? 1), 1, 100000),
        active: data.active !== false,
        updatedAt: toIsoDate(data.updatedAt),
      };
    });
    return map;
  } catch {
    return {};
  }
}

export async function saveCatalogOverride(ov: CatalogOverride): Promise<void> {
  const plantId = sanitizeId(ov.plantId, 64);
  const path = `catalogOverrides/${plantId}`;
  try {
    await setDoc(doc(db, 'catalogOverrides', plantId), {
      plantId,
      stock: clampInt(ov.stock, 0, 500),
      price: clampNum(ov.price, 1, 100000),
      active: Boolean(ov.active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminLoadAllOrders(): Promise<Order[]> {
  const path = 'collectionGroup(orders)';
  try {
    const snap = await getDocs(query(collectionGroup(db, 'orders'), limit(50)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        const addr = (data.address ?? {}) as Record<string, unknown>;
        return {
          id: String(data.orderCode || d.id),
          userId: String(data.userId || ''),
          createdAt: toIsoDate(data.createdAt),
          items: [],
          itemsCount: Number(data.itemsCount) || 1,
          itemsSummary: String(data.itemsSummary || ''),
          total: Number(data.total) || 0,
          discount: Number(data.discount) || 0,
          couponCode: data.couponCode ? String(data.couponCode) : null,
          address: {
            fullName: String(addr.fullName ?? ''),
            phone: String(addr.phone ?? ''),
            pincode: String(addr.pincode ?? '721101'),
            city: String(addr.city ?? ''),
            street: String(addr.street ?? ''),
          },
          paymentMethod: pickEnum(String(data.paymentMethod), PAYMENTS, 'UPI'),
          stage: clampInt(Number(data.stage ?? 0), 0, 4),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateOrderStage(userId: string, orderId: string, nextStage: number): Promise<void> {
  const uid = sanitizeId(userId, 128);
  const oid = sanitizeId(orderId, 128);
  const path = `users/${uid}/orders/${oid}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'orders', oid), {
      stage: clampInt(nextStage, 0, 4),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminLoadAllTickets(): Promise<QueryTicket[]> {
  const path = 'collectionGroup(tickets)';
  try {
    const snap = await getDocs(query(collectionGroup(db, 'tickets'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || ''),
        ticketNumber: String(data.ticketNumber || d.id),
        name: String(data.name ?? ''),
        email: String(data.email ?? ''),
        category: String(data.category ?? 'General'),
        message: String(data.message ?? ''),
        createdAt: new Date(toIsoDate(data.createdAt)).toLocaleDateString('en-IN'),
        status: String(data.status ?? 'Open'),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateTicketStatus(
  userId: string,
  ticketId: string,
  status: 'Open' | 'In Review' | 'Resolved',
): Promise<void> {
  const uid = sanitizeId(userId, 128);
  const tid = sanitizeId(ticketId, 128);
  const path = `users/${uid}/tickets/${tid}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tickets', tid), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminLoadAllReturns(): Promise<ReturnRequest[]> {
  const path = 'collectionGroup(returns)';
  try {
    const snap = await getDocs(query(collectionGroup(db, 'returns'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || ''),
        orderCode: String(data.orderCode || ''),
        reason: pickEnum(String(data.reason), RETURN_REASONS, 'Other'),
        details: String(data.details ?? ''),
        status: pickEnum(String(data.status), RETURN_STATUSES, 'Requested'),
        createdAt: toIsoDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateReturnStatus(
  userId: string,
  returnId: string,
  status: ReturnRequest['status'],
): Promise<void> {
  const uid = sanitizeId(userId, 128);
  const rid = sanitizeId(returnId, 128);
  const path = `users/${uid}/returns/${rid}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'returns', rid), {
      status: pickEnum(status, RETURN_STATUSES, 'Requested'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteFeedback(feedbackId: string): Promise<void> {
  const id = sanitizeId(feedbackId, 128);
  const path = `feedback/${id}`;
  try {
    await deleteDoc(doc(db, 'feedback', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadPlantReviews(plantId: string): Promise<PlantReview[]> {
  const pid = sanitizeId(plantId, 64);
  const path = `plants/${pid}/reviews`;
  try {
    const q = query(
      collection(db, 'plants', pid, 'reviews'),
      where('plantId', '==', pid),
      where('rating', '>=', 1),
      where('rating', '<=', 5),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          authorId: String(data.authorId || ''),
          author: String(data.author || 'Plant Parent'),
          city: String(data.city || 'India'),
          rating: clampInt(Number(data.rating ?? 5), 1, 5),
          dateIso: toIsoDate(data.createdAt),
          comment: String(data.comment || ''),
          photoUrl: safeHttpsPhoto(data.photoUrl) || undefined,
          isRemote: true,
        };
      })
      .sort((a, b) => new Date(b.dateIso).getTime() - new Date(a.dateIso).getTime())
      .map(({ dateIso, ...rest }) => ({
        ...rest,
        date: new Date(dateIso).toLocaleDateString('en-IN'),
      }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPlantReviewCloud(
  uid: string,
  plantId: string,
  review: { id: string; author: string; city: string; rating: number; comment: string; photoUrl?: string },
): Promise<void> {
  const pid = sanitizeId(plantId, 64);
  const rid = sanitizeId(review.id, 128);
  const path = `plants/${pid}/reviews/${rid}`;
  try {
    await setDoc(doc(db, 'plants', pid, 'reviews', rid), {
      plantId: pid,
      authorId: uid,
      author: clampStr(review.author, 1, 60, 'Plant Parent'),
      city: clampStr(review.city, 1, 60, 'India'),
      rating: clampInt(review.rating, 1, 5),
      comment: clampStr(review.comment, 1, 500, 'Lovely plant!'),
      photoUrl: safeHttpsPhoto(review.photoUrl || ''),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePlantReviewCloud(plantId: string, reviewId: string): Promise<void> {
  const pid = sanitizeId(plantId, 64);
  const rid = sanitizeId(reviewId, 128);
  const path = `plants/${pid}/reviews/${rid}`;
  try {
    await deleteDoc(doc(db, 'plants', pid, 'reviews', rid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
