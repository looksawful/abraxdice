'use client';

import Link from 'next/link';
import { useEffect } from 'react';

// Compatibility with links saved before the route was renamed.
export default function LegacyProductionPage() {
  useEffect(() => {
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
    window.location.replace(basePath + '/delivery/' + window.location.search + window.location.hash);
  }, []);

  return <section className="wrapper section page-section stack">
    <h1>Доставка</h1>
    <Link href="/delivery">Перейти к доставке</Link>
  </section>;
}
