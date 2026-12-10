'use client';

import Link from 'next/link';
import { hero, faqTitle, faq, about } from '@/content/home';
import { contactsTitle } from '@/content/contacts';
import { useEffect, useState } from 'react';
import { Box, ChevronLeft, ChevronRight } from 'lucide-react';
import PrototypeDie from './PrototypeDie';
import ReadyMadeSets from './ReadyMadeSets';
import HowToBuy from './HowToBuy';
import ContactContent from './ContactContent';
import Benefits from './Benefits';
import DeliveryInfo from './DeliveryInfo';
import ScrollProgress from './ScrollProgress';
import { createSetDraft, readSetAccent, SET_ACCENT_KEY, bodyColors, availableBodyColors, getSetModel, setThumbnail } from '@/lib/setPrototype';

export default function Storefront() {
  const [heroConfig, setHeroConfig] = useState(createSetDraft);
  useEffect(() => {
    try {
      const saved = createSetDraft();
      const accent = readSetAccent(localStorage.getItem(SET_ACCENT_KEY), saved);
      setHeroConfig(accent && availableBodyColors.some(color => color.id === accent.bodyColor) ? { ...saved, style: { ...saved.style, ...accent } } : saved);
    } catch {}
  }, []);
  const moveHero = (direction: number) => setHeroConfig(current => {
    const index = availableBodyColors.findIndex(color => color.id === current.style.bodyColor);
    return { ...current, style: { ...current.style, bodyColor: availableBodyColors[(index + direction + availableBodyColors.length) % availableBodyColors.length].id } };
  });
  return <>
    <section className="wrapper hero hero-centered" aria-labelledby="hero-title">
      <div className="hero-object" role="region" aria-roledescription={hero.roleDescription} aria-label={hero.region}>
        {heroConfig && <PrototypeDie model={getSetModel('d20', heroConfig)} color={bodyColors.find(color => color.id === heroConfig.style.bodyColor)!.preview} clear={heroConfig.style.bodyColor === 'clear'} ink={heroConfig.style.numeralColor} filler={heroConfig.style.filler} fallback={(process.env.NEXT_PUBLIC_BASE_PATH || '') + setThumbnail('d20', heroConfig)} label="D20" passive />}
        <div className="hero-slider-controls">
          <button type="button" aria-label={hero.previous} disabled={!heroConfig} onClick={() => moveHero(-1)}><ChevronLeft className="icon" aria-hidden="true" /></button>
          <span aria-live="polite">{heroConfig ? bodyColors.find(color => color.id === heroConfig.style.bodyColor)?.name : hero.loading}</span>
          <button type="button" aria-label={hero.next} disabled={!heroConfig} onClick={() => moveHero(1)}><ChevronRight className="icon" aria-hidden="true" /></button>
        </div>
      </div>
      <div className="hero-copy stack">
        <h1 id="hero-title">{hero.title}</h1>
        <p>{hero.subtitle}</p>
        <Link href="/constructor" className="button button-black"><span>{hero.configure}</span><Box className="icon" aria-hidden="true" /></Link><Link href="/catalog">{hero.readyMade}</Link>
      </div>
    </section>
    <Benefits />
    <ReadyMadeSets />
    <HowToBuy onHome />
    <DeliveryInfo />
    <section className="wrapper section stack" id="faq">
      <h2 className="section-title">{faqTitle}</h2>
      <div className="faq-list">
        {faq.map(({ question, answer }) => <details key={question}>
          <summary>{question}</summary>
          {answer && <p>{answer}</p>}
        </details>)}
      </div>
    </section>
    <section className="wrapper section about-section" id="about">
      <figure className="about-panorama editorial-photo">
        <img src={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/photos/casting-vacuum-chamber.jpg`}
          alt={about.imageAlt}
          width={1065} height={1181} loading="lazy" decoding="async" />
        <figcaption>
          {about.credit}<a href="https://commons.wikimedia.org/wiki/File:Studio_vacuum_chamber.jpg" target="_blank" rel="noopener noreferrer">{about.author}</a>,
          {' '}<a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener noreferrer">{about.license}</a>{about.crop}
        </figcaption>
      </figure>
      <div className="editorial-copy prose">
        <img className="abraxdice-mascot" src={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/brand/abraxdice-mascot.svg`} width={160} height={160} alt={about.mascotAlt} loading="lazy" />
        <h2 className="section-title">{about.title}</h2>
        <p>{about.text}</p>
      </div>
    </section>
    <section className="wrapper section stack" id="contacts">
      <h2 className="section-title">{contactsTitle}</h2>
      <ContactContent />
    </section>
    <ScrollProgress />
  </>;
}
