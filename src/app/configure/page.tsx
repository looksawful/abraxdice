'use client';

import Link from 'next/link';
import { useEffect } from 'react';

// Compatibility with links saved before the route was renamed.
export default function LegacyConfigurePage() {
  useEffect(() => {
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
    window.location.replace(basePath + '/constructor/' + window.location.search + window.location.hash);
  }, []);

  return <section className="wrapper section page-section stack">
    <h1>Конструктор</h1>
    <Link href="/constructor">Перейти в конструктор</Link>
  </section>;
}
