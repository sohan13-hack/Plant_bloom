import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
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
