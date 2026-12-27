export class GmailAuthError extends Error {
  constructor(message = 'Your Gmail session expired. Please reconnect with Google.') {
    super(message);
    this.name = 'GmailAuthError';
  }
}

export interface GmailProfile {
  emailAddress: string;
  messagesTotal: number;
  threadsTotal: number;
}

export interface GmailLabel {
  id: string;
  name: string;
  type?: string;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  labelIds: string[];
  snippet: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  messageIdHeader: string;
  isUnread: boolean;
  isStarred: boolean;
}

export interface GmailMessageDetail extends GmailMessageSummary {
  bodyText: string;
}

const GMAIL_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

async function gmailFetch<T>(accessToken: string, path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${GMAIL_BASE}${path}`, { ...init, headers });
  if (res.status === 401 || res.status === 403) {
    const errJson = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    if (res.status === 401) {
      throw new GmailAuthError();
    }
    throw new Error(errJson?.error?.message || 'Gmail permission error. Please reconnect and allow Gmail access.');
  }
  if (!res.ok) {
    const errJson = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(errJson?.error?.message || `Gmail request failed (${res.status}).`);
  }
  return (await res.json()) as T;
}

function getHeader(headers: Array<{ name: string; value: string }> | undefined, name: string): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  return headers.find((h) => h.name.toLowerCase() === target)?.value || '';
}

function decodeBase64UrlUtf8(data?: string): string {
  if (!data) return '';
  try {
    const normalized = data.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
    const binary = atob(normalized + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return '';
  }
}

function stripHtmlToPlainText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body?.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
}

interface RawPayloadPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: RawPayloadPart[];
  headers?: Array<{ name: string; value: string }>;
}

function extractPlainBody(payload?: RawPayloadPart): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64UrlUtf8(payload.body.data).trim();
  }
  if (payload.parts && payload.parts.length > 0) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64UrlUtf8(part.body.data).trim();
      }
    }
    for (const part of payload.parts) {
      const nested = extractPlainBody(part);
      if (nested) return nested;
    }
  }
  if (payload.mimeType === 'text/html' && payload.body?.data) {
    return stripHtmlToPlainText(decodeBase64UrlUtf8(payload.body.data));
  }
  if (payload.body?.data) {
    return decodeBase64UrlUtf8(payload.body.data).trim();
  }
  return '';
}

function encodeBase64UrlUtf8(raw: string): string {
  const bytes = new TextEncoder().encode(raw);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

interface RawMessage {
  id: string;
  threadId: string;
  labelIds?: string[];
  snippet?: string;
  payload?: RawPayloadPart;
}

function mapSummary(msg: RawMessage): GmailMessageSummary {
  const headers = msg.payload?.headers;
  const labelIds = msg.labelIds ?? [];
  return {
    id: msg.id,
    threadId: msg.threadId,
    labelIds,
    snippet: msg.snippet || '',
    subject: getHeader(headers, 'Subject') || '(No subject)',
    from: getHeader(headers, 'From') || 'Unknown sender',
    to: getHeader(headers, 'To'),
    date: getHeader(headers, 'Date'),
    messageIdHeader: getHeader(headers, 'Message-ID'),
    isUnread: labelIds.includes('UNREAD'),
    isStarred: labelIds.includes('STARRED'),
  };
}

export async function fetchGmailProfile(accessToken: string): Promise<GmailProfile> {
  return gmailFetch<GmailProfile>(accessToken, '/profile');
}

export async function fetchGmailLabels(accessToken: string): Promise<GmailLabel[]> {
  const data = await gmailFetch<{ labels?: GmailLabel[] }>(accessToken, '/labels');
  return data.labels ?? [];
}

export async function listGmailMessages(
  accessToken: string,
  options: { query?: string; labelId?: string; maxResults?: number } = {},
): Promise<GmailMessageSummary[]> {
  const params = new URLSearchParams();
  params.set('maxResults', String(options.maxResults ?? 15));
  if (options.query?.trim()) params.set('q', options.query.trim());
  if (options.labelId && options.labelId !== 'ALL') params.set('labelIds', options.labelId);

  const list = await gmailFetch<{ messages?: Array<{ id: string; threadId: string }> }>(
    accessToken,
    `/messages?${params.toString()}`,
  );
  const refs = list.messages ?? [];
  if (refs.length === 0) return [];

  const metaParams = new URLSearchParams({ format: 'metadata' });
  ['Subject', 'From', 'To', 'Date', 'Message-ID'].forEach((h) => metaParams.append('metadataHeaders', h));

  const items = await Promise.all(
    refs.map((m) =>
      gmailFetch<RawMessage>(accessToken, `/messages/${encodeURIComponent(m.id)}?${metaParams.toString()}`),
    ),
  );
  return items.map(mapSummary);
}

export async function getGmailMessageDetail(
  accessToken: string,
  messageId: string,
): Promise<GmailMessageDetail> {
  const raw = await gmailFetch<RawMessage>(accessToken, `/messages/${encodeURIComponent(messageId)}?format=full`);
  const summary = mapSummary(raw);
  const bodyText = extractPlainBody(raw.payload) || summary.snippet || '(Empty message body)';
  return { ...summary, bodyText };
}

export async function sendGmailMessage(
  accessToken: string,
  payload: {
    to: string;
    subject: string;
    body: string;
    threadId?: string;
    inReplyTo?: string;
  },
): Promise<{ id: string; threadId: string }> {
  const safeTo = payload.to.replace(/[\r\n]/g, '').trim();
  const safeSubject = payload.subject.replace(/[\r\n]/g, ' ').trim();
  const lines = [
    `To: ${safeTo}`,
    `Subject: ${safeSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
  ];
  if (payload.inReplyTo) {
    const cleanReplyId = payload.inReplyTo.replace(/[\r\n]/g, '').trim();
    lines.push(`In-Reply-To: ${cleanReplyId}`);
    lines.push(`References: ${cleanReplyId}`);
  }
  lines.push('', payload.body);

  const raw = encodeBase64UrlUtf8(lines.join('\r\n'));
  return gmailFetch<{ id: string; threadId: string }>(accessToken, '/messages/send', {
    method: 'POST',
    body: JSON.stringify(payload.threadId ? { raw, threadId: payload.threadId } : { raw }),
  });
}

export async function trashGmailMessage(accessToken: string, messageId: string): Promise<void> {
  await gmailFetch(accessToken, `/messages/${encodeURIComponent(messageId)}/trash`, {
    method: 'POST',
  });
}

export async function modifyGmailLabels(
  accessToken: string,
  messageId: string,
  addLabelIds: string[],
  removeLabelIds: string[],
): Promise<void> {
  await gmailFetch(accessToken, `/messages/${encodeURIComponent(messageId)}/modify`, {
    method: 'POST',
    body: JSON.stringify({ addLabelIds, removeLabelIds }),
  });
}
