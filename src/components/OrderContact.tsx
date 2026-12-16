import type { ReactNode } from 'react';
import { orderTelegram } from '@/content/contacts';
import { isPagesReview } from '@/lib/reviewPrototype';

export default function OrderContact({ children, className, label, message }: {
  children: ReactNode;
  className?: string;
  label?: string;
  message?: string;
}) {
  if (isPagesReview) return <span className={className} aria-disabled="true" data-review-contact>{children}</span>;
  return <a className={className} aria-label={label} href={orderTelegram.href + (message ? '?text=' + encodeURIComponent(message) : '')}>{children}</a>;
}
