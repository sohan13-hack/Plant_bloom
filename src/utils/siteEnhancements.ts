export const SITE_CONFIG = {
  brand: 'Planet Bloom',
  siteUrl: 'https://plant-bloom.sohanjana2013.workers.dev',
  address: 'QQQP+78F Raghurampur, West Bengal, India',
  lastUpdated: '27 Dec 2026',
  // TODO: Provide your real business contact details and analytics ID below.
  phoneE164: '', // TODO: e.g. '+919876543210' (international format, no spaces)
  phoneDisplay: '', // TODO: e.g. '+91 98765 43210'
  whatsappNumber: '', // TODO: e.g. '919876543210' (digits only, with country code)
  email: '', // TODO: e.g. 'hello@planetbloom.in'
  analyticsMeasurementId: '', // TODO: e.g. 'G-XXXXXXXXXX' (only loads after cookie acceptance)
  privacyPolicyUrl: '', // TODO: Replace with hosted privacy policy URL when published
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
 * Loads optional analytics scripts ONLY after explicit consent AND once a real
 * analyticsMeasurementId is configured in SITE_CONFIG.
 */
export function loadOptionalAnalytics(choice: CookieConsentChoice): void {
  if (choice !== 'accepted') return;
  const id = SITE_CONFIG.analyticsMeasurementId.trim();
  if (!id || typeof document === 'undefined') return;
  if (document.getElementById('pb-ga-script')) return;

  const s = document.createElement('script');
  s.id = 'pb-ga-script';
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);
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
