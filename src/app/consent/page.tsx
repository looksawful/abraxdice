import { consentCopy } from '@/content/legal/consent';
import type { Metadata } from 'next';
import Breadcrumbs from '@/components/Breadcrumbs';
export const metadata: Metadata = { title: consentCopy.title };
export default function LegalPage() {
  return <article className="wrapper section page-section stack">
    <Breadcrumbs current={consentCopy.title} />
    <h1 className="page-title">{consentCopy.title}</h1>
    <div className="prose">
      <p>{consentCopy.intro}</p>
      <h2>{consentCopy.purposeTitle}</h2><p>{consentCopy.purposeText}</p>
      <h2>{consentCopy.dataTitle}</h2><p>{consentCopy.dataText}</p>
      <h2>{consentCopy.operatorTitle}</h2><p>{consentCopy.operatorText}</p>
      <h2>{consentCopy.withdrawalTitle}</h2><p>{consentCopy.withdrawalText}</p>
    </div>
  </article>;
}
