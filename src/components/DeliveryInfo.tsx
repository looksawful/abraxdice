'use client';

import { deliveryCopy, pickupMap } from '@/content/delivery';
import { contactsCopy, orderTelegram } from '@/content/contacts';
import OrderContact from './OrderContact';
import { useState } from 'react';

export default function DeliveryInfo() {
  const [mapActive, setMapActive] = useState(false);
  return <section id="delivery" className="wrapper section delivery-info" aria-labelledby="delivery-title">
    <div className="delivery-copy stack">
      <div className="prose">
        <h2 id="delivery-title" className="section-title">{deliveryCopy.infoTitle}</h2>
        <h3>{deliveryCopy.addressTitle}</h3>
        <p>{deliveryCopy.address}</p>
      </div>
      <div className="prose">
        <h3>{deliveryCopy.conditionsTitle}</h3>
        <p>{deliveryCopy.conditions}</p>
        <p><OrderContact>{contactsCopy.action}: {orderTelegram.handle}</OrderContact></p>
      </div>
    </div>
    <div className="delivery-map">
      <div className="delivery-map-frame" data-active={mapActive ? 'true' : 'false'}>
        <button type="button" className="delivery-map-activate" aria-pressed={mapActive}
          onClick={() => setMapActive(active => !active)}
          onKeyDown={event => {
            if (event.key === 'Escape' && mapActive) {
              event.preventDefault();
              setMapActive(false);
            }
          }}>
          {mapActive ? deliveryCopy.mapDeactivate : deliveryCopy.mapActivate}
        </button>
        <iframe title={deliveryCopy.mapTitle}
          src={pickupMap.embed}
          loading="lazy" tabIndex={mapActive ? 0 : -1} referrerPolicy="strict-origin-when-cross-origin" />
      </div>
      <div className="delivery-map-caption">
        <span>{deliveryCopy.mapCaption}</span>{' · '}<a href={pickupMap.directions}>{deliveryCopy.openMap}</a>
      </div>
    </div>
  </section>;
}
