import React, { useCallback, useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { Drawer } from '@astryxdesign/core/Drawer';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  ArrowLeft,
  BookOpen,
  Inbox,
  Mail,
  MailOpen,
  PenSquare,
  Plus,
  RefreshCw,
  Reply,
  Search,
  Send,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { PLANTS } from '../data/plants';
import {
  fetchGmailLabels,
  fetchGmailProfile,
  getGmailMessageDetail,
  GmailAuthError,
  GmailLabel,
  GmailMessageDetail,
  GmailMessageSummary,
  GmailProfile,
  listGmailMessages,
  modifyGmailLabels,
  sendGmailMessage,
  trashGmailMessage,
} from '../utils/gmailApi';
import {
  createSqlJournalEntry,
  deleteSqlJournalEntry,
  fetchSqlGmailLogs,
  fetchSqlJournal,
  recordSqlGmailLog,
  SqlGmailLog,
  SqlJournalEntry,
} from '../utils/sqlApi';
import { useFirebase } from './FirebaseProvider';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ConfirmModal } from './SiteChromeExtras';

export interface GmailComposePreset {
  to: string;
  subject: string;
  body: string;
  category?: string;
}

interface GmailWorkspaceDrawerProps {
  open: boolean;
  onClose: () => void;
  composePreset?: GmailComposePreset | null;
  onClearPreset?: () => void;
  onFlash: (msg: string) => void;
}

type WorkspaceTab = 'inbox' | 'compose' | 'journal';

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  action: () => Promise<void>;
}

const SYSTEM_FILTER_LABELS = [
  { id: 'INBOX', label: 'Inbox' },
  { id: 'STARRED', label: 'Starred' },
  { id: 'SENT', label: 'Sent' },
  { id: 'ALL', label: 'All Mail' },
];

