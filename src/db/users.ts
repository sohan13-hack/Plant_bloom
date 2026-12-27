import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { gmailActivityLogs, plantJournalEntries, users } from './schema.ts';

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName || null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getJournalEntriesForFirebaseUid(uid: string) {
  try {
    return await db
      .select({
        id: plantJournalEntries.id,
        plantName: plantJournalEntries.plantName,
        note: plantJournalEntries.note,
        careDate: plantJournalEntries.careDate,
        createdAt: plantJournalEntries.createdAt,
      })
      .from(plantJournalEntries)
      .innerJoin(users, eq(plantJournalEntries.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(plantJournalEntries.id))
      .limit(50);
  } catch (error) {
    console.error('Database journal fetch failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function createJournalEntryForUid(
  uid: string,
  email: string,
  displayName: string | undefined,
  data: { plantName: string; note: string; careDate: string },
) {
  try {
    const userRow = await getOrCreateUser(uid, email, displayName);
    const inserted = await db
      .insert(plantJournalEntries)
      .values({
        userId: userRow.id,
        plantName: data.plantName,
        note: data.note,
        careDate: data.careDate,
      })
      .returning({
        id: plantJournalEntries.id,
        plantName: plantJournalEntries.plantName,
        note: plantJournalEntries.note,
        careDate: plantJournalEntries.careDate,
        createdAt: plantJournalEntries.createdAt,
      });
    return inserted[0];
  } catch (error) {
    console.error('Database journal insert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function deleteJournalEntryForUid(uid: string, entryId: number): Promise<boolean> {
  try {
    const userRows = await db.select({ id: users.id }).from(users).where(eq(users.uid, uid)).limit(1);
    if (userRows.length === 0) return false;
    const deleted = await db
      .delete(plantJournalEntries)
      .where(and(eq(plantJournalEntries.id, entryId), eq(plantJournalEntries.userId, userRows[0].id)))
      .returning({ id: plantJournalEntries.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database journal delete failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getGmailLogsForUid(uid: string) {
  try {
    return await db
      .select({
        id: gmailActivityLogs.id,
        gmailMessageId: gmailActivityLogs.gmailMessageId,
        recipientEmail: gmailActivityLogs.recipientEmail,
        subject: gmailActivityLogs.subject,
        category: gmailActivityLogs.category,
        status: gmailActivityLogs.status,
        sentAt: gmailActivityLogs.sentAt,
      })
      .from(gmailActivityLogs)
      .innerJoin(users, eq(gmailActivityLogs.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(gmailActivityLogs.id))
      .limit(50);
  } catch (error) {
    console.error('Database Gmail log fetch failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function recordGmailLogForUid(
  uid: string,
  email: string,
  displayName: string | undefined,
  data: {
    gmailMessageId?: string | null;
    recipientEmail: string;
    subject: string;
    category: string;
    status: string;
  },
) {
  try {
    const userRow = await getOrCreateUser(uid, email, displayName);
    const inserted = await db
      .insert(gmailActivityLogs)
      .values({
        userId: userRow.id,
        gmailMessageId: data.gmailMessageId || null,
        recipientEmail: data.recipientEmail,
        subject: data.subject,
        category: data.category,
        status: data.status,
      })
      .returning({
        id: gmailActivityLogs.id,
        gmailMessageId: gmailActivityLogs.gmailMessageId,
        recipientEmail: gmailActivityLogs.recipientEmail,
        subject: gmailActivityLogs.subject,
        category: gmailActivityLogs.category,
        status: gmailActivityLogs.status,
        sentAt: gmailActivityLogs.sentAt,
      });
    return inserted[0];
  } catch (error) {
    console.error('Database Gmail log insert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
