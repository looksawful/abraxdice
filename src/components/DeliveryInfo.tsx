'use client';

import { deliveryCopy } from '@/content/delivery';
import { useState } from 'react';

export default function DeliveryInfo() {
  const [mapActive, setMapActive] = useState(false);
  return <section id="delivery" className="wrapper section delivery-info" aria-labelledby="delivery-title">
    <div className="delivery-copy stack">
      <div className="prose">
        <h2 id="delivery-title" className="section-title">{deliveryCopy.infoTitle}</h2>
        <h3>{deliveryCopy.addressTitle}</h3>
        <p>{deliveryCopy.addressPending}</p>
      </div>
      <div className="prose">
        <h3>{deliveryCopy.conditionsTitle}</h3>
        <p>{deliveryCopy.conditions}</p>
      </div>
    </div>
    <div className="delivery-map" onBlurCapture={event => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setMapActive(false);
    }}>
      <div className="delivery-map-frame" tabIndex={0} role="group"
        aria-label={deliveryCopy.mapLabel}
        data-active={mapActive ? 'true' : 'false'}
        onPointerMove={event => { if (event.pointerType === 'mouse' && Math.abs(event.movementX) + Math.abs(event.movementY) > 2) setMapActive(true); }}
        onClick={() => setMapActive(true)}
        onPointerLeave={() => setMapActive(false)}
        onKeyDown={event => {
          if (event.key === 'Escape') setMapActive(false);
          if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            setMapActive(true);
          }
        }}
        >
        <iframe title={deliveryCopy.mapTitle}
          src="https://www.openstreetmap.org/export/embed.html?bbox=37.3%2C55.5%2C37.9%2C55.9&layer=mapnik"
          loading="lazy" tabIndex={mapActive ? 0 : -1} referrerPolicy="strict-origin-when-cross-origin" />
      </div>
      <div className="delivery-map-caption">
        <span>{deliveryCopy.mapCaption}</span>
      </div>
    </div>
  </section>;
}
