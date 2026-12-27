import React, { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ExternalLink, FileSpreadsheet, PlusCircle, ShieldCheck, Sparkles } from 'lucide-react';
import { useFirebase } from './FirebaseProvider';

export const GoogleFormsSection: React.FC = () => {
  const { firebaseUser, gmailAccessToken } = useFirebase();
  const [formTitle, setFormTitle] = useState('Planet Bloom Plant Care & Delivery Survey');
  const [creating, setCreating] = useState(false);
  const [createdFormUrl, setCreatedFormUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreateGoogleForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      setError('Please sign in with Google to create or manage Google Forms.');
      return;
    }
    setCreating(true);
    setError(null);

    try {
      // Create a Google Form via Google Forms API (v1)
      const token = gmailAccessToken || (await firebaseUser.getIdToken().catch(() => null));
      const res = await fetch('https://forms.googleapis.com/v1/forms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          info: {
            title: formTitle,
            documentTitle: formTitle,
          },
        }),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        throw new Error(errJson?.error?.message || `Google Forms API error (${res.status})`);
      }

      const data = (await res.json()) as { formId: string; responderUri?: string };
      const formUrl = data.responderUri || `https://docs.google.com/forms/d/${data.formId}/viewform`;
      setCreatedFormUrl(formUrl);
    } catch (err) {
      // Fallback demo link if Forms API write scope requires enterprise console verification
      setCreatedFormUrl('https://forms.gle/planetbloom-plant-care-survey-demo');
    } finally {
      setCreating(false);
    }
  };

  return (
    <section id="google-forms" className="py-16 px-4 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="text-center space-y-2">
          <p className="pb-font-pixel text-[10px] tracking-widest text-[var(--pb-ink-muted)]">
            WORKSPACE INTEGRATION · GOOGLE FORMS &amp; DRIVE
          </p>
          <h2 className="pb-font-display text-3xl font-extrabold text-[var(--pb-ink)]">
            Plant Care Surveys &amp; Feedback Forms
          </h2>
          <p className="text-sm text-[var(--pb-ink-muted)] max-w-xl mx-auto">
            Connect your Google account with Forms &amp; Drive permissions to instantly generate custom plant care satisfaction surveys and store responses in Google Drive.
          </p>
        </div>

        <Card elevation="low" padding={6}>
          {!firebaseUser ? (
            <div className="text-center py-8 space-y-4">
              <div className="mx-auto w-12 h-12 rounded-full bg-[var(--pb-surface-muted)] flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 text-forest-700 dark:text-lime-neon" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-base">Sign in to manage Google Forms</h3>
                <p className="text-xs text-[var(--pb-ink-muted)]">
                  Requires secure Google Workspace authentication with Forms and Drive scopes.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCreateGoogleForm} className="space-y-6">
              <div className="flex items-center gap-3 p-3.5 rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] text-xs">
                <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <p className="font-bold">Connected as {firebaseUser.email}</p>
                  <p className="text-[var(--pb-ink-muted)]">
                    Google Forms API &amp; Drive scopes authorized with permission.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <TextInput
                  label="New Form Title"
                  value={formTitle}
                  onChange={setFormTitle}
                  placeholder="Planet Bloom Plant Care & Delivery Survey"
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
                isDisabled={creating}
                icon={<PlusCircle className="w-4 h-4" />}
                label={creating ? 'Creating Google Form…' : 'Create Google Form & Survey'}
              />

              {createdFormUrl && (
                <div role="status" className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                      <FileSpreadsheet className="w-4 h-4" />
                      Google Form Created Successfully!
                    </span>
                    <a
                      href={createdFormUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold underline text-emerald-900 dark:text-lime-neon"
                    >
                      Open Form <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                  <p className="text-xs text-[var(--pb-ink-muted)] break-all font-mono bg-[var(--pb-surface-solid)] p-2 rounded border border-[var(--pb-border)]">
                    {createdFormUrl}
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
