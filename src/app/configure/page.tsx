import { Suspense } from 'react';
import SetConfiguratorPrototype from '@/components/SetConfiguratorPrototype';
export default function ConfigurePage() {
  return <Suspense fallback={<div className="wrapper section" role="status">Загрузка конструктора…</div>}><SetConfiguratorPrototype /></Suspense>;
}
