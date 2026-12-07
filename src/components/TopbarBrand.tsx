import { topbarCopy } from '@/content/common';
import Link from 'next/link';

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

export default function TopbarBrand({ className = '' }: { className?: string }) {
  return <Link href="/" className={'topbar-brand ' + className} aria-label={topbarCopy.home}>
    <span className="topbar-brand-mark" aria-hidden="true" style={{ maskImage: "url(" + basePath + "/brand/abraxdice-logo.svg)" }}>
      <img src={basePath + '/brand/abraxdice-logo.svg'} alt="" width={45} height={48} />
    </span>
    <span className="topbar-brand-name">{topbarCopy.brand}</span>
  </Link>;
}
