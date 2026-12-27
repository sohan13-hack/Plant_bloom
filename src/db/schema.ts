import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  phone: text('phone'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const plantJournalEntries = pgTable('plant_journal_entries', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  plantName: text('plant_name').notNull(),
  note: text('note').notNull(),
  careDate: text('care_date').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const gmailActivityLogs = pgTable('gmail_activity_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  gmailMessageId: text('gmail_message_id'),
  recipientEmail: text('recipient_email').notNull(),
  subject: text('subject').notNull(),
  category: text('category').notNull(),
  status: text('status').notNull(),
  sentAt: timestamp('sent_at').defaultNow(),
});

// Authoritative catalog + admin overrides & custom products
export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  plantId: text('plant_id').notNull().unique(),
  name: text('name').notNull(),
  scientificName: text('scientific_name').notNull(),
  category: text('category').notNull(),
  price: integer('price').notNull(),
  originalPrice: integer('original_price').notNull(),
  stock: integer('stock').notNull(),
  active: boolean('active').default(true).notNull(),
  sunlight: text('sunlight').default('Indirect').notNull(),
  watering: text('watering').default('Moderate').notNull(),
  waterEveryDays: integer('water_every_days').default(7).notNull(),
  petSafe: boolean('pet_safe').default(false).notNull(),
  difficulty: text('difficulty').default('Easy').notNull(),
  soil: text('soil').default('Well-draining aroid & coco peat mix').notNull(),
  fertilizer: text('fertilizer').default('Organic vermicompost monthly').notNull(),
  tempRange: text('temp_range').default('18°C – 32°C').notNull(),
  origin: text('origin').default('India').notNull(),
  description: text('description').notNull(),
  funFact: text('fun_fact').default('').notNull(),
  imageUrl: text('image_url'),
  artKey: text('art_key').default('monstera').notNull(),
  isCombo: boolean('is_combo').default(false).notNull(),
  hsnCode: text('hsn_code').default('0602').notNull(),
  gstRatePct: integer('gst_rate_pct').default(0).notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Coupons CRUD
export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  description: text('description').notNull(),
  discountType: text('discount_type').notNull(), // 'percent' | 'flat'
  value: integer('value').notNull(),
  minCart: integer('min_cart').default(0).notNull(),
  active: boolean('active').default(true).notNull(),
  expiresAt: timestamp('expires_at'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Storefront banners CMS
export const banners = pgTable('banners', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull(),
  ctaLabel: text('cta_label').notNull(),
  ctaHref: text('cta_href').notNull(),
  accentHex: text('accent_hex').default('#C6FF3D').notNull(),
  active: boolean('active').default(true).notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Staff Roles RBAC
export const staffRoles = pgTable('staff_roles', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  role: text('role').notNull(), // 'owner' | 'manager' | 'support'
  addedByEmail: text('added_by_email').notNull(),
  active: boolean('active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Immutable admin activity log
export const adminActivityLogs = pgTable('admin_activity_logs', {
  id: serial('id').primaryKey(),
  actorEmail: text('actor_email').notNull(),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id').notNull(),
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Authoritative Customer + Guest Orders
export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderCode: text('order_code').notNull().unique(),
  idempotencyKey: text('idempotency_key').unique(),
  userUid: text('user_uid'), // null when placed via Guest Checkout
  guestTokenHash: text('guest_token_hash'),
  customerEmail: text('customer_email'),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull(),
  pincode: text('pincode').notNull(),
  city: text('city').notNull(),
  stateName: text('state_name').default('West Bengal').notNull(),
  street: text('street').notNull(),
  paymentMethod: text('payment_method').notNull(), // UPI | Card | NetBanking | Wallet | COD
  paymentStatus: text('payment_status').default('pending').notNull(), // pending | paid | cod_due | refunded | failed
  razorpayOrderId: text('razorpay_order_id'),
  razorpayPaymentId: text('razorpay_payment_id'),
  subtotal: integer('subtotal').notNull(),
  discount: integer('discount').default(0).notNull(),
  deliveryFee: integer('delivery_fee').default(0).notNull(),
  gstPotAmount: integer('gst_pot_amount').default(0).notNull(),
  total: integer('total').notNull(),
  couponCode: text('coupon_code'),
  giftWrap: boolean('gift_wrap').default(false).notNull(),
  giftNote: text('gift_note'),
  hidePriceOnInvoice: boolean('hide_price_on_invoice').default(false).notNull(),
  stage: integer('stage').default(0).notNull(), // 0..4, 99 = Cancelled
  status: text('status').default('Confirmed').notNull(), // Confirmed | Cancelled | Returned | Refunded
  cancelReason: text('cancel_reason'),
  trackingNumber: text('tracking_number'),
  courierPartner: text('courier_partner').default('Planet Bloom Green Express'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  plantId: text('plant_id').notNull(),
  plantName: text('plant_name').notNull(),
  potStyle: text('pot_style').notNull(),
  plantSize: text('plant_size').default('Medium').notNull(), // Small | Medium | Large
  quantity: integer('quantity').notNull(),
  unitPrice: integer('unit_price').notNull(),
  potExtra: integer('pot_extra').default(0).notNull(),
  hsnCode: text('hsn_code').default('0602').notNull(),
  gstRatePct: integer('gst_rate_pct').default(0).notNull(),
});

export const paymentTransactions = pgTable('payment_transactions', {
  id: serial('id').primaryKey(),
  orderCode: text('order_code').notNull(),
  provider: text('provider').default('razorpay').notNull(),
  providerOrderId: text('provider_order_id'),
  providerPaymentId: text('provider_payment_id').unique(),
  webhookEventId: text('webhook_event_id').unique(),
  amountPaise: integer('amount_paise').notNull(),
  status: text('status').notNull(), // created | captured | failed | refunded
  rawMethod: text('raw_method'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Return, Replacement & Damaged-Plant Photo Claims
export const returnRequests = pgTable('return_requests', {
  id: serial('id').primaryKey(),
  claimCode: text('claim_code').notNull().unique(),
  orderCode: text('order_code').notNull(),
  userUid: text('user_uid'),
  resolutionType: text('resolution_type').default('Replacement').notNull(), // Replacement | Refund
  reason: text('reason').notNull(),
  details: text('details').notNull(),
  photoUrl: text('photo_url'),
  status: text('status').default('Requested').notNull(), // Requested | Approved | Replaced | Refunded | Rejected
  adminNote: text('admin_note'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Product Questions & Answers
export const productQuestions = pgTable('product_questions', {
  id: serial('id').primaryKey(),
  plantId: text('plant_id').notNull(),
  authorName: text('author_name').notNull(),
  authorUid: text('author_uid'),
  question: text('question').notNull(),
  answer: text('answer'),
  answeredBy: text('answered_by'),
  createdAt: timestamp('created_at').defaultNow(),
  answeredAt: timestamp('answered_at'),
});

// Leaf Message Box Feedback Dispatch Log
export const feedbackMessages = pgTable('feedback_messages', {
  id: serial('id').primaryKey(),
  receiptCode: text('receipt_code').notNull().unique(),
  senderName: text('sender_name').notNull(),
  recipientName: text('recipient_name').default('Sohan Jana').notNull(),
  message: text('message').notNull(),
  deliveryChannel: text('delivery_channel').notNull(), // resend | gmail_relay | failed
  deliveryStatus: text('delivery_status').notNull(), // accepted | error
  providerMessageId: text('provider_message_id'),
  errorDetail: text('error_detail'),
  createdAt: timestamp('created_at').defaultNow(),
});

// DPDP Act 2023 Explicit Notification Consents (never pre-ticked)
export const notificationConsents = pgTable('notification_consents', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid'),
  orderCode: text('order_code'),
  contactEmail: text('contact_email'),
  contactPhone: text('contact_phone'),
  emailUpdates: boolean('email_updates').default(false).notNull(),
  smsUpdates: boolean('sms_updates').default(false).notNull(),
  whatsappUpdates: boolean('whatsapp_updates').default(false).notNull(),
  withdrawn: boolean('withdrawn').default(false).notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Complaints & Grievance Redressal Tickets (Consumer Protection E-Commerce Rules 2020)
export const grievanceTickets = pgTable('grievance_tickets', {
  id: serial('id').primaryKey(),
  ticketNumber: text('ticket_number').notNull().unique(),
  userUid: text('user_uid'),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone'),
  orderCode: text('order_code'),
  category: text('category').notNull(),
  message: text('message').notNull(),
  status: text('status').default('Open').notNull(), // Open | Acknowledged | Resolved
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  journalEntries: many(plantJournalEntries),
  gmailLogs: many(gmailActivityLogs),
}));

export const plantJournalEntriesRelations = relations(plantJournalEntries, ({ one }) => ({
  author: one(users, {
    fields: [plantJournalEntries.userId],
    references: [users.id],
  }),
}));

export const gmailActivityLogsRelations = relations(gmailActivityLogs, ({ one }) => ({
  sender: one(users, {
    fields: [gmailActivityLogs.userId],
    references: [users.id],
  }),
}));

export const ordersRelations = relations(orders, ({ many }) => ({
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
}));
