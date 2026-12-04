// Campaign attribution, cookie consent, Google Analytics and the Meta pixel for the app.
// Shares its cookies (tp_attr, tp_consent) with www.mytradepilot.io.
//
// Rules: nothing from Google or Meta loads before the matching consent; no names, emails, phone numbers,
// postcodes or passwords are sent to Meta (no advanced matching, automatic collection off); and nothing is
// sent from a URL that carries an email address, token or postcode.
import { intentFromParams, writeJobIntent } from '@/lib/jobIntent';

export type Consent = 'essential' | 'analytics' | 'all';

const CONSENT_COOKIE = 'tp_consent';
const ATTRIBUTION_COOKIE = 'tp_attr';
const ATTRIBUTION_STASH = 'tp_attribution';
const PENDING_STASH = 'tp_pending_events';
export const CONSENT_EVENT = 'tp:consent';

const ATTRIBUTION_KEYS = ['src', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid'] as const;
export type Attribution = Partial<Record<(typeof ATTRIBUTION_KEYS)[number], string>>;

const PIXEL_ID = import.meta.env.VITE_META_PIXEL_ID as string | undefined;
const GA_ID = (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined) || 'G-4VLKB52VYB';

/* ---------------------------------- cookies --------------------------------- */

const readCookie = (name: string): string | null => {
  const match = document.cookie.split('; ').find(part => part.startsWith(`${name}=`));
  if (!match) return null;
  try {
    return decodeURIComponent(match.slice(name.length + 1));
  } catch {
    return null;
  }
};

const writeCookie = (name: string, value: string, days: number) => {
  const host = window.location.hostname;
  const domain = host === 'mytradepilot.io' || host.endsWith('.mytradepilot.io') ? '; domain=.mytradepilot.io' : '';
  const secure = window.location.protocol === 'https:' ? '; secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${days * 86400}; path=/; samesite=lax${domain}${secure}`;
};

const readJson = <T>(raw: string | null, fallback: T): T => {
  try {
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const stash = {
  get: (key: string) => {
    try { return sessionStorage.getItem(key); } catch { return null; }
  },
  set: (key: string, value: string) => {
    try { sessionStorage.setItem(key, value); } catch { /* storage disabled */ }
  },
};

/* -------------------------------- attribution ------------------------------- */

/** The source values for this visit: from the entry URL, else the shared first-touch cookie. */
export const getAttribution = (): Attribution => readJson<Attribution>(stash.get(ATTRIBUTION_STASH), {});

const captureAttribution = (params: URLSearchParams) => {
  const fromUrl: Attribution = {};
  for (const key of ATTRIBUTION_KEYS) {
    const value = params.get(key)?.trim();
    if (value) fromUrl[key] = value.slice(0, 500);
  }
  const cookie = readJson<Attribution>(readCookie(ATTRIBUTION_COOKIE), {});
  const merged = { ...cookie, ...getAttribution(), ...fromUrl };
  if (Object.keys(merged).length) stash.set(ATTRIBUTION_STASH, JSON.stringify(merged));
  // First touch: only create the shared cookie if no earlier visit did (someone may land on the app directly).
  const { src: _src, ...tags } = fromUrl;
  if (Object.keys(tags).length && !Object.keys(cookie).length) writeCookie(ATTRIBUTION_COOKIE, JSON.stringify(tags), 30);
};

/**
 * Run once, before React renders. Keeps the campaign tags, and moves the homeowner's postcode out of the
 * address bar (into the job intent) so it never reaches analytics or ad tools as part of a page URL.
 */
export function prepareEntry(): void {
  const url = new URL(window.location.href);
  captureAttribution(url.searchParams);
  if (url.pathname.replace(/\/$/, '') === '/join' && url.searchParams.has('postcode')) {
    writeJobIntent(intentFromParams(url.searchParams));
    url.searchParams.delete('postcode');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  }
}

/* ---------------------------------- consent --------------------------------- */

export const readConsent = (): Consent | null => {
  const value = readCookie(CONSENT_COOKIE);
  return value === 'essential' || value === 'analytics' || value === 'all' ? value : null;
};

export const writeConsent = (consent: Consent) => {
  writeCookie(CONSENT_COOKIE, consent, 180);
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: consent }));
};

