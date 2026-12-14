'use client';

import Link from 'next/link';
import { useContext, useEffect, useRef, useState } from 'react';
import { PauseIcon, PlayIcon } from '@heroicons/react/24/outline';
import { hero } from '@/content/home';
import { mediaUrl } from '@/lib/catalogMedia';
import { availableBodyColors, createSetDraft, readSetAccent, SET_ACCENT_KEY, setBodyColor, type BodyColor } from '@/lib/setPrototype';
import HeroDiceOrbit from './HeroDiceOrbit';
import { HomeColorContext } from './SiteNavigation';

const colors = ['red', 'green', 'blue', 'purple'] as const satisfies readonly BodyColor[];
const slides = colors.map(id => {
  const color = availableBodyColors.find(c => c.id === id);
  if (!color) throw new Error('Unavailable hero slide: ' + id);
  return { ...color, poster: '/brand/hero/d20-' + id + '.png' };
});

export default function HomeHero() {
  const section = useRef<HTMLElement>(null);
  const setHomeColor = useContext(HomeColorContext);
  const [config, setConfig] = useState(createSetDraft);
  const [paused, setPaused] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  const selectedColor = availableBodyColors.find(color => color.id === config.style.bodyColor);
  const active = slides.findIndex(color => color.id === config.style.bodyColor);
  useEffect(() => {
    const sync = () => {
      const initial = createSetDraft();
      try {
        const accent = readSetAccent(localStorage.getItem(SET_ACCENT_KEY), initial);
        if (accent && availableBodyColors.some(color => color.id === accent.bodyColor)) {
          setConfig({ ...initial, style: { ...initial.style, ...accent } });
          return;
        }
      } catch {}
      setConfig(initial);
    };
    sync();
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea === localStorage && (event.key === SET_ACCENT_KEY || event.key === null)) sync();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  useEffect(() => { setHomeColor(config.style.bodyColor); }, [config.style.bodyColor, setHomeColor]);
  useEffect(() => {
    const current = section.current;
    if (!current) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(reducedMotion.matches);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: .35 });
    sync();
    observer.observe(current);
    reducedMotion.addEventListener('change', sync);
    return () => { observer.disconnect(); reducedMotion.removeEventListener('change', sync); };
  }, []);
  useEffect(() => {
    if (reduced || paused || hovering || focused || !visible) return;
    const timer = window.setInterval(() => {
      if (document.hidden || document.querySelector('.home-drawer:modal')) return;
      setConfig(current => {
        const index = slides.findIndex(slide => slide.id === current.style.bodyColor);
        return setBodyColor(current, slides[(index + 1) % slides.length].id);
      });
    }, 6000);
    return () => window.clearInterval(timer);
  }, [reduced, paused, hovering, focused, visible, active]);
  const choose = (color: BodyColor) => {
    setPaused(true);
    setConfig(current => setBodyColor(current, color));
  };

  return <section ref={section} className="hero hero-split" aria-labelledby="hero-title" data-set-color={config.style.bodyColor}
    onPointerEnter={event => { if (event.pointerType === 'mouse') setHovering(true); }}
    onPointerLeave={() => setHovering(false)} onFocusCapture={() => setFocused(true)}
    onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <img className="hero-wordmark" src={mediaUrl('/brand/packaging/abrax-wordmark-white.svg')}
      width={1108} height={364} alt={hero.brand} fetchPriority="high" />
    <div className="hero-object" role="region" aria-label={hero.region}>
      <HeroDiceOrbit configuration={config} color={selectedColor?.preview ?? slides[0].preview} />
    </div>
    <div className="hero-copy"><h1 id="hero-title">{hero.title}</h1><p className="hero-lead">{hero.lead}</p></div>
    <div className="hero-slider-controls" role="group" aria-label={hero.colorControls}>
      {slides.map(({ id, name, poster }, index) => <button key={id} type="button" className="hero-thumb"
        data-set-color={id} aria-label={name} aria-pressed={active === index} onClick={() => choose(id)}>
        <img src={mediaUrl(poster)} width={62} height={62} alt="" decoding="async" />
      </button>)}
    </div>
    <Link href="/constructor" className="button hero-action">{hero.configure}</Link>
    <div className="hero-pagination" role="group" aria-label={hero.slideControls}>
      {slides.map(({ id, name }, index) => <button key={id} type="button" className="hero-dot" aria-label={name}
        aria-pressed={active === index} onClick={() => choose(id)} />)}
      {!reduced && <button type="button" className="hero-play" aria-label={paused ? hero.play : hero.pause}
        onClick={() => setPaused(previous => !previous)}>{paused ? <PlayIcon aria-hidden="true" /> : <PauseIcon aria-hidden="true" />}</button>}
    </div>
  </section>;
}
