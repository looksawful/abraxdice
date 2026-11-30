'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Moon, ShoppingBag, Sun } from 'lucide-react';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { CartProvider, useCart } from './CartState';
import CookieBanner from './CookieBanner';

const menuLinks = [
  { href: '/', label: 'Главная', desktopOnly: true },
  { href: '/catalog', label: 'Наборы' },
  { href: '/configure', label: 'Собери сам' },
  { href: '/#about', label: 'О нас', desktopOnly: true },
  { href: '/contacts', label: 'Контакты' },
];

function SiteChrome({ children }: { children: ReactNode }) {
  const { count } = useCart();
  useEffect(() => {
    const apply = (value: unknown) => {
      const accents: Record<string, string> = { black: '#c4c8ce', green: '#79c9a0', red: '#ef8390', blue: '#8bb8f5', purple: '#c4a1e1', amber: '#e4b96c', clear: '#c4c8ce' };
      const color = typeof value === 'string' && value in accents ? value : 'red';
      document.documentElement.style.setProperty('--brand-seed', accents[color]);
      document.documentElement.dataset.setColor = color;
    };
    const restore = () => { try { apply(localStorage.getItem('abraxdice:set-accent:v1')); } catch { apply('red'); } };
    const changed = (event: Event) => apply((event as CustomEvent).detail);
    restore(); window.addEventListener('abraxdice:set-color', changed); window.addEventListener('storage', restore);
    return () => { window.removeEventListener('abraxdice:set-color', changed); window.removeEventListener('storage', restore); };
  }, []);
  const mainRef = useRef<HTMLElement>(null);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    const reveal = () => {
      if (window.scrollY > 24) {
        setRevealed(true);
        window.removeEventListener('scroll', reveal);
      }
    };
    window.addEventListener('scroll', reveal, { passive: true });
    reveal();
    return () => window.removeEventListener('scroll', reveal);
  }, []);
  const pathname = usePathname();
  useEffect(() => {
    const main = mainRef.current;
    if (!main || !('IntersectionObserver' in window)) return;

    let cancelled = false;
    let media: { revert: () => void } | undefined;
    const seen = new WeakSet<Element>();
    void import('gsap').then(({ gsap }) => {
      if (cancelled) return;
      const mm = gsap.matchMedia();
      media = mm;
      mm.add('(prefers-reduced-motion: no-preference)', context => {
        const candidates = Array.from(main.querySelectorAll<HTMLElement>(
          '.section-title, .page-heading, .catalog-heading, .catalog-footer, .editorial-copy, .editorial-photo, .production-intro, .order-step, .bento-card, .faq-list > details, .contact-method, .contact-form, .production-copy > .prose, .production-map',
        )).filter(element => !element.closest('.hero, .product-scroller, .product'));
        // Reveal a copy group once, without also animating its nested heading.
        const targets = candidates.filter(element => !candidates.some(parent => parent !== element && parent.contains(element)));
        const observer = new IntersectionObserver(entries => {
          let index = 0;
          for (const { target, isIntersecting } of entries) {
            if (!isIntersecting || seen.has(target)) continue;
            seen.add(target);
            observer.unobserve(target);
            context.add(() => {
              gsap.to(target, {
                opacity: 1, y: 0, scale: 1, duration: 0.7, delay: Math.min(index++ * 0.05, 0.15),
                ease: 'power2.out', clearProps: 'opacity,transform',
              });
            });
          }
        }, { rootMargin: '0px 0px -6% 0px' });
        for (const target of targets) {
          // Keep SSR, restored scroll positions and the initial viewport visible.
          // Offscreen content stays visible too until its observer callback runs.
          if (target.getBoundingClientRect().top < window.innerHeight) {
            seen.add(target);
            continue;
          }
          gsap.set(target, { opacity: 0.78, y: 10, scale: target.matches('.editorial-photo') ? 0.995 : 1 });
          observer.observe(target);
        }
        return () => observer.disconnect();
      });
    }).catch(() => { /* Motion is optional; content is already visible. */ });
    return () => {
      cancelled = true;
      media?.revert();
    };
  }, [pathname]);
  const path = pathname.replace(/\/$/, '') || '/';
  const navigation = menuLinks.map(({ href, label, desktopOnly }) =>
    <Link key={href} href={href} className={desktopOnly ? "nav-desktop-only" : undefined} aria-current={path === href ? 'page' : undefined}>{label}</Link>
  );
  function toggleTheme() {
    const root = document.documentElement;
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    try { localStorage.setItem('abraxdice:theme', next); } catch { /* Storage can be unavailable. */ }
  }
  return <div className={path === '/configure' ? "site site-configure" : "site"}>
    <header className={revealed || path === '/configure' ? "topbar topbar-visible" : "topbar"}>
      <div className="wrapper topbar-inner cluster">
        <Link href={"/"} className="logo" aria-label="На главную">
          <span style={{ '--logo-mask': `url(${process.env.NEXT_PUBLIC_BASE_PATH || ''}/brand/abraxdice-logo.svg)` } as React.CSSProperties} className="logo-mark" aria-hidden="true" />
          <span className="logo-word">abraxdice</span>
        </Link>
        <nav className="nav cluster desktop-nav" aria-label="Основное меню">{navigation}</nav>
        <div className="header-actions cluster">
          <button className="theme-toggle" type="button" aria-label="Переключить цветовую тему" onClick={toggleTheme}>
            <Sun className="icon theme-icon-sun" aria-hidden="true" />
            <Moon className="icon theme-icon-moon" aria-hidden="true" />
          </button>
          <Link href={"/cart"} className="cart-shortcut" aria-label={'Корзина, товаров: ' + count}
            aria-current={path === '/cart' ? 'page' : undefined}>
            <ShoppingBag className="icon" aria-hidden="true" />
            <span className="cart-shortcut-label">Корзина</span>
            {count > 0 && <span className="cart-count" aria-hidden="true">{count}</span>}
          </Link>
        </div>
      </div>
    </header>
    <main ref={mainRef}>{children}</main>
    <footer className="footer">
      <div className="wrapper footer-inner switcher">
        <nav className="stack" aria-label="Навигация в подвале">
          <h2>Навигация</h2>
          <Link href={"/catalog"}>Каталог</Link>
          <Link href={"/configure"}>Конструктор</Link>
          <Link href={"/#about"}>О нас</Link>
          <Link href={"/production"}>Изготовление и доставка</Link>
          <Link href="/terms">Пользовательское соглашение</Link>
          <Link href="/cookies">Политика использования cookies</Link>
          <Link href="/consent">Согласие на обработку данных</Link>
        </nav>
        <div className="stack">
          <h2>Контакты</h2>
          <Link href={"/contacts"}>Связаться</Link>
          <span>hello@kubiki.example</span>
          <span>+7 (000) 000-00-00</span>
        </div>
      </div>
      <div className="wrapper footer-details prose">
        <h2>Реквизиты</h2>
        <p>ИП Иванов Иван Иванович — временный образец имени продавца.</p>
        <p>ИНН, ОГРНИП, адрес регистрации и банковские реквизиты: не указаны, ожидают подтверждения.</p>
        <p>Демонстрационный прототип. Данные продавца и контакты временные; заявки и оплата не принимаются.</p>
      </div>
    </footer>
    <CookieBanner />
  </div>;
}

export default function SiteShell({ children }: { children: ReactNode }) {
  return <CartProvider><SiteChrome>{children}</SiteChrome></CartProvider>;
}
