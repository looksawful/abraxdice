'use client';

import Link from 'next/link';
import { hero, faqTitle, faq, about } from '@/content/home';
import { samplePhotos } from '@/content/diceSamples';
import { mediaUrl } from '@/lib/catalogMedia';
import { contactsTitle } from '@/content/contacts';
import { useEffect, useState } from 'react';
import { Box, ChevronLeft, ChevronRight } from 'lucide-react';
import PrototypeDie from './PrototypeDie';
import SampleImage from './SampleImage';
import ReadyMadeSets from './ReadyMadeSets';
import HowToBuy from './HowToBuy';
import ContactContent from './ContactContent';
// Benefits is temporarily withheld pending its redesign.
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
  const [photo, setPhoto] = useState(1);
  const [unavailablePhotos, setUnavailablePhotos] = useState<readonly string[]>([]);
  const currentPhoto = samplePhotos[photo - 1];
  const movePhoto = (direction: number) => setPhoto(current => (current - 1 + direction + about.photoCount) % about.photoCount + 1);
  return <>
    <section className="wrapper hero hero-centered" aria-labelledby="hero-title">
      <div className="hero-object" role="region" aria-label={hero.region}>
        {heroConfig && <PrototypeDie model={getSetModel('d20', heroConfig)} color={bodyColors.find(color => color.id === heroConfig.style.bodyColor)!.preview} clear={heroConfig.style.bodyColor === 'clear'} ink={heroConfig.style.numeralColor} filler={heroConfig.style.filler} fallback={(process.env.NEXT_PUBLIC_BASE_PATH || '') + setThumbnail('d20', heroConfig)} label="D20" passive />}
      </div>
      <div className="hero-copy stack">
        <h1 id="hero-title">{hero.title}</h1>
        <p>{hero.subtitle}</p>
        <Link href="/constructor" className="button button-black"><span>{hero.configure}</span><Box className="icon" aria-hidden="true" /></Link>
      </div>
    </section>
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
      <figure className="about-panorama editorial-photo" aria-label={about.galleryLabel}>
        {unavailablePhotos.includes(currentPhoto.id) ? <p role="status">{about.photoUnavailable}</p> :
          <SampleImage src={mediaUrl(currentPhoto.src)} alt={currentPhoto.alt} data-media-id={currentPhoto.id}
            width={currentPhoto.width} height={currentPhoto.height} loading="lazy" decoding="async"
            onUnavailable={() => setUnavailablePhotos(previous => previous.includes(currentPhoto.id) ? previous : [...previous, currentPhoto.id])} />}
        <button className="about-photo-prev" type="button" aria-label={about.previousPhoto} onClick={() => movePhoto(-1)}><ChevronLeft className="icon" aria-hidden="true" /></button>
        <button className="about-photo-next" type="button" aria-label={about.nextPhoto} onClick={() => movePhoto(1)}><ChevronRight className="icon" aria-hidden="true" /></button>
        <figcaption aria-live="polite">{about.photoLabel} {photo} из {about.photoCount}</figcaption>
      </figure>
      <div className="editorial-copy prose">
        <img className="about-logo" src={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/brand/packaging/abrax-lockup-on-dark.svg`} width={1108} height={861} alt={about.logoAlt} loading="lazy" />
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
