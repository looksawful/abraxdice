import { termsCopy } from '@/content/legal/terms';
import type { Metadata } from 'next';
import Link from 'next/link';
import LegalDocument from '@/components/LegalDocument';

export const metadata: Metadata = { title: termsCopy.title };

export default function TermsPage() {
  return <LegalDocument title={termsCopy.title} document="/terms">
      <p>{termsCopy.intro}</p>

      <h2>{termsCopy.purposeTitle}</h2>
      <p>{termsCopy.purposeText}</p>

      <h2>{termsCopy.materialsTitle}</h2>
      <p>{termsCopy.materialsText}</p>

      <h2>{termsCopy.settingsTitle}</h2>
      <p>{termsCopy.settingsText}</p>

      <h2>{termsCopy.questionsTitle}</h2>
      <p>{termsCopy.questionsTextStart}<Link href="/contacts">{termsCopy.questionsTextLink}</Link>{termsCopy.questionsTextEnd}</p>
  </LegalDocument>;
}
