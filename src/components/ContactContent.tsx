'use client';

import { contactsCopy, contactChannels } from '@/content/contacts';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { CameraIcon as Camera, EnvelopeIcon as Mail, PhoneIcon as Phone, PaperAirplaneIcon as Send } from '@heroicons/react/24/outline';

const channels = [
  { ...contactChannels.telegram, Icon: Send },
  { ...contactChannels.instagram, Icon: Camera },
  { ...contactChannels.email, Icon: Mail },
  { ...contactChannels.phone, Icon: Phone },
];

export default function ContactContent() {
  const [submitted, setSubmitted] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const resultRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (submitted) resultRef.current?.focus(); }, [submitted]);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setInvalid(false);
    setSubmitted(true);
  };
  return <div className="contact-content switcher">
    <div className="stack contact-options">
      <div className="prose">
        <h3>{contactsCopy.title}</h3>
        <p>{contactsCopy.intro}</p>
      </div>
      <ul className="contact-methods stack">
        {channels.map(({ title, detail, Icon }) =>
          <li className="contact-method" key={title}>
            <div className="cluster">
              <Icon className="icon" aria-hidden="true" />
              <span className="stack"><strong>{title}</strong><span>{detail}</span></span>
            </div>
          </li>
        )}
      </ul>
    </div>
    <form id="contact-form" className="contact-form stack" onSubmit={onSubmit} onInput={() => { setSubmitted(false); setInvalid(false); }} onInvalid={() => { setInvalid(true); setSubmitted(false); }} aria-describedby="contact-demo-note">
      <div className="prose">
        <h3>{contactsCopy.formTitle}</h3>
        <p id="contact-demo-note">{contactsCopy.formNote}</p>
      </div>
      <label className="stack" htmlFor="contact-name">{contactsCopy.name}
        <input id="contact-name" name="name" type="text" autoComplete="name" required maxLength={80} />
      </label>
      <label className="stack" htmlFor="contact-reply">{contactsCopy.reply}
        <input id="contact-reply" name="reply" type="email" autoComplete="email" required maxLength={150} />
      </label>
      <label className="stack" htmlFor="contact-message">{contactsCopy.message}
        <textarea id="contact-message" name="message" rows={4} required maxLength={1500} />
      </label>
      <button className="button button-black" type="submit">{contactsCopy.submit}</button>
      {invalid && <p role="alert">{contactsCopy.invalid}</p>}
      {submitted && <p ref={resultRef} tabIndex={-1} role="status">{contactsCopy.submitted}</p>}
    </form>
  </div>;
}
