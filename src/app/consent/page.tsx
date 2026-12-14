import { consentCopy } from '@/content/legal/consent';
import type { Metadata } from 'next';
import LegalDocument from '@/components/LegalDocument';
export const metadata: Metadata = { title: consentCopy.title };
export default function LegalPage() {
  return <LegalDocument title={consentCopy.title} document="/consent">
      <p>{consentCopy.intro}</p>
      <h2>{consentCopy.purposeTitle}</h2><p>{consentCopy.purposeText}</p>
      <h2>{consentCopy.dataTitle}</h2><p>{consentCopy.dataText}</p>
      <h2>{consentCopy.operatorTitle}</h2><p>{consentCopy.operatorText}</p>
      <h2>{consentCopy.withdrawalTitle}</h2><p>{consentCopy.withdrawalText}</p>
  </LegalDocument>;
}
