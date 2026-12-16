import { constructorCopy } from '@/content/constructor';
import ConstructorScene from '@/components/ConstructorScene';
import { Suspense } from 'react';
import { createSetDraft } from '@/lib/setPrototype';
import DiceSetConstructor from '@/components/DiceSetConstructor';
export default function ConstructorPage() {
  return <Suspense fallback={<section className="constructor-experience"><h1 className="constructor-sr-only">{constructorCopy.title}</h1><ConstructorScene loading inspectedDie={null} configuration={createSetDraft()} /><div className="constructor-purchase" role="status">{constructorCopy.loading}</div></section>}><DiceSetConstructor /></Suspense>;
}
