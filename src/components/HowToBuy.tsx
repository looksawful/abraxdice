'use client';

import Link from 'next/link';
import { Box, Send, Clock, Truck } from 'lucide-react';
import Breadcrumbs from './Breadcrumbs';

export default function HowToBuy({ onHome = false }: { onHome?: boolean }) {
  return <section id={onHome ? 'how-to-buy' : undefined}
    className={`wrapper section how-to-buy stack${onHome ? '' : ' page-section'}`}>
    {!onHome && <Breadcrumbs current="Доставка" />}
    <div className="how-to-buy-intro prose">
      {!onHome && <h1 className="page-title">Доставка</h1>}<h2 className="section-title">Как оформить заказ</h2>
      <p>Выберите готовый кубик или соберите свой вариант. Затем согласуйте детали, готовность и удобный способ получения через контактную форму.</p>
    </div>
    <ol className="how-to-buy-steps" aria-label="Шаги оформления заказа">
      <li className="how-to-buy-step stack">
        <span className="step-number" aria-hidden="true">1</span>
        <Box className="icon" aria-hidden="true" />
        <div className="prose"><h3>Выберите кубик</h3>
          <p>Найдите вариант в <Link href="/catalog">каталоге</Link> или <Link href="/constructor">создайте свой</Link> в конструкторе.</p></div>
      </li>
      <li className="how-to-buy-step stack">
        <span className="step-number" aria-hidden="true">2</span>
        <Send className="icon" aria-hidden="true" />
        <div className="prose"><h3>Оформите заказ</h3>
          <p>Укажите выбранный вариант и способ связи в <Link href="/contacts#contact-form">контактной форме</Link>. Пока форма демонстрационная и не отправляет заявки.</p></div>
      </li>
      <li className="how-to-buy-step stack">
        <span className="step-number" aria-hidden="true">3</span>
        <Clock className="icon" aria-hidden="true" />
        <div className="prose"><h3>Дождитесь готовности</h3>
          <p>Детали изготовления и дату готовности необходимо согласовать с командой перед подтверждением заказа.</p></div>
      </li>
      <li className="how-to-buy-step stack">
        <span className="step-number" aria-hidden="true">4</span>
        <Truck className="icon" aria-hidden="true" />
        <div className="prose"><h3>Заберите заказ</h3>
          <p>Выберите самовывоз или доставку. <Link href="/contacts#delivery">Адрес и условия получения</Link> уточняются при согласовании.</p></div>
      </li>
    </ol>
  </section>;
}
