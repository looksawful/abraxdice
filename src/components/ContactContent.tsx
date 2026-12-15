import { contactsCopy, orderTelegram } from '@/content/contacts';

export default function ContactContent() {
  return <div className="contact-content">
    <div className="stack contact-options">
      <div className="prose">
        <h3>{contactsCopy.title}</h3>
        <p>{contactsCopy.intro}</p>
      </div>
      <a className="button button-black" href={orderTelegram.href}>{orderTelegram.handle}</a>
    </div>
  </div>;
}
