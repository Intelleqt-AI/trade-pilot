import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { MARKETING_URL } from '@/lib/siteUrl';
import { CONSENT_EVENT, flushConversions, loadAnalytics, readConsent, trackPageView, writeConsent, type Consent } from '@/lib/tracking';

const HOMEOWNER_TITLE = 'Get Quotes from Verified Local Trades | Trade Pilot';
const TRADE_JOIN_TITLE = 'Join Trade Pilot as a Tradesperson';

const titleFor = (pathname: string) => {
  if (/^\/trades\/join\/?$/.test(pathname)) return TRADE_JOIN_TITLE;
  if (pathname === '/join' || pathname === '/join/' || pathname === '/dashboard' || pathname.startsWith('/homeowner')) return HOMEOWNER_TITLE;
  return 'Trade Pilot';
};

/** Per-route page title, the cookie banner, and consent-gated analytics and page views. Render inside the router. */
const Tracking = () => {
  const { pathname, search } = useLocation();
  const [consent, setConsent] = useState<Consent | null>(readConsent);

  useEffect(() => {
    const onConsent = (event: Event) => setConsent((event as CustomEvent<Consent>).detail);
    window.addEventListener(CONSENT_EVENT, onConsent);
    return () => window.removeEventListener(CONSENT_EVENT, onConsent);
  }, []);

  useEffect(() => {
    document.title = titleFor(pathname);
  }, [pathname]);

  useEffect(() => {
    loadAnalytics(consent);
    trackPageView();
    flushConversions();
    // `search` is read by the guards inside these calls; a page view is one per path.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consent, pathname]);

  if (consent !== null) return null;
  return (
    <section aria-label="Cookie choices" className="fixed inset-x-0 bottom-0 z-[100] border-t border-border bg-background p-4 text-foreground shadow-lg">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-sm leading-6">
          We use essential cookies to run the site. With your consent we also use analytics cookies, and marketing cookies to measure our ads.{' '}
          <a href={`${MARKETING_URL}/privacy`} target="_blank" rel="noreferrer" className="underline underline-offset-4">Privacy policy</a>
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:shrink-0">
          <Button type="button" variant="outline" onClick={() => writeConsent('essential')}>Essential only</Button>
          <Button type="button" variant="outline" onClick={() => writeConsent('analytics')}>Accept analytics</Button>
          <Button type="button" onClick={() => writeConsent('all')}>Accept all</Button>
        </div>
      </div>
    </section>
  );
};

export default Tracking;
