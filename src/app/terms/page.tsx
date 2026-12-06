import { termsCopy } from '@/content/legal/terms';
import type { Metadata } from 'next';
import Link from 'next/link';
import Breadcrumbs from '@/components/Breadcrumbs';

export const metadata: Metadata = { title: termsCopy.title };

export default function TermsPage() {
  return <article className="wrapper section page-section stack">
    <Breadcrumbs current={termsCopy.title} />
    <h1 className="page-title">{termsCopy.title}</h1>
    <div className="prose">
      <p>{termsCopy.intro}</p>

      <h2>{termsCopy.purposeTitle}</h2>
      <p>{termsCopy.purposeText}</p>

      <h2>{termsCopy.materialsTitle}</h2>
      <p>{termsCopy.materialsText}</p>

      <h2>{termsCopy.settingsTitle}</h2>
      <p>{termsCopy.settingsText}</p>

      <h2>{termsCopy.questionsTitle}</h2>
      <p>{termsCopy.questionsTextStart}<Link href="/contacts">{termsCopy.questionsTextLink}</Link>{termsCopy.questionsTextEnd}</p>
    </div>
  </article>;
}
