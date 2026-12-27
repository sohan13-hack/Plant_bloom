import React, { useEffect, useRef, useState } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Text } from '@astryxdesign/core/Text';
import {
  ArrowUp,
  Check,
  Cookie,
  Copy,
  Mail,
  MessageSquare,
  Phone,
  X,
} from 'lucide-react';
import {
  CookieConsentChoice,
  copyTextWithFallback,
  getCookieConsent,
  getStoredUtmParams,
  loadOptionalAnalytics,
  setCookieConsent,
  SITE_CONFIG,
} from '../utils/siteEnhancements';
import type { PolicyTab } from './PolicyHubModal';

/** Fixed top scroll progress indicator */
export const ScrollProgressBar: React.FC = () => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const update = () => {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      setProgress(Math.min(100, Math.max(0, (scrollTop / max) * 100)));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[3px] z-[60] pointer-events-none bg-transparent"
    >
      <div
        className="h-full bg-gradient-to-r from-[#3e481d] via-[#5a6b2a] to-[#c6ff3d] transition-[width] duration-75"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
};

/** Scroll-to-top button built with Astryx Button */
export const BackToTopButton: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible((window.scrollY || document.documentElement.scrollTop) > 260);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  const scrollUp = () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <div className="fixed bottom-[calc(118px+var(--pb-cookie-offset,0px)+env(safe-area-inset-bottom,0px))] right-3 sm:right-5 z-[82]">
      <Button
        variant="secondary"
        size="lg"
        elevation="high"
        isIconOnly
        icon={<ArrowUp className="w-5 h-5" aria-hidden="true" />}
        label="Scroll to top"
        tooltip="Back to top"
        onClick={scrollUp}
      />
    </div>
  );
};

/** Floating contact menu placed bottom-left above taskbar & cookie dock */
interface FloatingContactMenuProps {
  onJumpToSupport: () => void;
  onOpenPolicy: (tab: PolicyTab) => void;
}

