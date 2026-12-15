import { contactsCopy, orderTelegram } from '@/content/contacts';
import OrderContact from './OrderContact';

export default function ContactContent() {
  return <div className="contact-content">
    <div className="stack contact-options">
      <div className="prose">
        <h3>{contactsCopy.title}</h3>
        <p>{contactsCopy.intro}</p>
      </div>
      <OrderContact className="button button-black">{orderTelegram.handle}</OrderContact>
    </div>
  </div>;
}
