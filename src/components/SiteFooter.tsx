import Link from 'next/link';
import { footerCopy } from '@/content/common';
import { abraxChannel } from '@/content/contacts';
import { deliveryTitle } from '@/content/delivery';
import { cookiesCopy } from '@/content/legal/cookies';
import { consentCopy } from '@/content/legal/consent';
import { mediaUrl } from '@/lib/catalogMedia';

const groups = [
  { title: footerCopy.order, links: [
    { href: '/delivery', label: deliveryTitle },
  ] },
  { title: footerCopy.telegram, links: [
    { href: abraxChannel.href, label: abraxChannel.label },
  ] },
  { id: 'legal', title: footerCopy.legal, links: [
    { href: '/terms', label: footerCopy.terms },
    { href: '/cookies', label: cookiesCopy.title },
    { href: '/consent', label: consentCopy.shortTitle },
  ] },
] as const;

export default function SiteFooter() {
  return <footer id="footer" className="footer wrapper">
    <div className="footer-panel">
      <nav className="footer-columns" aria-label={footerCopy.label}>
        {groups.map(group => <div className="footer-column" id={'id' in group ? group.id : undefined} key={group.title}>
          <h2>{group.title}</h2>
          <ul>{group.links.map(({ href, label }) => <li key={href}>
            {href.startsWith('/') ? <Link href={href}>{label}</Link> : <a href={href}>{label}</a>}
          </li>)}</ul>
        </div>)}
      </nav>
      <div className="footer-brand">
        <img src={mediaUrl('/brand/packaging/abrax-wordmark-white.svg')} alt="ABRAX" width={126} height={40} loading="lazy" />
        {process.env.NEXT_PUBLIC_BASE_PATH && <p className="footer-preview">{footerCopy.preview}</p>}
      </div>
    </div>
  </footer>;
}
