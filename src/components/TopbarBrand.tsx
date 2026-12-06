import Link from 'next/link';

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

export default function TopbarBrand({ className = '' }: { className?: string }) {
  return <Link href="/" className={'topbar-brand ' + className} aria-label="На главную">
    <img src={basePath + '/brand/abraxdice-logo.svg'} alt="abraxdice" width={30} height={32} />
  </Link>;
}
