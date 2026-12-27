export interface SqlJournalEntry {
  id: number;
  plantName: string;
  note: string;
  careDate: string;
  createdAt: string | null;
}

export interface SqlGmailLog {
  id: number;
  gmailMessageId: string | null;
  recipientEmail: string;
  subject: string;
  category: string;
  status: string;
  sentAt: string | null;
}

export type AuthFetchFn = (input: string, init?: RequestInit) => Promise<Response>;

export async function fetchSqlJournal(authFetch: AuthFetchFn): Promise<SqlJournalEntry[]> {
  const res = await authFetch('/api/sql/journal');
  const data = (await res.json()) as { entries?: SqlJournalEntry[]; error?: string };
  if (!res.ok) throw new Error(data.error || 'Could not load journal entries.');
  return data.entries ?? [];
}

export async function createSqlJournalEntry(
  authFetch: AuthFetchFn,
  payload: { plantName: string; note: string; careDate: string },
): Promise<SqlJournalEntry> {
  const res = await authFetch('/api/sql/journal', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as { entry?: SqlJournalEntry; error?: string };
  if (!res.ok || !data.entry) throw new Error(data.error || 'Could not save journal entry.');
  return data.entry;
}

export async function deleteSqlJournalEntry(authFetch: AuthFetchFn, id: number): Promise<void> {
  const res = await authFetch(`/api/sql/journal/${id}`, {
    method: 'DELETE',
  });
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  if (!res.ok) throw new Error(data?.error || 'Could not delete journal entry.');
}

export async function fetchSqlGmailLogs(authFetch: AuthFetchFn): Promise<SqlGmailLog[]> {
  const res = await authFetch('/api/sql/gmail-logs');
  const data = (await res.json()) as { logs?: SqlGmailLog[]; error?: string };
  if (!res.ok) throw new Error(data.error || 'Could not load email activity logs.');
  return data.logs ?? [];
}

export async function recordSqlGmailLog(
  authFetch: AuthFetchFn,
  payload: {
    gmailMessageId?: string | null;
    recipientEmail: string;
    subject: string;
    category: string;
    status: string;
  },
): Promise<SqlGmailLog> {
  const res = await authFetch('/api/sql/gmail-logs', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as { log?: SqlGmailLog; error?: string };
  if (!res.ok || !data.log) throw new Error(data.error || 'Could not record email log.');
  return data.log;
}
