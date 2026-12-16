'use client';

import Link from 'next/link';
import { createContext, type Ref } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, CubeIcon, EnvelopeIcon, HomeIcon,
  InformationCircleIcon, ShoppingBagIcon, Squares2X2Icon } from '@heroicons/react/24/outline';
import { footerCopy, navigationCopy, topbarCopy } from '@/content/common';
import { utilityNavigationGroups } from '@/content/footerNavigation';
import { about } from '@/content/home';
import { contactsCopy, contactsTitle, orderTelegram } from '@/content/contacts';
import OrderContact from './OrderContact';
import { constructorCopy } from '@/content/constructor';
import { mediaUrl } from '@/lib/catalogMedia';
import { SET_DRAFT_KEY, type BodyColor } from '@/lib/setPrototype';

export const HomeColorContext = createContext<(color: BodyColor) => void>(() => {});
export const ConstructorSidebarAction = createContext<HTMLDivElement | null>(null);

const links = [
  { href: '/', label: navigationCopy.home, Icon: HomeIcon },
  { href: '/catalog', label: navigationCopy.sets, Icon: Squares2X2Icon },
  { href: '/constructor', label: navigationCopy.configure, Icon: CubeIcon },
  { href: '/#about', label: about.title, Icon: InformationCircleIcon },
  { href: '/contacts', label: contactsTitle, Icon: EnvelopeIcon },
] as const;
const dockLinks = [links[0], links[4], links[2], { href: '/cart', label: topbarCopy.cart, Icon: ShoppingBagIcon }] as const;

export function NavigationEmblem() {
  return <img src={mediaUrl('/brand/packaging/abrax-emblem-white.svg')} width={573} height={488} alt="" />;
}

function NavigationLinks({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  return links.map(({ href, label, Icon }) => <Link key={href} href={href} onClick={onNavigate}
    aria-label={label} aria-current={path === href ? 'page' : undefined}>
    <Icon className="icon" aria-hidden="true" /><span>{label}</span>
  </Link>);
}

export function DesktopSidebar({ path, collapsed, onToggle, actionRef }: {
  path: string; collapsed: boolean; onToggle: () => void; actionRef?: Ref<HTMLDivElement>;
}) {
  const Arrow = collapsed ? ChevronRightIcon : ChevronLeftIcon;
  const toggleLabel = collapsed ? navigationCopy.expandSidebar : navigationCopy.collapseSidebar;
  return <aside className="home-sidebar" aria-label={navigationCopy.mainLabel}>
    <div className="home-sidebar-head">
      <Link href="/" className="home-sidebar-brand" aria-label={topbarCopy.home}><NavigationEmblem /></Link>
      <button className="sidebar-toggle" type="button" onClick={onToggle} aria-expanded={!collapsed}
        aria-controls="home-sidebar-links" aria-label={toggleLabel} title={toggleLabel}>
        <Arrow className="icon" aria-hidden="true" />
      </button>
    </div>
    <nav id="home-sidebar-links" className="home-sidebar-links" aria-label={navigationCopy.mainLabel}>
      <NavigationLinks path={path} />
    </nav>
    {!collapsed && <OrderContact className="home-sidebar-contact"
      label={contactsCopy.action + ': ' + orderTelegram.handle}>{orderTelegram.handle}</OrderContact>}
    {actionRef ? <div ref={actionRef} className="sidebar-actions" /> : <Link href="/constructor?random=1" className="sidebar-random" aria-label={constructorCopy.randomSet} title={constructorCopy.randomSet}
      onClick={() => { try { sessionStorage.removeItem(SET_DRAFT_KEY + ':random'); } catch {} }}>
      <CubeIcon className="icon" aria-hidden="true" /><span>{constructorCopy.randomSet}</span>
    </Link>}
  </aside>;
}

export function MobileMenuTrigger({ open = false, onToggle }: { open?: boolean; onToggle: (trigger: HTMLButtonElement) => void }) {
  return <button className={'mobile-menu-trigger' + (open ? ' topbar-menu-close' : '')} type="button"
    aria-label={open ? navigationCopy.closeMenu : navigationCopy.menu}
    aria-haspopup="dialog" aria-controls="site-menu" aria-expanded={open}
    onClick={event => onToggle(event.currentTarget)}>
    <span className="mobile-dock-emblem"><NavigationEmblem /></span>
  </button>;
}

export function MobileDock({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  const link = ({ href, label, Icon }: (typeof dockLinks)[number]) => <Link key={href} href={href} onClick={onNavigate}
    aria-label={label} aria-current={path === href ? 'page' : undefined}>
    <Icon className="icon" aria-hidden="true" /><span>{label}</span>
  </Link>;
  return <nav className="mobile-dock" aria-label={navigationCopy.mainLabel}>
    {dockLinks.slice(0, 2).map(link)}
    <span className="mobile-dock-emblem mobile-dock-mark" aria-hidden="true"><NavigationEmblem /></span>
    {dockLinks.slice(2).map(link)}
  </nav>;
}

export function MobileDrawerPanel({ path, onClose }: { path: string; onClose: () => void }) {
  return <div className="home-drawer-panel">
    <div className="home-drawer-content">
      <h2>{navigationCopy.menu}</h2>
      <nav className="topbar-menu-list home-drawer-links" aria-label={navigationCopy.mainLabel}>
        <NavigationLinks path={path} onNavigate={onClose} />
      </nav>
      <nav className="drawer-utility" aria-label={footerCopy.label}>
        {utilityNavigationGroups.map(group => <section key={group.title} className="drawer-utility-group">
          <h3>{group.title}</h3>
          <ul>{group.links.map(({ href, label }) => <li key={href}>
            {href.startsWith('/') ? <Link href={href} onClick={onClose} aria-current={path === href ? 'page' : undefined}>{label}</Link>
              : <a href={href} onClick={onClose}>{label}</a>}
          </li>)}</ul>
        </section>)}
      </nav>
    </div>
  </div>;
}
