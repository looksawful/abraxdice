import { cookiesCopy } from '@/content/legal/cookies';
import type { Metadata } from 'next';
import Breadcrumbs from '@/components/Breadcrumbs';
export const metadata: Metadata = { title: cookiesCopy.title };
export default function LegalPage() {
  return <article className="wrapper section page-section stack">
    <Breadcrumbs current={cookiesCopy.title} />
    <h1 className="page-title">{cookiesCopy.title}</h1>
    <div className="prose">
      <p>{cookiesCopy.intro}</p>
      <h2>{cookiesCopy.storageTitle}</h2>
      <p>{cookiesCopy.storageText}</p>
      <h2>{cookiesCopy.thirdPartyTitle}</h2>
      <p>{cookiesCopy.thirdPartyTextStart}<a href="https://osmfoundation.org/wiki/Privacy_Policy">{cookiesCopy.thirdPartyTextLink}</a>{cookiesCopy.thirdPartyTextEnd}</p>
      <h2>{cookiesCopy.settingsTitle}</h2>
      <p>{cookiesCopy.settingsText}</p>
      <h2>{cookiesCopy.beforeLaunchTitle}</h2>
      <p>{cookiesCopy.beforeLaunchText}</p>
    </div>
  </article>;
}
