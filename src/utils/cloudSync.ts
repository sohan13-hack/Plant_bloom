import { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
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
  FeedbackEntry,
  GardenPlant,
  Order,
  PotStyle,
  QueryTicket,
  RoomType,
  SavedItem,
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
const PAYMENTS = ['UPI', 'Card', 'COD'] as const;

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

export const makeCartDocId = (plantId: string, potStyle: string): string =>
  sanitizeId(`${plantId}__${potStyle.toLowerCase().replace(/\s+/g, '_')}`, 128);

export interface CloudUserBundle {
  cart: CartItem[];
  saved: SavedItem[];
  wishlist: string[];
  garden: GardenPlant[];
  reminders: CareReminder[];
  orders: Order[];
  tickets: QueryTicket[];
  isNewAccount: boolean;
}

export async function upsertUserProfile(user: User, city = 'Raghurampur, West Bengal'): Promise<void> {
  const path = `users/${user.uid}/private/profile`;
  try {
    const ref = doc(db, 'users', user.uid, 'private', 'profile');
    const snap = await getDoc(ref);
    const displayName = clampStr(user.displayName || 'Plant Lover', 1, 80, 'Plant Lover');
    const email = clampStr(user.email || 'user@planetbloom.in', 3, 120, 'user@planetbloom.in');
    const safeCity = clampStr(city, 1, 120, 'Raghurampur, West Bengal');

    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        city: safeCity,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const existing = snap.data();
    if (existing.displayName !== displayName || existing.email !== email) {
      await updateDoc(ref, {
        displayName,
        email,
        city: clampStr(String(existing.city || safeCity), 1, 120, safeCity),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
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

  const [cartSnap, savedSnap, wishSnap, gardenSnap, remSnap, orderSnap, ticketSnap] =
    await Promise.all([
      fetchList('cartItems'),
      fetchList('savedItems'),
      fetchList('wishlist'),
      fetchList('garden'),
      fetchList('reminders'),
      fetchList('orders'),
      fetchList('tickets'),
    ]);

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

  const isNewAccount =
    cart.length === 0 &&
    saved.length === 0 &&
    wishlist.length === 0 &&
    garden.length === 0 &&
    orders.length === 0;

  return { cart, saved, wishlist, garden, reminders, orders, tickets, isNewAccount };
}

export async function syncCartItem(uid: string, item: CartItem): Promise<void> {
  const docId = makeCartDocId(item.plantId, item.potStyle);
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

export async function deleteCartItem(uid: string, plantId: string, potStyle: string): Promise<void> {
  const docId = makeCartDocId(plantId, potStyle);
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
