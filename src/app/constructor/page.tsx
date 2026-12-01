import { Suspense } from 'react';
import DiceSetConstructor from '@/components/DiceSetConstructor';
export default function ConstructorPage() {
  return <Suspense fallback={<div className="wrapper section" role="status">Загрузка конструктора…</div>}><DiceSetConstructor /></Suspense>;
}
