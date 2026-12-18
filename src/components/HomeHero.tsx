'use client';

import Link from 'next/link';
import { useContext, useEffect, useRef, useState } from 'react';
import { hero } from '@/content/home';
import { mediaUrl } from '@/lib/catalogMedia';
import { bodyColors, createSetDraft, setBodyColor, setThumbnail, type BodyColor } from '@/lib/setPrototype';
import HeroDiceOrbit from './HeroDiceOrbit';
import GrainientAtmosphere from './GrainientAtmosphere';
import { HomeColorContext } from './SiteNavigation';

const heroColorInterval = 6000;
const colors = ['red', 'blue', 'green', 'yellow', 'black'] as const satisfies readonly BodyColor[];
const defaultConfig = createSetDraft();
const colorChoices = colors.map(id => {
  const color = bodyColors.find(choice => choice.id === id)!;
  return { ...color, poster: setThumbnail('d20', setBodyColor(defaultConfig, id)) };
});

export default function HomeHero() {
  const section = useRef<HTMLElement>(null);
  const setHomeColor = useContext(HomeColorContext);
  const [colorIndex, setColorIndex] = useState(0);
  const [activeSlide, setActiveSlide] = useState(0);
  const color = colorChoices[colorIndex];
  const config = setBodyColor(defaultConfig, color.id);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const host = section.current;
    if (!host) return;
    let visible = true;
    const advance = () => {
      if (reduced.matches || document.hidden || !visible) return;
      const orbit = host.querySelector<HTMLElement>('[data-hero-orbit]');
      if (orbit && (orbit.dataset.grab === 'true' || (orbit.dataset.inspect && orbit.dataset.inspect !== 'group'))) return;
      setColorIndex(index => (index + 1) % colors.length);
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    observer.observe(host);
    const timer = window.setInterval(advance, heroColorInterval);
    return () => { window.clearInterval(timer); observer.disconnect(); };
  }, []);

  useEffect(() => { setHomeColor(color.id); }, [color.id, setHomeColor]);
  // Media slides are independent of the selected dice color. Add real media here,
  // not another entry for a color variation of the same canvas.
  const mediaSlides = [{
    id: 'dice-orbit',
    label: hero.region,
    content: <HeroDiceOrbit configuration={config} color={color.preview} />,
  }];
  const slide = mediaSlides[activeSlide] ?? mediaSlides[0];

  return <section ref={section} className="hero hero-split" aria-labelledby="hero-title" data-set-color={config.style.bodyColor}
    data-multiple-slides={mediaSlides.length > 1 ? '' : undefined}>
    <GrainientAtmosphere />
    <img className="hero-wordmark" src={mediaUrl('/brand/packaging/abrax-wordmark-white.svg')}
      width={1108} height={364} alt={hero.brand} fetchPriority="high" />
    <div className="hero-object" role="region" aria-label={slide.label} data-slide={slide.id}>
      {slide.content}
    </div>
    <div className="hero-copy">
      <h1 id="hero-title">{hero.title}{' '}<span className="hero-subtitle">{hero.subtitle}</span></h1>
    </div>
    <div className="hero-color-controls" hidden role="group" aria-label={hero.colorControls}>
      {colorChoices.map(({ id, name, poster }, index) => <button key={id} type="button" className="hero-thumb"
        data-set-color={id} aria-label={name} aria-pressed={config.style.bodyColor === id} onClick={() => setColorIndex(index)}>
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
