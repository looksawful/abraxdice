'use client';

import Link from 'next/link';
import { hero, faqTitle, faq, about, aboutPhotos } from '@/content/home';
import { mediaUrl } from '@/lib/catalogMedia';
import { contactsTitle } from '@/content/contacts';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import HeroDiceOrbit from './HeroDiceOrbit';
import SampleImage from './SampleImage';
import ReadyMadeSets from './ReadyMadeSets';
import HowToBuy from './HowToBuy';
import ContactContent from './ContactContent';
// Benefits is temporarily withheld pending its redesign.
import DeliveryInfo from './DeliveryInfo';
import ScrollProgress from './ScrollProgress';
import { createSetDraft, readSetAccent, SET_ACCENT_KEY, bodyColors, availableBodyColors } from '@/lib/setPrototype';

export default function Storefront() {
  const [heroConfig, setHeroConfig] = useState(createSetDraft);
  const [useDefaultPigment, setUseDefaultPigment] = useState(false);
  useEffect(() => {
    const syncHeroAccent = () => {
      try {
        const saved = createSetDraft();
        const accent = readSetAccent(localStorage.getItem(SET_ACCENT_KEY), saved);
        const supported = accent && availableBodyColors.some(color => color.id === accent.bodyColor);
        setHeroConfig(supported ? { ...saved, style: { ...saved.style, ...accent } } : saved);
        setUseDefaultPigment(Boolean(accent && !supported));
      } catch {}
    };
    syncHeroAccent();
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea === localStorage && (event.key === SET_ACCENT_KEY || event.key === null)) syncHeroAccent();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const [photo, setPhoto] = useState(1);
  const [unavailablePhotos, setUnavailablePhotos] = useState<readonly string[]>([]);
  const currentPhoto = aboutPhotos[photo - 1];
  const movePhoto = (direction: number) => setPhoto(current => (current - 1 + direction + about.photoCount) % about.photoCount + 1);
  return <>
    <section className="hero hero-split" aria-labelledby="hero-title"
      data-use-default-pigment={useDefaultPigment ? '' : undefined}>
      <div className="hero-object" role="region" aria-label={hero.region}>
        <HeroDiceOrbit configuration={heroConfig} color={bodyColors.find(color => color.id === heroConfig.style.bodyColor)!.preview} />
      </div>
      <div className="hero-copy">
        <h1 id="hero-title">{hero.title}</h1>
        <img className="hero-wordmark" src={mediaUrl('/brand/packaging/abrax-wordmark-white.svg')}
          width={1108} height={364} alt={hero.brand} fetchPriority="high" />
      </div>
      <Link href="/constructor" className="button hero-action">{hero.configure}</Link>
    </section>
    <div className="home-sections">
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
    </div>
    <ScrollProgress />
  </>;
}
