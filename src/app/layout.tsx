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
      <script dangerouslySetInnerHTML={{ __html: "try{let t=localStorage.getItem('abraxdice:theme');if(t===null){t=localStorage.getItem('rollform:theme');if(t!==null){localStorage.setItem('abraxdice:theme',t);localStorage.removeItem('rollform:theme')}}if(t==='light')document.documentElement.dataset.theme='light'}catch{}" }} />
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
      ` }} />
    </head>
    <body><SiteShell>{children}</SiteShell></body>
  </html>;
}