export const FloatingContactMenu: React.FC<FloatingContactMenuProps> = ({
  onJumpToSupport,
  onOpenPolicy,
}) => {
  const [open, setOpen] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onOutside);
    };
  }, [open]);

  const hasPhone = Boolean(SITE_CONFIG.phoneE164.trim());
  const hasWhatsapp = Boolean(SITE_CONFIG.whatsappNumber.trim());
  const hasEmail = Boolean(SITE_CONFIG.email.trim());

  return (
    <div
      ref={wrapRef}
      className="fixed bottom-[calc(64px+var(--pb-cookie-offset,0px)+env(safe-area-inset-bottom,0px))] left-3 sm:left-5 z-[84] flex flex-col items-start gap-2"
    >
      {open && (
        <div role="dialog" aria-label="Quick contact options">
          <Card
            elevation="high"
            padding={2}
            className="w-[min(272px,calc(100vw-24px))] max-h-[60dvh] overflow-y-auto space-y-1.5"
          >
            <p className="px-2 pt-0.5 pb-font-pixel text-[9px] tracking-widest text-[var(--pb-ink-muted)]">
              CONTACT NURSERY
            </p>
            {hasPhone && (
              <Button
                variant="ghost"
                size="md"
                width="100%"
                href={`tel:${SITE_CONFIG.phoneE164}`}
                icon={<Phone className="w-4 h-4 shrink-0" />}
                label={`Call ${SITE_CONFIG.phoneDisplay || SITE_CONFIG.phoneE164}`}
                className="justify-start"
              />
            )}
            {hasWhatsapp && (
              <Button
                variant="ghost"
                size="md"
                width="100%"
                href={`https://wa.me/${SITE_CONFIG.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                icon={<MessageSquare className="w-4 h-4 shrink-0" />}
                label="Chat on WhatsApp"
                className="justify-start"
              />
            )}
            {hasEmail && (
              <Button
                variant="ghost"
                size="md"
                width="100%"
                href={`mailto:${SITE_CONFIG.email}`}
                icon={<Mail className="w-4 h-4 shrink-0" />}
                label={SITE_CONFIG.email}
                className="justify-start"
              />
            )}
            <Button
              variant="primary"
              size="md"
              width="100%"
              icon={<Mail className="w-4 h-4 shrink-0" />}
              label="Leaf Message Box"
              onClick={() => {
                setOpen(false);
                onJumpToSupport();
              }}
            />
            <Button
              variant="secondary"
              size="sm"
              width="100%"
              label="Policies & Grievance Desk"
              onClick={() => {
                setOpen(false);
                onOpenPolicy('grievance');
              }}
            />
            <Button
              variant="ghost"
              size="sm"
              width="100%"
              icon={copiedAddr ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
              label={copiedAddr ? 'Address copied!' : 'Copy nursery address'}
              className="justify-start"
              onClick={async () => {
                const ok = await copyTextWithFallback(SITE_CONFIG.address);
                if (ok) {
                  setCopiedAddr(true);
                  window.setTimeout(() => setCopiedAddr(false), 2000);
                }
              }}
            />
            {!hasPhone && !hasWhatsapp && !hasEmail && (
              <Text as="p" type="supporting" size="xsm" color="secondary" className="px-2 pt-0.5 block">
                Live phone/WhatsApp links appear automatically once configured in store settings.
              </Text>
            )}
          </Card>
        </div>
      )}

      <Button
        variant="secondary"
        size="lg"
        elevation="high"
        isIconOnly
        icon={open ? <X className="w-5 h-5" aria-hidden="true" /> : <Phone className="w-4 h-4" aria-hidden="true" />}
        label={open ? 'Close contact options' : 'Open contact options'}
        aria-expanded={open}
        tooltip={open ? 'Close contact menu' : 'Contact Nursery'}
        onClick={() => setOpen((o) => !o)}
      />
    </div>
  );
};

/** Equal-choice Cookie Consent Banner using Astryx Banner & Button */
interface CookieConsentBannerProps {
  onOpenPolicy: (tab: PolicyTab) => void;
}

export const CookieConsentBanner: React.FC<CookieConsentBannerProps> = ({
  onOpenPolicy,
}) => {
  const [choice, setChoice] = useState<CookieConsentChoice>(() => getCookieConsent());

  useEffect(() => {
    if (choice === 'accepted') loadOptionalAnalytics('accepted');
    const applyOffset = () => {
      const mobile = window.innerWidth < 640;
      document.documentElement.style.setProperty(
        '--pb-cookie-offset',
        choice === null ? (mobile ? '132px' : '94px') : '0px',
      );
    };
    applyOffset();
    window.addEventListener('resize', applyOffset, { passive: true });
    return () => {
      window.removeEventListener('resize', applyOffset);
      document.documentElement.style.setProperty('--pb-cookie-offset', '0px');
    };
  }, [choice]);

  if (choice !== null) return null;

  const choose = (val: 'accepted' | 'declined') => {
    setCookieConsent(val);
    setChoice(val);
  };

  return (
    <div
      role="region"
      aria-label="Cookie preferences"
      className="fixed bottom-[calc(58px+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-[90] w-[min(700px,calc(100vw-16px))]"
    >
      <Banner
        status="info"
        container="card"
        elevation="high"
        icon={<Cookie className="w-5 h-5 shrink-0" aria-hidden="true" />}
        title="Cookie & Privacy Choices"
        description={
          <span>
            Essential storage saves your cart and theme. Analytics stay off unless accepted.{' '}
            <button
              type="button"
              onClick={() => onOpenPolicy('privacy')}
              className="underline font-bold cursor-pointer hover:opacity-80"
            >
              Privacy
            </button>{' '}
            ·{' '}
            <button
              type="button"
              onClick={() => onOpenPolicy('cookie')}
              className="underline font-bold cursor-pointer hover:opacity-80"
            >
              Cookies
            </button>
          </span>
        }
        endContent={
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <Button
              variant="secondary"
              size="sm"
              label="Decline"
              onClick={() => choose('declined')}
            />
            <Button
              variant="secondary"
              size="sm"
              label="Accept"
              onClick={() => choose('accepted')}
            />
          </div>
        }
      />
    </div>
  );
};

/** Accessible Confirmation Modal backed by Astryx AlertDialog */
interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}) => {
  return (
    <AlertDialog
      isOpen={open}
      onOpenChange={(next) => {
        if (!next) onCancel();
      }}
      title={title}
      description={description}
      actionLabel={confirmLabel}
      cancelLabel={cancelLabel}
      actionVariant={destructive ? 'destructive' : 'primary'}
      onAction={onConfirm}
    />
  );
};

/** Hidden UTM fields captured from URL into sessionStorage */
export const UtmHiddenInputs: React.FC = () => {
  const utm = getStoredUtmParams();
  return (
    <>
      <input type="hidden" name="utm_source" value={utm.utm_source} />
      <input type="hidden" name="utm_medium" value={utm.utm_medium} />
      <input type="hidden" name="utm_campaign" value={utm.utm_campaign} />
      <input type="hidden" name="utm_term" value={utm.utm_term} />
      <input type="hidden" name="utm_content" value={utm.utm_content} />
    </>
  );
};
