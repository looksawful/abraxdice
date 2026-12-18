'use client';

import { faqTitle, faq, about, aboutPhotos } from '@/content/home';
import { mediaUrl } from '@/lib/catalogMedia';
import { contactsTitle, orderTelegram } from '@/content/contacts';
import OrderContact from './OrderContact';
import { useState } from 'react';
import { ChevronLeftIcon as ChevronLeft, ChevronRightIcon as ChevronRight } from '@heroicons/react/24/outline';
import HomeHero from './HomeHero';
import SampleImage from './SampleImage';
import ReadyMadeSets from './ReadyMadeSets';
import HowToBuy from './HowToBuy';
import ContactContent from './ContactContent';
import Benefits from './Benefits';
import DeliveryInfo from './DeliveryInfo';

const showHomepageContacts = false;

export default function Storefront() {
  const [photo, setPhoto] = useState(1);
  const [unavailablePhotos, setUnavailablePhotos] = useState<readonly string[]>([]);
  const currentPhoto = aboutPhotos[photo - 1];
  const movePhoto = (direction: number) => setPhoto(current => (current - 1 + direction + about.photoCount) % about.photoCount + 1);
  return <>
    <HomeHero />
    <div className="home-sections">
      <ReadyMadeSets />
      <Benefits />
      <HowToBuy onHome />
      <DeliveryInfo />
      <section className="wrapper section stack" id="faq">
        <h2 className="section-title">{faqTitle}</h2>
        <div className="faq-list">
          {faq.map(({ question, answer, orderLink }) => <details key={question}>
            <summary>{question}</summary>
            {answer && <p>{answer}{orderLink && <> <OrderContact>{orderTelegram.handle}</OrderContact></>}</p>}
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
          <h3>{about.storyTitle}</h3>
          {about.story.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
          <p>{about.text}</p>
        </div>
      </section>
      {showHomepageContacts && <section className="wrapper section stack" id="contacts">
        <h2 className="section-title">{contactsTitle}</h2>
        <ContactContent />
      </section>}
    </div>
  </>;
}
