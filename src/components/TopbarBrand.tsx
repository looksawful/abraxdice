import { topbarCopy } from '@/content/common';
import Link from 'next/link';

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

export default function TopbarBrand({ className = '' }: { className?: string }) {
  return <Link href="/" className={'topbar-brand ' + className} aria-label={topbarCopy.home}>
    <img src={basePath + '/brand/abraxdice-logo.svg'} alt={topbarCopy.brand} width={30} height={32} />
  </Link>;
}
