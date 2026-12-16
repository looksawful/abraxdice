import { siteTitle } from '@/content/common';
import type { Metadata } from 'next';
import SiteShell from '@/components/SiteShell';
import { DEFAULT_SET_COLOR, DEFAULT_SET_INK, SET_ACCENT_KEY, numeralColors, bodyColors } from '@/lib/setPrototype';
import './globals.css';

export const metadata: Metadata = {
  title: siteTitle,
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ru" data-theme="dark" data-set-color={DEFAULT_SET_COLOR} data-set-ink={DEFAULT_SET_INK} suppressHydrationWarning>
    <head>
      <script dangerouslySetInnerHTML={{ __html: `
        try {
          const [color, ink] = localStorage.getItem(${JSON.stringify(SET_ACCENT_KEY)})?.split(':') ?? [];
          if (${JSON.stringify(bodyColors.map(({ id }) => id))}.includes(color)) {
            const theme = document.documentElement.dataset;
            const inks = ${JSON.stringify(numeralColors.map(({ id }) => id))};
            theme.setColor = color;
            if (inks.includes(ink)) theme.setInk = ink;
            else theme.setInk = ${JSON.stringify(DEFAULT_SET_INK)};
          }
        } catch {}
        const releaseInitialLoader = () => { document.documentElement.dataset.shellReady = 'true'; };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', releaseInitialLoader, { once: true });
        else releaseInitialLoader();
      ` }} />
    </head>
    <body><noscript><style>{'.dice-loader[data-scope="initial"] { display: none; }'}</style></noscript><SiteShell>{children}</SiteShell></body>
  </html>;
}
