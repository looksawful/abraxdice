'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { DiceConfig, DiceShape } from '@/lib/catalog';
import { shellColors } from '@/lib/catalog';
import { initialSetSlots, swapSetDie } from '@/lib/setPrototype';
import PrototypeDie from './PrototypeDie';
import styles from './SetConfiguratorPrototype.module.css';

type VariantShape = 'd4' | 'd6';
const colorFiles = ['black', 'green', 'red', 'blue'];
const counts = { d4: 3, d6: 2 };
const positions = ['northWest', 'northEast', 'east', 'southEast', 'southWest', 'west'] as const;
const base = `${process.env.NEXT_PUBLIC_BASE_PATH || ''}/models/set-prototype`;
const isVariable = (shape: DiceShape): shape is VariantShape => shape === 'd4' || shape === 'd6';

// A single, reference-led prototype: the old configurator and cart stay intact.
export default function SetConfiguratorPrototype() {
  const [active, setActive] = useState<DiceShape>('d20');
  const [slots, setSlots] = useState<DiceShape[]>(initialSetSlots);
  const [variants, setVariants] = useState<Record<VariantShape, number>>({ d4: 0, d6: 0 });
  const [colorIndex, setColorIndex] = useState(0);
  const [review, setReview] = useState(false);
  const color = shellColors[colorIndex];
  const asset = (shape: DiceShape) => isVariable(shape) ? `${shape}-${variants[shape] + 1}` : shape === 'd%' ? 'd00' : shape;
  const thumb = (shape: DiceShape) => `${base}/${asset(shape)}-${colorFiles[colorIndex]}.webp`;
  const select = (index: number) => { const next = swapSetDie(active, slots, index); setActive(next.active); setSlots(next.slots); };
  const step = (shape: VariantShape, direction: number) => setVariants(current => ({
    ...current, [shape]: (current[shape] + direction + counts[shape]) % counts[shape],
  }));
  const variantPicker = (shape: VariantShape, mobile = false) => <div role="group" className={mobile ? styles.mobileVariants : styles.variants} aria-label={`Вариант ${shape.toUpperCase()}`}>
    <button type="button" className={styles.variantArrow} onClick={() => step(shape, -1)} aria-label={`Предыдущий вариант ${shape.toUpperCase()}`}><ChevronLeft aria-hidden="true" /></button>
    <span className={styles.dots} aria-hidden="true">{Array.from({ length: counts[shape] }, (_, index) => <i key={index} data-current={index === variants[shape]} />)}</span>
    <span className={styles.srOnly} role="status">{shape.toUpperCase()}: вариант {variants[shape] + 1} из {counts[shape]}</span>
    <button type="button" className={styles.variantArrow} onClick={() => step(shape, 1)} aria-label={`Следующий вариант ${shape.toUpperCase()}`}><ChevronRight aria-hidden="true" /></button>
  </div>;

  return <section className={styles.page}>
    <div className={styles.layout}>
      <div className={styles.stage}>
        <div className={styles.wheel} aria-label="Состав набора из семи кубиков">
          <img className={styles.petals} src={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/models/set-prototype/wheel.svg`} alt="" />
          {slots.map((shape, index) => <div key={positions[index]} className={`${styles.slot} ${styles[positions[index]]}`}>
            <button type="button" className={styles.dieButton} data-shape={shape} aria-label={`Посмотреть ${shape.toUpperCase()} в центре`} onClick={() => select(index)}>
              <img src={thumb(shape)} alt="" draggable="false" /><span>{shape.toUpperCase()}</span>
            </button>
            {isVariable(shape) && <div className={styles.desktopVariants}>{variantPicker(shape)}</div>}
          </div>)}
          <div className={styles.center}>
            <PrototypeDie model={asset(active)} color={color.value} fallback={thumb(active)} />
            <div className={styles.centerLabel} aria-live="polite">{active.toUpperCase()}</div>
            {isVariable(active) && <div className={styles.centerVariant}>{variantPicker(active)}</div>}
          </div>
        </div>
        <div className={styles.phoneVariants}>
          {(['d4', 'd6'] as const).map(shape => <div key={shape} className={styles.phoneVariantRow}><span>{shape.toUpperCase()}</span>{variantPicker(shape, true)}</div>)}
        </div>
        <fieldset className={styles.colors}>
          <legend>Цвет набора</legend>
          <div className={styles.colorRow}>{shellColors.map((item, index) => <button key={item.value} type="button" aria-pressed={index === colorIndex} onClick={() => setColorIndex(index)}>
            <span className={styles.swatch} style={{ backgroundColor: item.value }} /><span>{item.name}</span>
          </button>)}</div>
        </fieldset>
      </div>
      <div className={styles.info}>
        <div className={styles.eyebrow}><span>СОБЕРИ СВОЙ НАБОР</span><span>{review ? '02 / 02' : '01 / 02'}</span></div>
        {!review ? <>
          <h1 aria-label="Настрой набор">Настрой{' '}<br />набор<span className={styles.period}>.</span></h1>
          <p className={styles.lead}>Семь кубиков для твоей истории.</p>
          <div className={styles.divider} />
          <p>Выбери кубик, чтобы рассмотреть его ближе. Для D4 и D6 можно переключить вариант.</p>
          <p>Цвет применяется ко всему набору.</p>
          <button type="button" className={styles.next} onClick={() => setReview(true)}>Далее <ArrowRight aria-hidden="true" /></button>
        </> : <>
          <h1 aria-label="Твой набор">Твой{' '}<br />набор<span className={styles.period}>.</span></h1>
          <p className={styles.lead}>Всё готово для просмотра.</p>
          <div className={styles.divider} />
          <dl className={styles.summary}>
            <div><dt>Состав</dt><dd>D4 · D6 · D8 · D10 · D12 · D20 · D%</dd></div>
            <div><dt>Вариант D4</dt><dd>{variants.d4 + 1} из 3</dd></div>
            <div><dt>Вариант D6</dt><dd>{variants.d6 + 1} из 2</dd></div>
            <div><dt>Цвет</dt><dd>{color.name}</dd></div>
          </dl>
          <p className={styles.note}>Предпросмотр набора. Оформление заказа здесь пока не подключено.</p>
          <button type="button" className={styles.next} onClick={() => setReview(false)}><ArrowLeft aria-hidden="true" /> Назад к настройке</button>
        </>}
        <p className={styles.caption}>ABRAXDICE&nbsp; / &nbsp;SET CONFIGURATOR</p>
      </div>
    </div>
  </section>;
}
