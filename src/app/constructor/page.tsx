import { constructorCopy } from '@/content/constructor';
import { Suspense } from 'react';
import DiceSetConstructor from '@/components/DiceSetConstructor';
export default function ConstructorPage() {
  return <Suspense fallback={<div className="wrapper section" role="status">{constructorCopy.loading}</div>}><DiceSetConstructor /></Suspense>;
}
