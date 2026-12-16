import { deliveryCopy, pickupMap } from '@/content/delivery';
import { contactsCopy, orderTelegram } from '@/content/contacts';
import OrderContact from './OrderContact';
import { mediaUrl } from '@/lib/catalogMedia';

export default function DeliveryInfo() {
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
      <div className="delivery-map-frame">
        <img src={mediaUrl(pickupMap.image)} alt={deliveryCopy.mapTitle} width={1000} height={620}
          loading="lazy" decoding="async" />
      </div>
      <div className="delivery-map-caption">
        <span>{deliveryCopy.mapCaption}</span>
        <a href={pickupMap.directions} target="_blank" rel="noopener noreferrer">{deliveryCopy.openMap}</a>
      </div>
    </div>
  </section>;
}
