import Link from 'next/link';
import { notFoundCopy, topbarCopy } from '@/content/common';

export const metadata = { title: notFoundCopy.title + ' | ' + topbarCopy.brand };

export default function NotFound() {
  return <section className="wrapper section stack not-found">
    <p className="not-found-code">404</p>
    <h1 className="page-title">{notFoundCopy.title}</h1>
    <p>{notFoundCopy.detail}</p>
    <div className="cluster">
      <Link href="/catalog" className="button button-pigment">{notFoundCopy.catalog}</Link>
      <Link href="/" className="button button-black">{topbarCopy.home}</Link>
    </div>
  </section>;
}
