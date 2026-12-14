import type { ReactNode } from 'react';
import Link from 'next/link';
import Breadcrumbs from './Breadcrumbs';

const documents = [
  { href: '/terms', label: 'Условия' },
  { href: '/cookies', label: 'Cookies' },
  { href: '/consent', label: 'Согласие' },
] as const;

export default function LegalDocument({ title, document, children }: {
  title: string;
  document: (typeof documents)[number]['href'];
  children: ReactNode;
}) {
  return <article className="wrapper section page-section stack">
    <Breadcrumbs current={title} />
    <nav className="legal-documents cluster" aria-label="Юридическая информация">
      {documents.map(({ href, label }) => <Link key={href} href={href}
        aria-current={document === href ? 'page' : undefined}>{label}</Link>)}
    </nav>
    <h1 className="page-title">{title}</h1>
    <div className="prose">{children}</div>
  </article>;
}
