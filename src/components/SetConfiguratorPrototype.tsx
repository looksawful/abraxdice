'use client';

import { useState, type CSSProperties } from 'react';
import { useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { diceShapes, fontNames, fontStyles, shellColors, type DiceShape, type FontStyle } from '@/lib/catalog';
import { initialSetSlots, swapSetDie } from '@/lib/setPrototype';
import PrototypeDie from './PrototypeDie';
import styles from './SetConfiguratorPrototype.module.css';

type VariantShape = 'd4' | 'd6';
type DieColors = Record<DiceShape, number>;
const colorFiles = ['black', 'green', 'red', 'blue'];
const counts = { d4: 3, d6: 2 };
const positions = ['northWest', 'northEast', 'east', 'southEast', 'southWest', 'west'] as const;
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
const base = `${basePath}/models/set-prototype`;
const isVariable = (shape: DiceShape): shape is VariantShape => shape === 'd4' || shape === 'd6';

export default function SetConfiguratorPrototype() {
  const params = useSearchParams();
  const requestedStep = params.get('step');
  const screen = requestedStep === '2' || requestedStep === '3' || requestedStep === '4' ? Number(requestedStep) : 1;
  const [active, setActive] = useState<DiceShape>('d20');
  const [slots, setSlots] = useState<DiceShape[]>(initialSetSlots);
  const [variants, setVariants] = useState<Record<VariantShape, number>>({ d4: 0, d6: 0 });
  const [colors, setColors] = useState<DieColors>(() => Object.fromEntries(diceShapes.map(shape => [shape, 0])) as DieColors);
  const [font, setFont] = useState<FontStyle>(fontStyles[0]);
  const [numeralColor, setNumeralColor] = useState(0);

  const asset = (shape: DiceShape) => isVariable(shape) ? `${shape}-${variants[shape] + 1}` : shape === 'd%' ? 'd00' : shape;
  const thumb = (shape: DiceShape) => `${base}/${asset(shape)}-${colorFiles[colors[shape]]}.webp`;
  const select = (index: number) => { const next = swapSetDie(active, slots, index); setActive(next.active); setSlots(next.slots); };
  const stepVariant = (shape: VariantShape, direction: number) => setVariants(current => ({
    ...current, [shape]: (current[shape] + direction + counts[shape]) % counts[shape],
  }));
  const variantPicker = (shape: VariantShape) => <div role="group" className={styles.variants} aria-label={`Вариант ${shape.toUpperCase()}`}>
    <button type="button" className={styles.variantArrow} onClick={() => stepVariant(shape, -1)} aria-label={`Предыдущий вариант ${shape.toUpperCase()}`}><ChevronLeft aria-hidden="true" /></button>
    <span className={styles.dots} aria-hidden="true">{Array.from({ length: counts[shape] }, (_, index) => <i key={index} data-current={index === variants[shape]} />)}</span>
    <span className={styles.srOnly} role="status">{shape.toUpperCase()}: вариант {variants[shape] + 1} из {counts[shape]}</span>
    <button type="button" className={styles.variantArrow} onClick={() => stepVariant(shape, 1)} aria-label={`Следующий вариант ${shape.toUpperCase()}`}><ChevronRight aria-hidden="true" /></button>
  </div>;
  const setColor = (index: number) => setColors(current => screen === 1
    ? Object.fromEntries(diceShapes.map(shape => [shape, index])) as DieColors
    : { ...current, [active]: index });
  const stepFont = (direction: number) => setFont(current => fontStyles[(fontStyles.indexOf(current) + direction + fontStyles.length) % fontStyles.length]);

  return <section className={styles.page}>
    <div className={`${styles.stage} ${screen === 3 ? styles.fontStage : ''}`}>
      {(screen === 1 || screen === 2) && <>
        <div className={`${styles.wheel} ${screen === 2 ? styles.individualWheel : ''}`} aria-label="Состав набора из семи кубиков">
          <img className={styles.petals} src={`${base}/wheel.svg`} alt="" />
          {slots.map((shape, index) => <div key={positions[index]} className={`${styles.slot} ${styles[positions[index]]}`}>
            <button type="button" className={styles.dieButton} data-shape={shape} aria-label={`Посмотреть ${shape.toUpperCase()} в центре`} onClick={() => select(index)}>
              <img src={thumb(shape)} alt="" draggable="false" />
            </button>
            {screen === 1 && isVariable(shape) && variantPicker(shape)}
          </div>)}
          <div className={styles.center}>
            <PrototypeDie model={asset(active)} color={shellColors[colors[active]].value} fallback={thumb(active)} />
            {screen === 1 && isVariable(active) && <div className={styles.centerVariant}>{variantPicker(active)}</div>}
          </div>
        </div>
        <fieldset className={styles.colors} aria-label={screen === 1 ? 'Цвет набора' : 'Цвет кубика'}>
          {shellColors.map((item, index) => <button key={item.value} type="button" aria-pressed={index === colors[active]} onClick={() => setColor(index)}>
            <span className={styles.swatch} style={{ backgroundColor: item.value }} /><span>{item.name}</span>
          </button>)}
        </fieldset>
        <h1>{screen === 1 ? 'Настрой набор' : 'Настрой кубик'}</h1>
      </>}

      {screen === 3 && <>
        <div className={styles.numeralWheel} aria-hidden="true">
          {[{ radius: 39, size: 17, opacity: 1 }, { radius: 26, size: 11, opacity: .57 }, { radius: 14, size: 6, opacity: .29 }].map((ring, ringIndex) =>
            Array.from({ length: 10 }, (_, digit) => {
              const angle = (-126 + digit * 36) * Math.PI / 180;
              const rotation = -126 + digit * 36 + 90;
              const tileStyle: CSSProperties = {
                left: `${50 + Math.cos(angle) * ring.radius}%`, top: `${50 + Math.sin(angle) * ring.radius}%`,
                width: `${ring.size}%`, opacity: ring.opacity, transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
              };
              const glyphStyle: CSSProperties = {
                backgroundColor: numeralColor === 0 ? '#cd9200' : '#929292',
                maskImage: `url(${basePath}/numerals/${font}.webp)`, maskSize: '800% 400%',
                maskPosition: `${(digit % 8) / 7 * 100}% ${Math.floor(digit / 8) / 3 * 100}%`,
                transform: `rotate(${-rotation}deg)`,
              };
              return <div key={`${ringIndex}-${digit}`} className={styles.numeralTile} style={tileStyle}><span style={glyphStyle} /></div>;
            }))}
        </div>
        <h1>Настрой шрифт</h1>
        <div className={styles.fontPicker}>
          <button type="button" onClick={() => stepFont(-1)} aria-label="Предыдущий шрифт"><ChevronLeft aria-hidden="true" /></button>
          <select value={font} onChange={event => setFont(event.target.value as FontStyle)} aria-label="Шрифт">
            {fontStyles.map(name => <option key={name} value={name}>{fontNames[name]}</option>)}
          </select>
          <button type="button" onClick={() => stepFont(1)} aria-label="Следующий шрифт"><ChevronRight aria-hidden="true" /></button>
        </div>
        <div className={styles.numeralColors} role="group" aria-label="Цвет цифр">
          {['#cd9200', '#929292'].map((value, index) => <button key={value} type="button" aria-label={index === 0 ? 'Золотой' : 'Серый'} aria-pressed={numeralColor === index} onClick={() => setNumeralColor(index)}><span style={{ backgroundColor: value }} /></button>)}
        </div>
      </>}

      {screen === 4 && <>
        <div className={`${styles.wheel} ${styles.fillerWheel}`} aria-hidden="true">
          <img className={styles.petals} src={`${base}/wheel.svg`} alt="" />
          <svg className={styles.cube} viewBox="0 0 200 220" fill="none">
            <path d="M100 4 196 58 100 113 4 58Z" fill="#d8d8d8" />
            <path d="M4 58 100 113V216L4 160Z" fill="#969696" />
            <path d="M196 58 100 113V216L196 160Z" fill="#bdbdbd" />
          </svg>
        </div>
        <h1>Настрой наполнитель</h1>
      </>}
    </div>
  </section>;
}
