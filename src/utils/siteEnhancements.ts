export const SITE_CONFIG = {
  brand: 'Planet Bloom',
  founder: 'Sohan Jana',
  siteUrl: 'https://plant-bloom.sohanjana2013.workers.dev',
  address: 'QQQP+78F Raghurampur, Paschim Medinipur, West Bengal 721101, India',
  lastUpdated: '27 Dec 2026',
  // Business contact & compliance details — populate with verified live details before commercial launch
  legalEntityName: '', // Owner/CA confirm: Proprietor / Registered Firm name
  gstin: '', // Owner/CA confirm: 15-digit GSTIN or unregistered/composition status
  phoneE164: '', // Owner confirm: e.g. '+919876543210'
  phoneDisplay: '', // Owner confirm: e.g. '+91 98765 43210'
  whatsappNumber: '', // Owner confirm: digits with country code e.g. '919876543210'
  email: '', // Owner confirm: e.g. 'support@planetbloom.in'
  analyticsMeasurementId: '', // Owner confirm: GA4 Measurement ID e.g. 'G-XXXXXXXXXX'
  privacyPolicyUrl: '/#policies',
};

export type UtmParams = {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_term: string;
  utm_content: string;
};

const UTM_KEYS: (keyof UtmParams)[] = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
];

const UTM_STORAGE_KEY = 'pb_utm_session';
const CONSENT_STORAGE_KEY = 'pb_cookie_consent';

export type CookieConsentChoice = 'accepted' | 'declined' | null;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function captureUtmParams(): UtmParams {
  const existing = getStoredUtmParams();
  if (typeof window === 'undefined') return existing;
  const search = new URLSearchParams(window.location.search);
  let changed = false;
  const next: UtmParams = { ...existing };

  for (const key of UTM_KEYS) {
    const raw = search.get(key);
    if (raw && raw.trim()) {
      next[key] = raw.trim().slice(0, 120);
      changed = true;
    }
  }

  if (changed) {
    try {
      window.sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
  return next;
}

export function getStoredUtmParams(): UtmParams {
  const empty: UtmParams = {
    utm_source: '',
    utm_medium: '',
    utm_campaign: '',
    utm_term: '',
    utm_content: '',
  };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = window.sessionStorage.getItem(UTM_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<UtmParams>;
    return {
      utm_source: typeof parsed.utm_source === 'string' ? parsed.utm_source : '',
      utm_medium: typeof parsed.utm_medium === 'string' ? parsed.utm_medium : '',
      utm_campaign: typeof parsed.utm_campaign === 'string' ? parsed.utm_campaign : '',
      utm_term: typeof parsed.utm_term === 'string' ? parsed.utm_term : '',
      utm_content: typeof parsed.utm_content === 'string' ? parsed.utm_content : '',
    };
  } catch {
    return empty;
  }
}

export function getCookieConsent(): CookieConsentChoice {
  if (typeof window === 'undefined') return null;
  try {
    const v = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return v === 'accepted' || v === 'declined' ? v : null;
  } catch {
    return null;
  }
}

export function setCookieConsent(choice: 'accepted' | 'declined'): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
  } catch {
    // Ignore storage failures
  }
  if (choice === 'accepted') {
    loadOptionalAnalytics(choice);
  }
}

/**
 * Loads and configures GA4 strictly AFTER explicit cookie consent AND when a real
 * analyticsMeasurementId (G-...) is configured in SITE_CONFIG.
 * Includes captured session UTM parameters cleanly without storing cookies beforehand.
 */
export function loadOptionalAnalytics(choice: CookieConsentChoice): void {
  if (choice !== 'accepted') return;
  const id = SITE_CONFIG.analyticsMeasurementId.trim();
  if (!id || typeof document === 'undefined' || typeof window === 'undefined') return;

  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) {
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
  }

  if (!document.getElementById('pb-ga-script')) {
    const s = document.createElement('script');
    s.id = 'pb-ga-script';
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(s);

    const utm = getStoredUtmParams();
    window.gtag('js', new Date());
    window.gtag('config', id, {
      anonymize_ip: true,
      page_path: window.location.pathname,
      ...(utm.utm_source ? { campaign_source: utm.utm_source } : {}),
      ...(utm.utm_medium ? { campaign_medium: utm.utm_medium } : {}),
      ...(utm.utm_campaign ? { campaign_name: utm.utm_campaign } : {}),
    });
  }
}

export function trackAnalyticsEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>,
): void {
  if (typeof window === 'undefined') return;
  if (getCookieConsent() !== 'accepted') return;
  if (!SITE_CONFIG.analyticsMeasurementId.trim() || typeof window.gtag !== 'function') return;
  window.gtag('event', eventName, params || {});
}

/**
 * Copies text using the modern Clipboard API with a legacy textarea fallback.
 */
export async function copyTextWithFallback(text: string): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy fallback
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
