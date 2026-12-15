import Link from 'next/link';
import { footerCopy, topbarCopy } from '@/content/common';
import { about } from '@/content/home';
import { abraxChannel, contactsCopy, contactsTitle, orderTelegram } from '@/content/contacts';
import { deliveryTitle } from '@/content/delivery';
import { cookiesCopy } from '@/content/legal/cookies';
import { consentCopy } from '@/content/legal/consent';
import { mediaUrl } from '@/lib/catalogMedia';

const groups = [
  { title: footerCopy.dice, links: [
    { href: '/catalog', label: footerCopy.catalog },
    { href: '/constructor', label: footerCopy.constructor },
  ] },
  { title: footerCopy.order, links: [
    { href: '/#how-to-buy', label: footerCopy.howToOrder },
    { href: '/delivery', label: deliveryTitle },
  ] },
  { title: footerCopy.workshop, links: [
    { href: '/#about', label: about.title },
    { href: '/contacts', label: contactsTitle },
  ] },
  { title: footerCopy.telegram, links: [
    { href: orderTelegram.href, label: contactsCopy.action },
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
      <nav className="footer-columns" aria-label={footerCopy.label} tabIndex={0}>
        {groups.map(group => <div className="footer-column" id={'id' in group ? group.id : undefined} key={group.title}>
          <h2>{group.title}</h2>
          <ul>{group.links.map(({ href, label }) => <li key={href}>
            {href.startsWith('/') ? <Link href={href}>{label}</Link> : <a href={href}>{label}</a>}
          </li>)}</ul>
        </div>)}
      </nav>
      <Link className="footer-brand" href="/" aria-label={topbarCopy.home}>
        <img src={mediaUrl('/brand/packaging/abrax-wordmark-white.svg')} alt="ABRAX" width={126} height={40} loading="lazy" />
      </Link>
    </div>
  </footer>;
}
