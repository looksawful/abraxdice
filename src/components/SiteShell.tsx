'use client';

import { topbarCopy, navigationCopy, footerCopy } from '@/content/common';
import { about } from '@/content/home';
import { contactsTitle, contactChannels } from '@/content/contacts';
import { deliveryTitle } from '@/content/delivery';
import { constructorCopy } from '@/content/constructor';
import { termsCopy } from '@/content/legal/terms';
import { cookiesCopy } from '@/content/legal/cookies';
import { consentCopy } from '@/content/legal/consent';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ShoppingBagIcon as ShoppingBag } from '@heroicons/react/24/outline';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { DEFAULT_SET_COLOR, DEFAULT_SET_INK, SET_ACCENT_KEY, readSetAccent } from '@/lib/setPrototype';
import { CartProvider, useCart } from './CartState';
import CookieBanner from './CookieBanner';
import ScrollProgress from './ScrollProgress';
import { ConstructorSidebarAction, DesktopSidebar, HomeColorContext, MobileDock, MobileDrawerPanel } from './SiteNavigation';
import type { BodyColor } from '@/lib/setPrototype';

function SiteChrome({ children }: { children: ReactNode }) {
  const { count, items } = useCart();
  useEffect(() => {
    const syncAccent = (event: StorageEvent) => {
      if (event.storageArea !== localStorage || (event.key !== SET_ACCENT_KEY && event.key !== null)) return;
      const accent = readSetAccent(event.newValue);
      document.documentElement.dataset.setColor = accent?.bodyColor ?? DEFAULT_SET_COLOR;
      document.documentElement.dataset.setInk = accent?.numeralColor ?? DEFAULT_SET_INK;
    };
    window.addEventListener('storage', syncAccent);
    return () => window.removeEventListener('storage', syncAccent);
  }, []);
  const mainRef = useRef<HTMLElement>(null);
  const storefrontScroll = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuOpener = useRef<HTMLButtonElement>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [constructorAction, setConstructorAction] = useState<HTMLDivElement | null>(null);
  const [homeColor, setHomeColor] = useState<BodyColor>(DEFAULT_SET_COLOR);
  const openMenu = (trigger: HTMLButtonElement) => { menuOpener.current = trigger; setMenuOpen(true); };
  const menuDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    setMenuOpen(false);
    const scroll = storefrontScroll.current;
    if (!scroll) return;
    if (!location.hash) { scroll.scrollTop = 0; return; }
    const frame = requestAnimationFrame(() => {
      try { document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView(); }
      catch { /* Invalid percent escapes in external links are ignored. */ }
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);
  useEffect(() => {
    const dialog = menuDialog.current;
    if (!dialog) return;
    if (!menuOpen) {
      if (dialog.open) dialog.close();
      return;
    }
    const wide = window.matchMedia('(min-width: 58rem) and (min-height: 34rem)');
    if (wide.matches) { setMenuOpen(false); return; }
    if (!dialog.open) {
      dialog.showModal();
      dialog.querySelector('a')?.focus({ preventScroll: true });
    }
    const closeOnWide = (event: MediaQueryListEvent) => { if (event.matches) setMenuOpen(false); };
    wide.addEventListener('change', closeOnWide);
    return () => wide.removeEventListener('change', closeOnWide);
  }, [menuOpen]);
  useEffect(() => {
    const main = mainRef.current;
    const scrollRoot = storefrontScroll.current;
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
          '.section-title, .page-heading, .ready-made-sets-heading, .ready-made-sets-footer, .editorial-copy, .editorial-photo, .how-to-buy-intro, .how-to-buy-step, .benefits-card, .faq-list > details, .contact-method, .contact-form, .delivery-copy > .prose, .delivery-map',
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
        }, { root: scrollRoot, rootMargin: '0px 0px -6% 0px' });
        for (const target of targets) {
          // Keep SSR, restored scroll positions and the initial viewport visible.
          // Offscreen content stays visible too until its observer callback runs.
          if (target.getBoundingClientRect().top < (scrollRoot?.getBoundingClientRect().bottom ?? window.innerHeight)) {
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
  const isHome = path === '/';
  const isConstructor = path === '/constructor';
  const badgeCount = items.length;
  const content = <>
    <main ref={mainRef}>{children}</main>
    {!isConstructor && <footer className="footer">
      <div className="wrapper footer-inner switcher">
        <nav className="stack" aria-label={footerCopy.label}>
          <h2>{footerCopy.heading}</h2>
          <Link href={"/catalog"}>{footerCopy.catalog}</Link>
          <Link href={"/constructor"}>{constructorCopy.legacyTitle}</Link>
          <Link href={"/#about"}>{about.title}</Link>
          <Link href={"/delivery"}>{deliveryTitle}</Link>
          <Link href="/terms">{termsCopy.title}</Link>
          <Link href="/cookies">{cookiesCopy.title}</Link>
          <Link href="/consent">{consentCopy.shortTitle}</Link>
        </nav>
        <div className="stack">
          <h2>{contactsTitle}</h2>
          <Link href={"/contacts"}>{footerCopy.contact}</Link>
          <span>{contactChannels.email.detail}</span>
          <span>{contactChannels.phone.detail}</span>
        </div>
      </div>
      <div className="wrapper footer-details prose" id="legal">
        <h2>{footerCopy.requisites}</h2>
        <p>{footerCopy.seller}</p>
        <p>{footerCopy.details}</p>
      </div>
    </footer>}
  </>;

  return <ConstructorSidebarAction.Provider value={constructorAction}>
    <HomeColorContext.Provider value={setHomeColor}>
      <div className={'site storefront-shell' + (isConstructor ? ' site-constructor' : '')}
        data-home={isHome ? '' : undefined} data-set-color={isHome ? homeColor : undefined}
        data-sidebar-collapsed={sidebarCollapsed ? '' : undefined}>
        <DesktopSidebar path={path} collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(value => !value)}
          actionRef={isConstructor ? setConstructorAction : undefined} />
        {!isHome && !isConstructor && <div className="site-aurora" aria-hidden="true" />}
        <header className="topbar topbar-surface topbar-home">
          <div className="topbar-inner">
            <Link href="/cart" className="cart-shortcut topbar-cart" aria-label={topbarCopy.cartCountPrefix + count}
              aria-current={path === '/cart' ? 'page' : undefined}>
              <ShoppingBag className="icon" aria-hidden="true" />
              <span className="cart-shortcut-label">{topbarCopy.cart}</span>
              {badgeCount > 0 && <span className="cart-count" aria-hidden="true">{badgeCount}</span>}
            </Link>
          </div>
        </header>
        <div className="storefront-scroll" ref={storefrontScroll} tabIndex={isConstructor ? undefined : 0}
          role={isConstructor ? undefined : 'region'} aria-label={isConstructor ? undefined : navigationCopy.contentLabel}>
          {content}
        </div>
        {isHome && <ScrollProgress scrollerRef={storefrontScroll} />}
        <CookieBanner />
        <MobileDock path={path} open={false} onToggle={openMenu} />
        <dialog id="site-menu" ref={menuDialog} className="topbar-menu home-drawer" aria-label={navigationCopy.mainLabel}
          onCancel={event => { event.preventDefault(); setMenuOpen(false); }}
          onClose={() => {
            if (menuDialog.current?.open) return;
            setMenuOpen(false);
            if (menuOpener.current?.getClientRects().length) menuOpener.current.focus({ preventScroll: true });
            menuOpener.current = null;
          }}>
          <MobileDrawerPanel path={path} onClose={() => setMenuOpen(false)} />
          <MobileDock path={path} open onToggle={() => setMenuOpen(false)} onNavigate={() => setMenuOpen(false)} />
        </dialog>
      </div>
    </HomeColorContext.Provider>
  </ConstructorSidebarAction.Provider>;
}

export default function SiteShell({ children }: { children: ReactNode }) {
  return <CartProvider><SiteChrome>{children}</SiteChrome></CartProvider>;
}
