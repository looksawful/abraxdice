'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Box, ChevronLeft, ChevronRight } from 'lucide-react';
import PrototypeDie from './PrototypeDie';
import ReadyMadeSets from './ReadyMadeSets';
import HowToBuy from './HowToBuy';
import ContactContent from './ContactContent';
import Benefits from './Benefits';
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
  const moveHero = (direction: number) => setHeroConfig(current => {
    const index = availableBodyColors.findIndex(color => color.id === current.style.bodyColor);
    return { ...current, style: { ...current.style, bodyColor: availableBodyColors[(index + direction + availableBodyColors.length) % availableBodyColors.length].id } };
  });
  return <>
    <section className="wrapper hero hero-centered" aria-labelledby="hero-title">
      <div className="hero-object" role="region" aria-roledescription="слайдер" aria-label="Варианты кубиков">
        {heroConfig && <PrototypeDie model={getSetModel('d20', heroConfig)} color={bodyColors.find(color => color.id === heroConfig.style.bodyColor)!.preview} clear={heroConfig.style.bodyColor === 'clear'} ink={heroConfig.style.numeralColor} filler={heroConfig.style.filler} fallback={(process.env.NEXT_PUBLIC_BASE_PATH || '') + setThumbnail('d20', heroConfig)} label="D20" passive />}
        <div className="hero-slider-controls">
          <button type="button" aria-label="Предыдущий кубик" disabled={!heroConfig} onClick={() => moveHero(-1)}><ChevronLeft className="icon" aria-hidden="true" /></button>
          <span aria-live="polite">{heroConfig ? bodyColors.find(color => color.id === heroConfig.style.bodyColor)?.name : 'Загрузка'}</span>
          <button type="button" aria-label="Следующий кубик" disabled={!heroConfig} onClick={() => moveHero(1)}><ChevronRight className="icon" aria-hidden="true" /></button>
        </div>
      </div>
      <div className="hero-copy stack">
        <h1 id="hero-title">Магазин авторских кубов </h1>
        <p>Хотите вдохнуть жизнь в ваше приключение? </p>
        <Link href="/constructor" className="button button-black"><span>Собрать свой набор</span><Box className="icon" aria-hidden="true" /></Link><Link href="/catalog">Готовые наборы</Link>
      </div>
    </section>
    <Benefits />
    <ReadyMadeSets />
    <HowToBuy onHome />
    <DeliveryInfo />
    <section className="wrapper section stack" id="faq">
      <h2 className="section-title">Частые вопросы</h2>
      <div className="faq-list">
        {[
          'Можно ли заказать один кубик?',
          'Можно ли изменить состав набора?',
          'Как обсудить индивидуальный заказ?',
          'Как выбрать кубик?',
          'Какие формы доступны?',
          'Можно изменить цвет?',
          'Что с материалами?',
          'Можно заказать свой вариант?',
          'Как узнать стоимость?',
          'Когда будет готов заказ?',
          'Как получить кубики?',
          'Как связаться с вами?',
        ].map(question => <details key={question}>
          <summary>{question}</summary>
          <p>Подробная информация по этому вопросу появится после согласования содержания. Этот временный абзац помогает проверить читаемость текста и поведение раскрывающегося блока на разных экранах. Окончательные условия и формулировки добавим перед выпуском сайта.</p>
        </details>)}
      </div>
    </section>
    <section className="wrapper section about-section" id="about">
      <figure className="about-panorama editorial-photo">
        <img src={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/photos/casting-vacuum-chamber.jpg`}
          alt="Вакуумная камера с манометром для удаления пузырьков из смолы"
          width={1065} height={1181} loading="lazy" decoding="async" />
        <figcaption>
          Иллюстрация оборудования: <a href="https://commons.wikimedia.org/wiki/File:Studio_vacuum_chamber.jpg" target="_blank" rel="noopener noreferrer">Emccorm / Wikimedia Commons</a>,
          {' '}<a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener noreferrer">CC BY 3.0</a> (кадрировано).
        </figcaption>
      </figure>
      <div className="editorial-copy prose">
        <img className="abraxdice-mascot" src={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/brand/abraxdice-mascot.svg`} width={160} height={160} alt="Маскот abraxdice" loading="lazy" />
        <h2 className="section-title">О нас</h2>
        <p>В этом разделе будет история проекта: как появилась идея и что определяет характер коллекции. Пока мы используем временный текст, чтобы проверить ритм длинного абзаца и сочетание с фотографиями. После утверждения содержания он будет заменён полноценным описанием.</p>
      </div>
    </section>
    <section className="wrapper section stack" id="contacts">
      <h2 className="section-title">Контакты</h2>
      <ContactContent />
    </section>
    <ScrollProgress />
  </>;
}
