'use client';

import { constructorCopy } from '@/content/constructor';
import Link from 'next/link';
import { useEffect } from 'react';

// Compatibility with links saved before the route was renamed.
export default function LegacyConfigurePage() {
  useEffect(() => {
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
    window.location.replace(basePath + '/constructor/' + window.location.search + window.location.hash);
  }, []);

  return <section className="wrapper section page-section stack">
    <h1>{constructorCopy.legacyTitle}</h1>
    <Link href="/constructor">{constructorCopy.legacyLink}</Link>
  </section>;
}
