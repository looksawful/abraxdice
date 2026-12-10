import { topbarCopy } from '@/content/common';
import Link from 'next/link';

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

export default function TopbarBrand({ className = '' }: { className?: string }) {
  return <Link href="/" className={'topbar-brand ' + className} aria-label={topbarCopy.home}>
    <TopbarBrandArtwork />
  </Link>;
}

export function TopbarBrandArtwork() {
  const emblem = basePath + '/brand/packaging/abrax-emblem-on-dark.svg';
  const wordmark = basePath + '/brand/packaging/abrax-wordmark-on-dark.svg';
  return <>
    <span className="topbar-brand-mark" aria-hidden="true" style={{ maskImage: `url(${emblem})` }}>
      <img src={emblem} alt="" width={573} height={488} />
    </span>
    <span className="topbar-brand-wordmark" aria-hidden="true" style={{ maskImage: `url(${wordmark})` }}>
      <img src={wordmark} alt="" width={1108} height={364} />
    </span>
  </>;
}
