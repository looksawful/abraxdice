'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Check, ChevronLeft, ChevronRight, CircleOff, Gem, Layers3, Mountain, Sparkles, Sprout, Waves } from 'lucide-react';
import type { DiceShape } from '@/lib/catalog';
import {
  SET_DRAFT_KEY, createSetDraft, getSetModel, initialSetSlots, readSetDraft, setFillers,
  setFonts, setPalette, setSetColor, swapSetDie, type SetFiller, type SetFont,
} from '@/lib/setPrototype';
import PrototypeDie from './PrototypeDie';
import SetPetal, { petalPositions } from './SetPetal';
import styles from './SetConfiguratorPrototype.module.css';

const steps = ['Цвет', 'Форма', 'Цифры', 'Наполнитель'];
const titles = ['Цвет набора', 'Форма кубиков', 'Шрифт и цвет цифр', 'Наполнитель'];
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
const base = `${basePath}/models/set-prototype`;
const fillerIcons: Record<SetFiller, typeof Gem> = {
  none: CircleOff, glow: Sparkles, moss: Sprout, glass: Gem, foil: Layers3,
  glitter: Sparkles, 'black-streaks': Waves, 'white-streaks': Waves, stones: Mountain,
};

export default function SetConfiguratorPrototype() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const requestedStep = params.get('step');
  const screen = requestedStep === '2' || requestedStep === '3' || requestedStep === '4' ? Number(requestedStep) : 1;
  const [active, setActive] = useState<DiceShape>('d20');
  const [slots, setSlots] = useState<DiceShape[]>(initialSetSlots);
  const [draft, setDraft] = useState(createSetDraft);
  const [loaded, setLoaded] = useState(false);
  const [fillerOffset, setFillerOffset] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousScreen = useRef(screen);

  useEffect(() => {
    try {
      const saved = readSetDraft(localStorage.getItem(SET_DRAFT_KEY));
      if (saved) {
        setDraft(saved);
        setFillerOffset(Math.max(0, setFillers.findIndex(item => item.id === saved.filler) - 5));
      }
    } catch { /* The current set remains usable without storage. */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) try { localStorage.setItem(SET_DRAFT_KEY, JSON.stringify(draft)); } catch { /* Storage is optional. */ }
  }, [draft, loaded]);
  useEffect(() => {
    if (previousScreen.current !== screen) headingRef.current?.focus({ preventScroll: true });
    previousScreen.current = screen;
  }, [screen]);

  const navigate = (next: number) => {
    const query = new URLSearchParams(params.toString());
    query.set('step', String(next));
    router.push(`${pathname}?${query}`, { scroll: false });
  };
  const thumb = (shape: DiceShape) => `${base}/${getSetModel(shape, draft)}-${draft.color}${draft.ink === 'silver' ? '-silver' : ''}.webp`;
  const select = (shape: DiceShape) => {
    if (shape === active) return;
    const next = swapSetDie(active, slots, slots.indexOf(shape));
    setActive(next.active); setSlots(next.slots);
  };
  const stepFont = (direction: number) => setDraft(current => ({ ...current,
    font: setFonts[(setFonts.findIndex(item => item.id === current.font) + direction + setFonts.length) % setFonts.length].id,
  }));
  const glyphStyle = (digit: number): CSSProperties => ({
    maskImage: `url(${basePath}/numerals/${draft.font}.webp)`, maskSize: '800% 400%',
    maskPosition: `${(digit % 8) / 7 * 100}% ${Math.floor(digit / 8) / 3 * 100}%`,
  });
  const chosenFiller = setFillers.find(item => item.id === draft.filler)!;

  return <section className={`${styles.page} ${params.get('prototype') === 'set' ? styles.preview : ''}`} data-set-configurator data-step={screen}>
    <div className={styles.stage}>
      <nav className={styles.progress} aria-label="Этапы настройки набора">
        {steps.map((step, index) => <button key={step} type="button" aria-current={screen === index + 1 ? 'step' : undefined}
          onClick={() => navigate(index + 1)}><span className={styles.stepNumber}>{index + 1}</span><span>{step}</span></button>)}
      </nav>
      <div className={styles.scene}>
        {screen === 3 ? <div className={styles.numeralWheel} aria-hidden="true" data-ink={draft.ink}>
          {[{ radius: 39, size: 17, opacity: 1 }, { radius: 24, size: 10, opacity: .42 }].map((ring, ringIndex) =>
            Array.from({ length: 10 }, (_, digit) => {
              const angle = (-126 + digit * 36) * Math.PI / 180;
              const rotation = -126 + digit * 36 + 90;
              return <div key={`${ringIndex}-${digit}`} className={styles.numeralTile} style={{
                left: `${50 + Math.cos(angle) * ring.radius}%`, top: `${50 + Math.sin(angle) * ring.radius}%`,
                width: `${ring.size}%`, opacity: ring.opacity, transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
              }}><span style={{ ...glyphStyle(digit), transform: `rotate(${-rotation}deg)` }} /></div>;
            }))}
          <div className={styles.numberHero}><span style={glyphStyle(2)} /><span style={glyphStyle(0)} /></div>
        </div> : <div className={styles.wheel} aria-label={screen === 4 ? 'Выбор наполнителя набора' : 'Состав набора из семи кубиков'}>
          {screen === 4 ? petalPositions.map((position, index) => {
            const filler = setFillers[(fillerOffset + index) % setFillers.length];
            const Icon = fillerIcons[filler.id];
            return <SetPetal key={position} position={position} className={styles.fillerButton} aria-pressed={draft.filler === filler.id}
                onClick={() => setDraft(current => ({ ...current, filler: filler.id }))}>
                <Icon aria-hidden="true" /><span>{filler.name}</span>
            </SetPetal>;
          }) : slots.map((shape, index) => <SetPetal key={petalPositions[index]} position={petalPositions[index]}
            className={styles.dieButton} data-shape={shape} aria-label={`Посмотреть ${shape.toUpperCase()}`} onClick={() => select(shape)}>
              <img src={thumb(shape)} alt="" draggable="false" /><span>{shape.toUpperCase()}</span>
          </SetPetal>)}
          <div className={styles.center}>
            <PrototypeDie model={getSetModel(active, draft)} color={setPalette.find(item => item.id === draft.color)!.preview}
              ink={draft.ink} fallback={thumb(active)} label={active.toUpperCase()} />
          </div>
          <span className={styles.dieCaption}>{active.toUpperCase()}</span>
          <span className={styles.srOnly} role="status">В центре {active.toUpperCase()}</span>
        </div>}
      </div>
      <div className={styles.options}>
        <h1 ref={headingRef} tabIndex={-1}>{titles[screen - 1]}</h1>
        {screen === 1 && <fieldset className={styles.colors}>
          <legend className={styles.srOnly}>Цвет всего набора</legend>
          {setPalette.map(item => <label key={item.id} className={styles.colorOption}>
            <input type="radio" name="set-color" value={item.id} checked={draft.color === item.id}
              onChange={() => setDraft(current => setSetColor(current, item.id))} />
            <span className={styles.swatch} style={{ '--swatch': item.swatch } as CSSProperties}><Check aria-hidden="true" /></span><span>{item.name}</span>
          </label>)}
        </fieldset>}
        {screen === 2 && <fieldset className={styles.shapeOptions}>
          <legend className={styles.srOnly}>Форма D4</legend>
          {([0, 1] as const).map(variant => <label key={variant} className={styles.shapeOption} onClick={() => select('d4')}>
            <input type="radio" name="d4-form" value={variant} checked={draft.d4Variant === variant}
              onChange={() => { setDraft(current => ({ ...current, d4Variant: variant })); select('d4'); }} />
            <img src={`${base}/${getSetModel('d4', { ...draft, d4Variant: variant })}-${draft.color}${draft.ink === 'silver' ? '-silver' : ''}.webp`} alt="" />
            <span>D4<span className={styles.optionDetail}>Вариант {variant + 1}</span></span><Check aria-hidden="true" />
          </label>)}
        </fieldset>}
        {screen === 3 && <div className={styles.typographyOptions}>
          <div className={styles.fontPicker}>
            <button type="button" onClick={() => stepFont(-1)} aria-label="Предыдущий шрифт"><ChevronLeft aria-hidden="true" /></button>
            <select value={draft.font} onChange={event => setDraft(current => ({ ...current, font: event.target.value as SetFont }))} aria-label="Шрифт набора">
              {setFonts.map(font => <option key={font.id} value={font.id}>{font.name}</option>)}
            </select>
            <button type="button" onClick={() => stepFont(1)} aria-label="Следующий шрифт"><ChevronRight aria-hidden="true" /></button>
          </div>
          <fieldset className={styles.numeralColors}>
            <legend className={styles.srOnly}>Цвет цифр всего набора</legend>
            {([{ id: 'gold', name: 'Золото' }, { id: 'silver', name: 'Серебро' }] as const).map(item => <label key={item.id} className={styles.inkOption}>
              <input type="radio" name="numeral-ink" value={item.id} checked={draft.ink === item.id} onChange={() => setDraft(current => ({ ...current, ink: item.id }))} />
              <span className={styles.inkSwatch} data-ink={item.id} /><span>{item.name}</span>
            </label>)}
          </fieldset>
        </div>}
        {screen === 4 && <div className={styles.fillerPaging}>
          <button type="button" onClick={() => setFillerOffset(current => (current + setFillers.length - 1) % setFillers.length)} aria-label="Предыдущие наполнители"><ChevronLeft aria-hidden="true" /></button>
          <p role="status">{chosenFiller.name}</p>
          <button type="button" onClick={() => setFillerOffset(current => (current + 1) % setFillers.length)} aria-label="Следующие наполнители"><ChevronRight aria-hidden="true" /></button>
        </div>}
      </div>
      <nav className={styles.steps} aria-label={`Шаг ${screen} из 4`}>
        {screen > 1 ? <button type="button" onClick={() => navigate(screen - 1)}><ChevronLeft aria-hidden="true" /> Назад</button> : <span />}
        <button type="button" className={styles.next} onClick={() => navigate(screen === 4 ? 1 : screen + 1)}>{screen === 4 ? 'К набору' : 'Далее'} <ChevronRight aria-hidden="true" /></button>
      </nav>
    </div>
  </section>;
}