/* ------------------------------ Google and Meta ----------------------------- */

const isSensitiveUrl = () => /[?&](email|token|pending_token|postcode)=/.test(window.location.search);

const addScript = (id: string, src: string) => {
  if (document.getElementById(id)) return;
  const script = document.createElement('script');
  script.id = id;
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
};

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...args: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown };
type TagWindow = Window & { dataLayer?: unknown[]; fbq?: Fbq; _fbq?: Fbq };

/** Google Analytics, only with analytics consent. */
export function loadAnalytics(consent: Consent | null): void {
  if ((consent !== 'analytics' && consent !== 'all') || isSensitiveUrl() || document.getElementById('ga')) return;
  const w = window as TagWindow;
  const dataLayer = (w.dataLayer = w.dataLayer || []);
  // gtag.js reads the `arguments` object itself, so push that rather than an array.
  function gtag(..._args: unknown[]) {
    // eslint-disable-next-line prefer-rest-params
    dataLayer.push(arguments);
  }
  gtag('js', new Date());
  gtag('config', GA_ID);
  addScript('ga', `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`);
}

const pixel = (): Fbq | null => {
  if (!PIXEL_ID) return null;
  const w = window as TagWindow;
  if (!w.fbq) {
    const fbq: Fbq = (...args: unknown[]) => {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue!.push(args);
    };
    fbq.queue = [];
    fbq.loaded = true;
    fbq.version = '2.0';
    fbq.push = fbq;
    w.fbq = fbq;
    w._fbq = fbq;
    addScript('meta-pixel', 'https://connect.facebook.net/en_US/fbevents.js');
    fbq('set', 'autoConfig', false, PIXEL_ID);
    fbq('init', PIXEL_ID);
  }
  return w.fbq!;
};

interface Conversion {
  event: 'CompleteRegistration' | 'Lead';
  data: Record<string, string>;
  eventId: string;
}

const canTrack = () => !!PIXEL_ID && readConsent() === 'all';

export function trackPageView(): void {
  if (!canTrack() || isSensitiveUrl()) return;
  pixel()?.('track', 'PageView');
}

const send = ({ event, data, eventId }: Conversion) => pixel()?.('track', event, data, { eventID: eventId });

/** Send conversions held back because they happened on a sensitive URL. */
export function flushConversions(): void {
  if (!canTrack() || isSensitiveUrl()) return;
  const pending = readJson<Conversion[]>(stash.get(PENDING_STASH), []);
  if (!pending.length) return;
  stash.set(PENDING_STASH, '[]');
  pending.forEach(send);
}

/** Record a conversion once, only with marketing consent and a pixel ID. */
function trackConversion(conversion: Conversion): void {
  if (!canTrack() || !conversion.eventId) return;
  const key = `tp_sent_${conversion.event}_${conversion.eventId}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
  } catch { /* storage disabled: send anyway */ }
  if (isSensitiveUrl()) {
    stash.set(PENDING_STASH, JSON.stringify([...readJson<Conversion[]>(stash.get(PENDING_STASH), []), conversion]));
    return;
  }
  send(conversion);
}

export const trackTradeSignup = (accountId?: string | number) =>
  trackConversion({ event: 'CompleteRegistration', data: { content_name: 'trade_signup' }, eventId: String(accountId ?? '') });

export const trackJobPosted = (jobId: string | number | undefined, trade: string) =>
  trackConversion({ event: 'Lead', data: { content_name: 'job_posted', content_category: trade }, eventId: String(jobId ?? '') });
