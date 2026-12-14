'use client';

import { cookieBannerCopy } from '@/content/common';
import { readBrandStorage } from '@/lib/browserStorage';

import Link from 'next/link';
import { useEffect, useState } from 'react';

const NOTICE_KEY = 'abraxdice:cookie-notice:v1';

export default function CookieBanner() {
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

  return <div className="cookie-notice-slot">
    <aside className="cookie-notice" aria-label={cookieBannerCopy.label}>
      <p>{cookieBannerCopy.shortText}</p>
      <div className="cookie-notice-actions">
        <Link href="/cookies">{cookieBannerCopy.policy}</Link>
        <button className="button cookie-notice-dismiss" type="button" onClick={acknowledge}>{cookieBannerCopy.dismiss}</button>
      </div>
    </aside>
  </div>;
}
