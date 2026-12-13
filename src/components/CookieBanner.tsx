'use client';

import { cookieBannerCopy } from '@/content/common';
import { readBrandStorage } from '@/lib/browserStorage';

import Link from 'next/link';
import { useEffect, useState } from 'react';

const NOTICE_KEY = 'abraxdice:cookie-notice:v1';

export default function CookieBanner({ placement = 'floating' }: { placement?: 'floating' | 'docked' }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try { setVisible(readBrandStorage(NOTICE_KEY) !== '1'); }
    catch { setVisible(true); }
  }, []);

  function acknowledge() {
    try { localStorage.setItem(NOTICE_KEY, '1'); }
    catch { /* The notice can still be dismissed for this visit. */ }
    setVisible(false);
  }

  if (!visible) return null;

  const docked = placement === 'docked';
  const notice = <aside className={docked ? 'cookie-notice' : 'cookie-banner stack'} aria-label={cookieBannerCopy.label}>
    <p>{docked ? cookieBannerCopy.shortText : cookieBannerCopy.text}</p>
    <div className={docked ? 'cookie-notice-actions' : 'cookie-banner-actions cluster'}>
      <Link href="/cookies">{docked ? cookieBannerCopy.policy : cookieBannerCopy.learn}</Link>
      <button className={docked ? 'button cookie-notice-dismiss' : 'button button-black'} type="button" onClick={acknowledge}>
        {docked ? cookieBannerCopy.dismiss : cookieBannerCopy.accept}
      </button>
    </div>
  </aside>;
  return docked ? <div className="cookie-notice-slot">{notice}</div> : notice;
}
