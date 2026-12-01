import type { Metadata } from 'next';
import SiteShell from '@/components/SiteShell';
import { DEFAULT_SET_COLOR, DEFAULT_SET_INK, SET_ACCENT_KEY, SET_DRAFT_KEY, setInks, setPalette } from '@/lib/setPrototype';
import './globals.css';

export const metadata: Metadata = {
  title: 'abraxdice | Кубики',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ru" data-theme="dark" data-set-color={DEFAULT_SET_COLOR} data-set-ink={DEFAULT_SET_INK} suppressHydrationWarning>
    <head>
      <script dangerouslySetInnerHTML={{ __html: "try{let t=localStorage.getItem('abraxdice:theme');if(t===null){t=localStorage.getItem('rollform:theme');if(t!==null){localStorage.setItem('abraxdice:theme',t);localStorage.removeItem('rollform:theme')}}if(t==='light')document.documentElement.dataset.theme='light'}catch{}" }} />
      <script dangerouslySetInnerHTML={{ __html: `
        try {
          const [color, ink] = localStorage.getItem(${JSON.stringify(SET_ACCENT_KEY)})?.split(':') ?? [];
          if (${JSON.stringify(setPalette.map(({ id }) => id))}.includes(color)) {
            const theme = document.documentElement.dataset;
            const inks = ${JSON.stringify(setInks.map(({ id }) => id))};
            theme.setColor = color;
            if (inks.includes(ink)) theme.setInk = ink;
            else {
              const draft = JSON.parse(localStorage.getItem(${JSON.stringify(SET_DRAFT_KEY)}));
              if (draft?.color === color && inks.includes(draft.ink)) theme.setInk = draft.ink;
            }
          }
        } catch {}
      ` }} />
    </head>
    <body><SiteShell>{children}</SiteShell></body>
  </html>;
}
