import { footerCopy } from '@/content/common';
import { abraxChannel } from '@/content/contacts';
import { deliveryTitle } from '@/content/delivery';
import { cookiesCopy } from '@/content/legal/cookies';
import { consentCopy } from '@/content/legal/consent';

export const utilityNavigationGroups = [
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
