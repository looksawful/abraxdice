import { navigationCopy } from '@/content/common';
import { catalogCopy } from '@/content/shop';
import Link from 'next/link';
import { ChevronRightIcon as ChevronRight } from '@heroicons/react/24/outline';

type BreadcrumbLink = { href: string; label: string };

export const catalogCrumb = { href: '/catalog', label: catalogCopy.title };

export default function Breadcrumbs({ current, ancestors = [] }: {
  current: string;
  ancestors?: BreadcrumbLink[];
}) {
  const separator = <ChevronRight className="icon" aria-hidden="true" />;
  return <nav className="breadcrumbs" aria-label={navigationCopy.breadcrumbs}>
    <ol className="cluster" role="list">
      <li><Link href="/">{navigationCopy.home}</Link></li>
      {ancestors.map(({ href, label }) => <li key={href}>{separator}<Link href={href}>{label}</Link></li>)}
      <li>{separator}<span aria-current="page">{current}</span></li>
    </ol>
  </nav>;
}