export const GmailWorkspaceDrawer: React.FC<GmailWorkspaceDrawerProps> = ({
  open,
  onClose,
  composePreset,
  onClearPreset,
  onFlash,
}) => {
  const {
    firebaseUser,
    authBusy,
    authError,
    gmailAccessToken,
    connectGmailWithGoogle,
    clearGmailToken,
    authFetch,
    clearAuthError,
  } = useFirebase();

  const [tab, setTab] = useState<WorkspaceTab>('inbox');

  // Gmail state
  const [profile, setProfile] = useState<GmailProfile | null>(null);
  const [labels, setLabels] = useState<GmailLabel[]>([]);
  const [activeLabel, setActiveLabel] = useState<string>('INBOX');
  const [searchQuery, setSearchQuery] = useState('');
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [selectedMessage, setSelectedMessage] = useState<GmailMessageDetail | null>(null);
  const [gmailLoading, setGmailLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [gmailError, setGmailError] = useState<string | null>(null);

  // Compose state
  const [toEmail, setToEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [replyThreadId, setReplyThreadId] = useState<string | undefined>(undefined);
  const [replyMessageIdHeader, setReplyMessageIdHeader] = useState<string | undefined>(undefined);
  const [composeCategory, setComposeCategory] = useState('manual_compose');
  const [composeErr, setComposeErr] = useState<string | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);

  // Journal & email log state (backed by Cloud SQL)
  const [journalEntries, setJournalEntries] = useState<SqlJournalEntry[]>([]);
  const [gmailLogs, setGmailLogs] = useState<SqlGmailLog[]>([]);
  const [journalLoading, setJournalLoading] = useState(false);
  const [journalError, setJournalError] = useState<string | null>(null);
  const [newPlantName, setNewPlantName] = useState(PLANTS[0]?.name || 'Monstera Deliciosa');
  const [newCareDate, setNewCareDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newCareNote, setNewCareNote] = useState('');
  const [savingJournal, setSavingJournal] = useState(false);

  // Confirmation modal state
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);

  useEffect(() => {
    if (open && composePreset) {
      setToEmail(composePreset.to);
      setSubject(composePreset.subject);
      setBodyText(composePreset.body);
      setComposeCategory(composePreset.category || 'order_receipt');
      setReplyThreadId(undefined);
      setReplyMessageIdHeader(undefined);
      setTab('compose');
      onClearPreset?.();
    }
  }, [open, composePreset, onClearPreset]);

  const loadMailbox = useCallback(
    async (token: string, opts?: { q?: string; label?: string }) => {
      setGmailLoading(true);
      setGmailError(null);
      try {
        const [prof, lbls, msgs] = await Promise.all([
          fetchGmailProfile(token),
          fetchGmailLabels(token),
          listGmailMessages(token, {
            query: opts?.q ?? searchQuery,
            labelId: opts?.label ?? activeLabel,
            maxResults: 15,
          }),
        ]);
        setProfile(prof);
        setLabels(lbls);
        setMessages(msgs);
      } catch (err) {
        if (err instanceof GmailAuthError) {
          clearGmailToken();
          setGmailError(err.message);
        } else {
          setGmailError(err instanceof Error ? err.message : 'Unable to load Gmail messages right now.');
        }
      } finally {
        setGmailLoading(false);
      }
    },
    [activeLabel, clearGmailToken, searchQuery],
  );

  const loadJournalAndLogs = useCallback(async () => {
    if (!firebaseUser) return;
    setJournalLoading(true);
    setJournalError(null);
    try {
      const [entries, logs] = await Promise.all([
        fetchSqlJournal(authFetch),
        fetchSqlGmailLogs(authFetch),
      ]);
      setJournalEntries(entries);
      setGmailLogs(logs);
    } catch (err) {
      setJournalError(
        err instanceof Error ? err.message : 'Could not load your saved journal records right now.',
      );
    } finally {
      setJournalLoading(false);
    }
  }, [authFetch, firebaseUser]);

  useEffect(() => {
    if (open && gmailAccessToken && tab === 'inbox' && messages.length === 0 && !gmailLoading) {
      void loadMailbox(gmailAccessToken);
    }
  }, [open, gmailAccessToken, tab, messages.length, gmailLoading, loadMailbox]);

  useEffect(() => {
    if (open && firebaseUser && tab === 'journal') {
      void loadJournalAndLogs();
    }
  }, [open, firebaseUser, tab, loadJournalAndLogs]);

  const handleConnectGmail = async () => {
    clearAuthError();
    setGmailError(null);
    const res = await connectGmailWithGoogle();
    if (res?.accessToken) {
      await loadMailbox(res.accessToken, { q: searchQuery, label: activeLabel });
      onFlash(`Gmail connected for ${res.user.email || 'your Google account'}.`);
    }
  };

  const handleOpenMessage = async (msg: GmailMessageSummary) => {
    if (!gmailAccessToken) return;
    setDetailLoading(true);
    setGmailError(null);
    try {
      const detail = await getGmailMessageDetail(gmailAccessToken, msg.id);
      setSelectedMessage(detail);
    } catch (err) {
      if (err instanceof GmailAuthError) {
        clearGmailToken();
      }
      setGmailError(err instanceof Error ? err.message : 'Could not open message.');
    } finally {
      setDetailLoading(false);
    }
  };

  const requestSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    setComposeErr(null);
    const cleanTo = toEmail.trim();
    const cleanSubject = subject.trim();
    const cleanBody = bodyText.trim();
    if (!cleanTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo)) {
      setComposeErr('Enter a valid recipient email address.');
      return;
    }
    if (!cleanSubject) {
      setComposeErr('Please add a subject line.');
      return;
    }
    if (!cleanBody) {
      setComposeErr('Please write a message before sending.');
      return;
    }
    if (!gmailAccessToken) {
      setComposeErr('Please connect your Google account to send via Gmail.');
      return;
    }

    setPendingConfirm({
      title: 'Send email via Gmail?',
      description: `Send "${cleanSubject}" to ${cleanTo} using your connected Gmail account?`,
      confirmLabel: 'Send Email',
      destructive: false,
      action: async () => {
        setSendingEmail(true);
        try {
          const sent = await sendGmailMessage(gmailAccessToken, {
            to: cleanTo,
            subject: cleanSubject,
            body: cleanBody,
            threadId: replyThreadId,
            inReplyTo: replyMessageIdHeader,
          });
          if (firebaseUser) {
            void recordSqlGmailLog(authFetch, {
              gmailMessageId: sent.id,
              recipientEmail: cleanTo,
              subject: cleanSubject,
              category: composeCategory,
              status: 'sent',
            }).catch(() => {
              // Non-blocking audit log save
            });
          }
          setToEmail('');
          setSubject('');
          setBodyText('');
          setReplyThreadId(undefined);
          setReplyMessageIdHeader(undefined);
          setComposeCategory('manual_compose');
          onFlash(`Email sent to ${cleanTo}.`);
          setTab('inbox');
          await loadMailbox(gmailAccessToken);
        } catch (err) {
          if (err instanceof GmailAuthError) {
            clearGmailToken();
          }
          setComposeErr(err instanceof Error ? err.message : 'Failed to send email via Gmail.');
        } finally {
          setSendingEmail(false);
        }
      },
    });
  };

  const requestTrashMessage = (msg: GmailMessageSummary) => {
    if (!gmailAccessToken) return;
    setPendingConfirm({
      title: 'Move email to Trash?',
      description: `Move "${msg.subject}" from ${msg.from} to Gmail Trash?`,
      confirmLabel: 'Move to Trash',
      destructive: true,
      action: async () => {
        try {
          await trashGmailMessage(gmailAccessToken, msg.id);
          setMessages((prev) => prev.filter((m) => m.id !== msg.id));
          if (selectedMessage?.id === msg.id) setSelectedMessage(null);
          onFlash('Moved message to Gmail Trash.');
        } catch (err) {
          if (err instanceof GmailAuthError) clearGmailToken();
          setGmailError(err instanceof Error ? err.message : 'Could not trash message.');
        }
      },
    });
  };

  const requestToggleLabel = (
    msg: GmailMessageSummary,
    type: 'read' | 'star',
  ) => {
    if (!gmailAccessToken) return;
    const add =
      type === 'read'
        ? msg.isUnread
          ? []
          : ['UNREAD']
        : msg.isStarred
          ? []
          : ['STARRED'];
    const remove =
      type === 'read'
        ? msg.isUnread
          ? ['UNREAD']
          : []
        : msg.isStarred
          ? ['STARRED']
          : [];
    const actionText =
      type === 'read'
        ? msg.isUnread
          ? 'mark as read'
          : 'mark as unread'
        : msg.isStarred
          ? 'remove star from'
          : 'star';

    setPendingConfirm({
      title: 'Update Gmail message label?',
      description: `Are you sure you want to ${actionText} "${msg.subject}"?`,
      confirmLabel: 'Update Label',
      destructive: false,
      action: async () => {
        try {
          await modifyGmailLabels(gmailAccessToken, msg.id, add, remove);
          const updateMsg = <T extends GmailMessageSummary>(item: T): T => {
            if (item.id !== msg.id) return item;
            const nextLabels = Array.from(
              new Set([...item.labelIds.filter((l) => !remove.includes(l)), ...add]),
            );
            return {
              ...item,
              labelIds: nextLabels,
              isUnread: nextLabels.includes('UNREAD'),
              isStarred: nextLabels.includes('STARRED'),
            };
          };
          setMessages((prev) => prev.map(updateMsg));
          setSelectedMessage((prev) => (prev ? updateMsg(prev) : null));
          onFlash('Updated Gmail label.');
        } catch (err) {
          if (err instanceof GmailAuthError) clearGmailToken();
          setGmailError(err instanceof Error ? err.message : 'Could not update Gmail label.');
        }
      },
    });
  };

  const handleAddJournalEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCareNote.trim()) {
      setJournalError('Please write a care observation before saving.');
      return;
    }
    setSavingJournal(true);
    setJournalError(null);
    try {
      const created = await createSqlJournalEntry(authFetch, {
        plantName: newPlantName,
        note: newCareNote.trim(),
        careDate: newCareDate,
      });
      setJournalEntries((prev) => [created, ...prev]);
      setNewCareNote('');
      onFlash(`Saved journal note for ${created.plantName}.`);
    } catch (err) {
      setJournalError(err instanceof Error ? err.message : 'Could not save journal entry.');
    } finally {
      setSavingJournal(false);
    }
  };

  const requestDeleteJournal = (entry: SqlJournalEntry) => {
    setPendingConfirm({
      title: 'Delete care journal entry?',
      description: `Permanently remove the ${entry.careDate} note for "${entry.plantName}"?`,
      confirmLabel: 'Delete Note',
      destructive: true,
      action: async () => {
        try {
          await deleteSqlJournalEntry(authFetch, entry.id);
          setJournalEntries((prev) => prev.filter((item) => item.id !== entry.id));
          onFlash('Deleted care journal entry.');
        } catch (err) {
          setJournalError(err instanceof Error ? err.message : 'Could not delete journal entry.');
        }
      },
    });
  };

  const customLabels = labels.filter((l) => l.type === 'user').slice(0, 6);

  return (
    <>
      <Drawer
        isOpen={open}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
        side="end"
        width={620}
        padding={0}
        label="Gmail Hub and Care Journal"
      >
        <div className="min-h-full bg-[var(--pb-surface-solid)] text-[var(--pb-ink)] flex flex-col">
          {/* Header */}
          <div className="px-5 py-4 border-b border-[var(--pb-border)] flex items-center justify-between gap-3 sticky top-0 z-10 bg-[var(--pb-surface-solid)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[var(--color-background-green)] border border-[var(--color-border-green)] text-[var(--color-text-green)] flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="pb-font-display text-base font-extrabold truncate">
                  Gmail &amp; Care Journal
                </h2>
                <p className="text-[11px] text-[var(--pb-ink-muted)] truncate">
                  {profile?.emailAddress
                    ? `Connected: ${profile.emailAddress}`
                    : 'Read mail, email order receipts & log plant notes'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {gmailAccessToken && (
                <Button
                  variant="secondary"
                  size="sm"
                  isIconOnly
                  isLoading={gmailLoading}
                  icon={<RefreshCw className="w-4 h-4" />}
                  label="Refresh mailbox"
                  onClick={() => void loadMailbox(gmailAccessToken)}
                />
              )}
              <Button
                variant="ghost"
                size="sm"
                isIconOnly
                icon={<X className="w-4 h-4" />}
                label="Close Gmail workspace"
                onClick={onClose}
              />
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="px-4 pt-2 border-b border-[var(--pb-border)] overflow-x-auto pb-no-scrollbar">
            <TabList
              value={tab}
              onChange={(val) => {
                setTab(val as WorkspaceTab);
                setSelectedMessage(null);
              }}
              size="sm"
              overflow="auto"
            >
              <Tab value="inbox" label="Inbox" icon={<Inbox className="w-3.5 h-3.5" />} />
              <Tab value="compose" label="Compose" icon={<PenSquare className="w-3.5 h-3.5" />} />
              <Tab value="journal" label="Care Journal" icon={<BookOpen className="w-3.5 h-3.5" />} />
            </TabList>
          </div>

          {/* Body */}
          <div className="flex-1 p-4 sm:p-5 space-y-4">
            {(authError || gmailError) && (
              <div role="alert" className="space-y-2">
                <Banner
                  status="error"
                  title={gmailError || authError || 'Something went wrong.'}
                />
              </div>
            )}

            {/* Tab 1 & 2: Gmail Connect Gate when no in-memory access token */}
            {tab !== 'journal' && !gmailAccessToken ? (
              <Card variant="muted" padding={6} className="text-center space-y-4">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--color-background-green)] border border-[var(--color-border-green)] flex items-center justify-center text-[var(--color-text-green)]">
                  <Mail className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h3 className="pb-font-display text-lg font-extrabold">
                    Connect Gmail with your permission
                  </h3>
                  <p className="text-xs text-[var(--pb-ink-muted)] leading-relaxed">
                    Sign in with Google to search your inbox, view messages, organize labels, and email Planet Bloom order receipts or nursery replies directly from Gmail. Access tokens stay strictly in memory for this session.
                  </p>
                </div>
                <div className="flex justify-center pt-1">
                  <GoogleSignInButton
                    label="Sign in with Google"
                    isLoading={authBusy}
                    onClick={() => void handleConnectGmail()}
                  />
                </div>
              </Card>
            ) : tab === 'inbox' && gmailAccessToken ? (
              selectedMessage ? (
                /* Message Detail View */
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<ArrowLeft className="w-4 h-4" />}
                      label="Back to messages"
                      onClick={() => setSelectedMessage(null)}
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Reply className="w-3.5 h-3.5" />}
                        label="Reply"
                        onClick={() => {
                          setToEmail(selectedMessage.from.match(/<([^>]+)>/)?.[1] || selectedMessage.from);
                          setSubject(
                            selectedMessage.subject.startsWith('Re:')
                              ? selectedMessage.subject
                              : `Re: ${selectedMessage.subject}`,
                          );
                          setBodyText(`\n\n--- On ${selectedMessage.date}, ${selectedMessage.from} wrote ---\n${selectedMessage.bodyText.slice(0, 500)}`);
                          setReplyThreadId(selectedMessage.threadId);
                          setReplyMessageIdHeader(selectedMessage.messageIdHeader || undefined);
                          setComposeCategory('support_reply');
                          setTab('compose');
                        }}
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<MailOpen className="w-3.5 h-3.5" />}
                        label={selectedMessage.isUnread ? 'Mark read' : 'Mark unread'}
                        onClick={() => requestToggleLabel(selectedMessage, 'read')}
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Star className="w-3.5 h-3.5" />}
                        label={selectedMessage.isStarred ? 'Unstar' : 'Star'}
                        onClick={() => requestToggleLabel(selectedMessage, 'star')}
                      />
                      <Button
                        variant="destructive"
                        size="sm"
                        isIconOnly
                        icon={<Trash2 className="w-4 h-4" />}
                        label="Move message to Trash"
                        onClick={() => requestTrashMessage(selectedMessage)}
                      />
                    </div>
                  </div>

                  <Card padding={4} className="space-y-3">
                    <div className="space-y-1 border-b border-[var(--pb-border)] pb-3">
                      <h3 className="pb-font-display text-base font-extrabold break-words">
                        {selectedMessage.subject}
                      </h3>
                      <p className="text-xs text-[var(--pb-ink-muted)] break-all">
                        <strong className="text-[var(--pb-ink)]">From:</strong> {selectedMessage.from}
                      </p>
                      {selectedMessage.date && (
                        <p className="text-[11px] text-[var(--pb-ink-muted)]">{selectedMessage.date}</p>
                      )}
                    </div>
                    <pre className="whitespace-pre-wrap break-words font-sans text-xs sm:text-sm leading-relaxed text-[var(--pb-ink)]">
                      {selectedMessage.bodyText}
                    </pre>
                  </Card>
                </div>
              ) : (
                /* Inbox Search + Filter + List */
                <div className="space-y-3">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void loadMailbox(gmailAccessToken, { q: searchQuery, label: activeLabel });
                    }}
                    className="flex gap-2"
                  >
                    <div className="flex-1 min-w-0">
                      <TextInput
                        type="search"
                        label="Search Gmail messages"
                        isLabelHidden
                        hasClear
                        startIcon={<Search className="w-4 h-4" />}
                        value={searchQuery}
                        onChange={(val) => setSearchQuery(val)}
                        placeholder="Search Gmail (e.g. order, receipt, monstera)…"
                      />
                    </div>
                    <Button type="submit" variant="primary" size="md" label="Search" />
                  </form>

                  <div className="flex flex-wrap gap-1.5">
                    {SYSTEM_FILTER_LABELS.map((item) => (
                      <Button
                        key={item.id}
                        variant={activeLabel === item.id ? 'primary' : 'secondary'}
                        size="sm"
                        label={item.label}
                        onClick={() => {
                          setActiveLabel(item.id);
                          void loadMailbox(gmailAccessToken, { q: searchQuery, label: item.id });
                        }}
                      />
                    ))}
                    {customLabels.map((lbl) => (
                      <Button
                        key={lbl.id}
                        variant={activeLabel === lbl.id ? 'primary' : 'ghost'}
                        size="sm"
                        label={lbl.name}
                        onClick={() => {
                          setActiveLabel(lbl.id);
                          void loadMailbox(gmailAccessToken, { q: searchQuery, label: lbl.id });
                        }}
                      />
                    ))}
                  </div>

                  {gmailLoading || detailLoading ? (
                    <div className="space-y-2.5" aria-busy="true" aria-label="Loading emails">
                      {[1, 2, 3, 4].map((idx) => (
                        <div
                          key={idx}
                          className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-2 animate-pulse"
                        >
                          <div className="h-3.5 w-2/3 rounded bg-[var(--pb-surface-muted)]" />
                          <div className="h-3 w-1/2 rounded bg-[var(--pb-surface-muted)]" />
                          <div className="h-3 w-full rounded bg-[var(--pb-surface-muted)]" />
                        </div>
                      ))}
                    </div>
                  ) : messages.length === 0 ? (
                    <EmptyState
                      isCompact
                      icon={<Inbox className="w-7 h-7" />}
                      title="No Gmail messages matched"
                      description="Try another search query, switch labels, or send a fresh email from Compose."
                    />
                  ) : (
                    <div className="space-y-2">
                      {messages.map((msg) => (
                        <div
                          key={msg.id}
                          className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3.5 flex items-start justify-between gap-3"
                        >
                          <button
                            type="button"
                            onClick={() => void handleOpenMessage(msg)}
                            className="flex-1 min-w-0 text-left space-y-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] rounded-lg"
                          >
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`text-xs truncate ${msg.isUnread ? 'font-extrabold' : 'font-semibold'}`}>
                                {msg.subject}
                              </span>
                              {msg.isUnread && <Badge variant="green" label="Unread" />}
                              {msg.isStarred && <Badge variant="warning" label="Starred" />}
                            </div>
                            <p className="text-[11px] text-[var(--pb-ink-muted)] truncate">{msg.from}</p>
                            {msg.snippet && (
                              <p className="text-xs text-[var(--pb-ink-muted)] line-clamp-2">{msg.snippet}</p>
                            )}
                          </button>

                          <Button
                            variant="ghost"
                            size="sm"
                            isIconOnly
                            icon={<Trash2 className="w-4 h-4 text-[var(--color-text-error)]" />}
                            label={`Trash ${msg.subject}`}
                            onClick={() => requestTrashMessage(msg)}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            ) : tab === 'compose' && gmailAccessToken ? (
              /* Compose & Send View */
              <form onSubmit={requestSendEmail} className="space-y-4">
                {composeErr && (
                  <div role="alert">
                    <Banner status="error" title={composeErr} />
                  </div>
                )}

                <TextInput
                  label="Recipient Email"
                  type="email"
                  isRequired
                  value={toEmail}
                  onChange={(val) => setToEmail(val)}
                  placeholder="customer@example.com"
                />

                <TextInput
                  label="Subject"
                  type="text"
                  isRequired
                  value={subject}
                  onChange={(val) => setSubject(val)}
                  placeholder="Planet Bloom Order Receipt / Care Note"
                />

                <TextArea
                  label="Message"
                  rows={7}
                  isRequired
                  value={bodyText}
                  onChange={(val) => setBodyText(val)}
                  placeholder="Write your email message here…"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[var(--pb-ink-muted)]">
                    You will be asked to confirm before sending.
                  </span>
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={sendingEmail}
                    icon={<Send className="w-4 h-4" />}
                    label="Review & Send"
                  />
                </div>
              </form>
            ) : null}

            {/* Tab 3: Care Journal & Sent Log (Cloud SQL) */}
            {tab === 'journal' && (
              !firebaseUser ? (
                <Card variant="muted" padding={6} className="text-center space-y-4">
                  <div className="space-y-1.5 max-w-md mx-auto">
                    <h3 className="pb-font-display text-lg font-extrabold">
                      Sign in to save your Care Journal
                    </h3>
                    <p className="text-xs text-[var(--pb-ink-muted)] leading-relaxed">
                      Sign in with Google to save botanical care observations and view your sent Gmail receipts in one place.
                    </p>
                  </div>
                  <div className="flex justify-center">
                    <GoogleSignInButton
                      label="Sign in with Google"
                      isLoading={authBusy}
                      onClick={() => void handleConnectGmail()}
                    />
                  </div>
                </Card>
              ) : (
                <div className="space-y-5">
                  {journalError && (
                    <div role="alert">
                      <Banner status="error" title={journalError} />
                    </div>
                  )}

                  <form onSubmit={(e) => void handleAddJournalEntry(e)} className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-4 space-y-3">
                    <h3 className="pb-font-display text-sm font-extrabold">
                      Add Plant Care Observation
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label htmlFor="journal-plant" className="block text-xs font-medium text-[var(--pb-ink)]">
                          Plant
                        </label>
                        <select
                          id="journal-plant"
                          value={newPlantName}
                          onChange={(e) => setNewPlantName(e.target.value)}
                          className="w-full min-h-[40px] rounded-[var(--radius-element)] border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-3 text-xs text-[var(--pb-ink)]"
                        >
                          {PLANTS.map((p) => (
                            <option key={p.id} value={p.name}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="journal-date" className="block text-xs font-medium text-[var(--pb-ink)]">
                          Care Date
                        </label>
                        <input
                          id="journal-date"
                          type="date"
                          value={newCareDate}
                          onChange={(e) => setNewCareDate(e.target.value)}
                          className="w-full min-h-[40px] rounded-[var(--radius-element)] border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-3 text-xs text-[var(--pb-ink)]"
                        />
                      </div>
                    </div>
                    <TextArea
                      label="Care note"
                      rows={2}
                      value={newCareNote}
                      onChange={(val) => setNewCareNote(val)}
                      placeholder="e.g. Repotted with cocopeat + perlite mix; new leaf unfurling."
                    />
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        isLoading={savingJournal}
                        icon={<Plus className="w-3.5 h-3.5" />}
                        label="Save Note"
                      />
                    </div>
                  </form>

                  <div className="space-y-2.5">
                    <h3 className="pb-font-display text-sm font-extrabold">
                      Saved Care Notes ({journalEntries.length})
                    </h3>
                    {journalLoading ? (
                      <div className="space-y-2 animate-pulse" aria-busy="true">
                        <div className="h-14 rounded-2xl bg-[var(--pb-surface-muted)]" />
                        <div className="h-14 rounded-2xl bg-[var(--pb-surface-muted)]" />
                      </div>
                    ) : journalEntries.length === 0 ? (
                      <EmptyState
                        isCompact
                        title="No care notes yet"
                        description="Log watering milestones, repotting dates, or fertilizer schedules above."
                      />
                    ) : (
                      journalEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3.5 flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold">{entry.plantName}</span>
                              <Badge variant="green" label={entry.careDate} />
                            </div>
                            <p className="text-[var(--pb-ink-muted)] leading-relaxed">{entry.note}</p>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            isIconOnly
                            icon={<Trash2 className="w-3.5 h-3.5 text-[var(--color-text-error)]" />}
                            label={`Delete note for ${entry.plantName}`}
                            onClick={() => requestDeleteJournal(entry)}
                          />
                        </div>
                      ))
                    )}
                  </div>

                  <Divider />

                  <div className="space-y-2.5">
                    <h3 className="pb-font-display text-sm font-extrabold">
                      Sent Email Activity ({gmailLogs.length})
                    </h3>
                    {gmailLogs.length === 0 ? (
                      <p className="text-xs text-[var(--pb-ink-muted)]">
                        Emails sent from Planet Bloom via Gmail will be recorded here for your reference.
                      </p>
                    ) : (
                      gmailLogs.map((log) => (
                        <div
                          key={log.id}
                          className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="font-bold truncate">{log.subject}</span>
                            <Badge variant="success" label={log.status} />
                          </div>
                          <p className="text-[11px] text-[var(--pb-ink-muted)] truncate">
                            To: {log.recipientEmail}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      </Drawer>

      <ConfirmModal
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title || 'Confirm action'}
        description={pendingConfirm?.description || ''}
        confirmLabel={pendingConfirm?.confirmLabel || 'Confirm'}
        destructive={pendingConfirm?.destructive}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          const run = pendingConfirm?.action;
          setPendingConfirm(null);
          if (run) void run();
        }}
      />
    </>
  );
};
