'use client';

import Link from 'next/link';
import { useContext, useEffect, useState } from 'react';
import { hero } from '@/content/home';
import { mediaUrl } from '@/lib/catalogMedia';
import { availableBodyColors, createSetDraft, readSetAccent, SET_ACCENT_KEY, setBodyColor, type BodyColor } from '@/lib/setPrototype';
import HeroDiceOrbit from './HeroDiceOrbit';
import GrainientAtmosphere from './GrainientAtmosphere';
import { HomeColorContext } from './SiteNavigation';

const colors = ['red', 'green', 'blue', 'purple'] as const satisfies readonly BodyColor[];
const colorChoices = colors.map(id => {
  const color = availableBodyColors.find(c => c.id === id);
  if (!color) throw new Error('Unavailable hero color: ' + id);
  return { ...color, poster: '/brand/hero/d20-' + id + '.png' };
});

export default function HomeHero() {
  const setHomeColor = useContext(HomeColorContext);
  const [config, setConfig] = useState(createSetDraft);
  const [activeSlide, setActiveSlide] = useState(0);
  const selectedColor = availableBodyColors.find(color => color.id === config.style.bodyColor);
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
  // Media slides are independent of the selected dice color. Add real media here,
  // not another entry for a color variation of the same canvas.
  const mediaSlides = [{
    id: 'dice-orbit',
    label: hero.region,
    content: <HeroDiceOrbit configuration={config} color={selectedColor?.preview ?? colorChoices[0].preview} />,
  }];
  const slide = mediaSlides[activeSlide] ?? mediaSlides[0];
  const choose = (color: BodyColor) => setConfig(current => setBodyColor(current, color));

  return <section className="hero hero-split" aria-labelledby="hero-title" data-set-color={config.style.bodyColor}
    data-multiple-slides={mediaSlides.length > 1 ? '' : undefined}>
    <GrainientAtmosphere />
    <img className="hero-wordmark" src={mediaUrl('/brand/packaging/abrax-wordmark-white.svg')}
      width={1108} height={364} alt={hero.brand} fetchPriority="high" />
    <div className="hero-object" role="region" aria-label={slide.label} data-slide={slide.id}>
      {slide.content}
    </div>
    <div className="hero-copy"><h1 id="hero-title">{hero.title}</h1><p className="hero-lead">{hero.lead}</p></div>
    <div className="hero-color-controls" hidden role="group" aria-label={hero.colorControls}>
      {colorChoices.map(({ id, name, poster }) => <button key={id} type="button" className="hero-thumb"
        data-set-color={id} aria-label={name} aria-pressed={config.style.bodyColor === id} onClick={() => choose(id)}>
        <img src={mediaUrl(poster)} width={62} height={62} alt="" decoding="async" />
      </button>)}
    </div>
    <Link href="/constructor" className="button hero-action">{hero.configure}</Link>
    {mediaSlides.length > 1 && <div className="hero-pagination" role="group" aria-label={hero.slideControls}>
      {mediaSlides.map(({ id, label }, index) => <button key={id} type="button" className="hero-dot" aria-label={label}
        aria-pressed={activeSlide === index} onClick={() => setActiveSlide(index)} />)}
    </div>}
  </section>;
}
