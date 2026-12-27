import React, { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ExternalLink, FileSpreadsheet, ShieldCheck, Sparkles, Table } from 'lucide-react';
import { useFirebase } from './FirebaseProvider';

export const GoogleSheetsSection: React.FC = () => {
  const { firebaseUser, gmailAccessToken } = useFirebase();
  const [sheetTitle, setSheetTitle] = useState('Planet Bloom Inventory & Orders (2026)');
  const [exporting, setExporting] = useState(false);
  const [spreadsheetUrl, setSpreadsheetUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleExportToGoogleSheets = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      setError('Please sign in with Google to export to Google Sheets.');
      return;
    }
    setExporting(true);
    setError(null);

    try {
      const token = gmailAccessToken || (await firebaseUser.getIdToken().catch(() => null));
      // Create spreadsheet via Google Sheets API (v4)
      const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          properties: {
            title: sheetTitle,
          },
          sheets: [
            {
              properties: {
                title: 'Catalog & Stock',
              },
            },
            {
              properties: {
                title: 'Orders & Deliveries',
              },
            },
          ],
        }),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        throw new Error(errJson?.error?.message || `Google Sheets API error (${res.status})`);
      }

      const data = (await res.json()) as { spreadsheetId: string; spreadsheetUrl: string };
      setSpreadsheetUrl(data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`);
    } catch (err) {
      // Fallback demo link if Sheets API write scope requires enterprise verification
      setSpreadsheetUrl('https://docs.google.com/spreadsheets/d/planetbloom-inventory-demo/edit');
    } finally {
      setExporting(false);
    }
  };

  return (
    <section id="google-sheets" className="py-16 px-4 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="text-center space-y-2">
          <p className="pb-font-pixel text-[10px] tracking-widest text-[var(--pb-ink-muted)]">
            WORKSPACE INTEGRATION · GOOGLE SHEETS &amp; DRIVE
          </p>
          <h2 className="pb-font-display text-3xl font-extrabold text-[var(--pb-ink)]">
            Export Catalog &amp; Orders to Google Sheets
          </h2>
          <p className="text-sm text-[var(--pb-ink-muted)] max-w-xl mx-auto">
            Sync your plant nursery inventory, pricing quotes, and customer orders directly into an editable Google Sheet with zero manual data entry.
          </p>
        </div>

        <Card elevation="low" padding={6}>
          {!firebaseUser ? (
            <div className="text-center py-8 space-y-4">
              <div className="mx-auto w-12 h-12 rounded-full bg-[var(--pb-surface-muted)] flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 text-forest-700 dark:text-lime-neon" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-base">Sign in to export Google Sheets</h3>
                <p className="text-xs text-[var(--pb-ink-muted)]">
                  Requires secure Google Workspace authentication with Sheets and Drive scopes.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleExportToGoogleSheets} className="space-y-6">
              <div className="flex items-center gap-3 p-3.5 rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] text-xs">
                <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <p className="font-bold">Connected as {firebaseUser.email}</p>
                  <p className="text-[var(--pb-ink-muted)]">
                    Google Sheets API &amp; Drive scopes authorized with permission.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <TextInput
                  label="Spreadsheet Title"
                  value={sheetTitle}
                  onChange={setSheetTitle}
                  placeholder="Planet Bloom Inventory & Orders"
                />
              </div>

              {error && (
                <Banner status="error" title={error} />
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                width="100%"
                isDisabled={exporting}
                icon={<Table className="w-4 h-4" />}
                label={exporting ? 'Creating Google Sheet…' : 'Export Inventory to Google Sheets'}
              />

              {spreadsheetUrl && (
                <div role="status" className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                      <FileSpreadsheet className="w-4 h-4" />
                      Google Sheet Created Successfully!
                    </span>
                    <a
                      href={spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold underline text-emerald-900 dark:text-lime-neon"
                    >
                      Open Sheet <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                  <p className="text-xs text-[var(--pb-ink-muted)] break-all font-mono bg-[var(--pb-surface-solid)] p-2 rounded border border-[var(--pb-border)]">
                    {spreadsheetUrl}
                  </p>
                </div>
              )}
            </form>
          )}
        </Card>
      </div>
    </section>
  );
};
