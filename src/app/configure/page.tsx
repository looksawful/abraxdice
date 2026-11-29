'use client';

import { Suspense } from 'react';
import Breadcrumbs from '@/components/Breadcrumbs';
import Configurator from '@/components/Configurator';
import SetConfiguratorPrototype from '@/components/SetConfiguratorPrototype';
import { useSearchParams } from 'next/navigation';

function ConfigureContent() {
  const params = useSearchParams();
  const legacyDiceLink = params.get('prototype') !== 'set' && ['preset', 'shape', 'shell', 'font'].some(key => params.has(key));
  return legacyDiceLink ? <Configurator /> : <SetConfiguratorPrototype />;
}
export default function ConfigurePage() {
  return <Suspense fallback={<div className="wrapper section page-section stack">
    <Breadcrumbs current="Собери сам" />
    <p>Загрузка конструктора…</p>
  </div>}><ConfigureContent /></Suspense>;
}
