'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, CircleHelp, CircleOff, Gem, Layers3, Mountain, Sparkles, Sprout, Waves } from 'lucide-react';
import { SET_ACCENT_KEY, SET_DRAFT_KEY, createSetDraft, cloneSet, getSetModel, initialSetSlots, readSetDraft, fillers, numeralFonts, numeralColors, bodyColors, getDiceShapes, getOrderableShapes, canConfigureSet, diceTypes, setForm, setThumbnail, readyMadeSets, priceForSet, formatSetPrice, type Filler, type NumeralFont } from '@/lib/setPrototype';
import type { DiceType } from '@/lib/catalog';
import { useCart } from './CartState';
import PrototypeDie from './PrototypeDie';
import SetPetal, { petalPositions } from './SetPetal';
import styles from './DiceSetConstructor.module.css';
const steps = ['Цвет', 'Форма', 'Цифры', 'Наполнитель'];
const titles = ['Цвет набора', 'Форма кубиков', 'Шрифт и цвет цифр', 'Наполнитель'];
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
const fillerIcons: Record<Filler, typeof Gem> = { none: CircleOff, glow: Sparkles, moss: Sprout, glass: Gem, foil: Layers3, glitter: Sparkles, 'black-streaks': Waves, 'white-streaks': Waves, stones: Mountain, 'glitter-red': Sparkles, 'glitter-green': Sparkles, 'glitter-rainbow': Sparkles, 'glitter-clear': Sparkles };
export default function DiceSetConstructor() {
  const params = useSearchParams(); const router = useRouter(); const cart = useCart();
  const rawStep = Number(params.get('step')); const screen = rawStep >= 1 && rawStep <= 4 && Number.isInteger(rawStep) ? rawStep : 1;
  const editId = params.get('edit'); const presetId = params.get('preset');
  const draftKey = editId ? `edit:${editId}` : presetId ? `preset:${presetId}` : 'create';
  const storageKey = `${SET_DRAFT_KEY}:${draftKey}`;
  const [draft, setDraft] = useState(createSetDraft);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const loaded = loadedKey === draftKey;
  const [fillerOffset, setFillerOffset] = useState(0); const [error, setError] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousScreen = useRef(screen);
  useEffect(() => {
    if (!cart.ready || loaded) return;
    const item = editId ? cart.items.find(item => item.id === editId) : undefined;
    const product = presetId ? readyMadeSets.find(item => item.id === presetId) : undefined;
    let saved = null;
    try { saved = readSetDraft(sessionStorage.getItem(storageKey)); } catch {}
    setDraft(cloneSet(saved ?? item?.config ?? product?.config ?? createSetDraft()));
    setError(editId && !item ? 'Набор больше не находится в корзине. Вернитесь в корзину.'
      : presetId && !product ? 'Набор не найден. Вернитесь в каталог.' : '');
    setLoadedKey(draftKey);
  }, [cart.ready, cart.items, draftKey, editId, loaded, presetId, storageKey]);
  useEffect(() => {
    if (!loaded || error) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {}
  }, [draft, loaded, storageKey, error]);
  useEffect(() => {
    if (!loaded || error) return;
    document.documentElement.dataset.setColor = draft.style.bodyColor;
    document.documentElement.dataset.setInk = draft.style.numeralColor;
    try { localStorage.setItem(SET_ACCENT_KEY, `${draft.style.bodyColor}:${draft.style.numeralColor}`); } catch {}
  }, [draft.style.bodyColor, draft.style.numeralColor, loaded, error]);
  useEffect(() => { if (previousScreen.current !== screen) headingRef.current?.focus({ preventScroll: true }); previousScreen.current = screen; }, [screen]);
  const navigate = (step: number) => { const query = new URLSearchParams(params.toString()); query.set('step', String(step)); router.push(`/constructor?${query}`, { scroll: false }); };
  const thumb = (shape: DiceType) => basePath + setThumbnail(shape, draft);
  const changeForm = (die: DiceType, direction: number) => {
    const variants = getOrderableShapes(die); if (!variants.length) return; const index = variants.findIndex(form => form.id === draft.forms[die]);
    setDraft(current => setForm(current, die, variants[(index + direction + variants.length) % variants.length].id));
  };
  const formArrows = (die: DiceType) => (getOrderableShapes(die).length > 1 || (getOrderableShapes(die).length === 1 && !getOrderableShapes(die).some(option => option.id === draft.forms[die]))) && screen === 2 && <span className={styles.formArrows}>
    <button type="button" aria-label={`Предыдущая форма ${die.toUpperCase()}`} onClick={() => changeForm(die, -1)}><ChevronLeft aria-hidden="true" /></button>
    <span aria-live="polite">{getDiceShapes(die).find(form => form.id === draft.forms[die])?.name}</span>
    <button type="button" aria-label={`Следующая форма ${die.toUpperCase()}`} onClick={() => changeForm(die, 1)}><ChevronRight aria-hidden="true" /></button>
  </span>;
  const finish = () => {
    if (!loaded || !cart.ready || error || !canConfigureSet(draft)) return;
    if (editId && !cart.edit(editId, draft)) { setError('Не удалось найти набор. Вернитесь в корзину.'); return; }
    if (!editId) cart.add(draft);
    try { sessionStorage.removeItem(storageKey); } catch {}
    router.push('/cart');
  };
  const glyphStyle = (digit: number): CSSProperties => ({ maskImage: `url(${basePath}/numerals/${draft.style.numeralFont}.webp)`, maskSize: '800% 400%', maskPosition: `${(digit % 8) / 7 * 100}% ${Math.floor(digit / 8) / 3 * 100}%` });
  return <section className={styles['dice-set-constructor']} data-dice-set-constructor data-step={screen} data-color={draft.style.bodyColor}>
    <div className={styles.stage}>
      <div className={styles.editorTop}><Link href={editId ? '/cart' : '/'}><ArrowLeft aria-hidden="true" />{editId ? 'В корзину' : 'В магазин'}</Link><span>Набор из 7 кубиков</span>
        <details className={styles.help}><summary aria-label="Как оформить индивидуальный заказ"><CircleHelp aria-hidden="true" /></summary><div><strong>Индивидуальный заказ</strong><p>Другой состав или особые пожелания можно обсудить отдельно.</p><Link href="/contacts">Связаться с нами</Link></div></details>
      </div>
      <nav className={styles.progress} aria-label="Этапы настройки набора">{steps.map((step, index) => <button key={step} type="button" aria-current={screen === index + 1 ? 'step' : undefined} onClick={() => navigate(index + 1)}><span className={styles.stepNumber}>{index + 1}</span><span>{step}</span></button>)}</nav>
      <div className={styles.workspace}>
        <div className={styles.scene}>
          <div className={styles.wheel} aria-label="Набор из семи кубиков, D20 в центре">
            {screen === 3 ? <div className={styles.numeralWheel} aria-hidden="true" data-ink={draft.style.numeralColor}>{Array.from({ length: 10 }, (_, digit) => {
              const angle = (-126 + digit * 36) * Math.PI / 180;
              return <div key={digit} className={styles.numeralTile} style={{ left: `${50 + Math.cos(angle) * 39}%`, top: `${50 + Math.sin(angle) * 39}%`, width: '16%', transform: 'translate(-50%, -50%)' }}><span style={glyphStyle(digit)} /></div>;
            })}</div> : screen === 4 ? petalPositions.map((position, index) => {
              const filler = fillers[(fillerOffset + index) % fillers.length]; const Icon = fillerIcons[filler.id];
              return <SetPetal key={position} position={position} className={styles.fillerButton} aria-pressed={draft.style.filler === filler.id} onClick={() => setDraft(current => ({ ...current, style: { ...current.style, filler: filler.id } }))}><Icon aria-hidden="true" /><span>{filler.name}</span></SetPetal>;
            }) : initialSetSlots.map((shape, index) => <SetPetal staticDisplay key={shape} position={petalPositions[index]} className={styles.dieButton} data-shape={shape}>
              <img src={thumb(shape)} alt={shape.toUpperCase()} draggable="false" /><span>{shape.toUpperCase()}</span>{formArrows(shape)}
            </SetPetal>)}
            <div className={styles.center}><PrototypeDie model={getSetModel('d20', draft)} color={bodyColors.find(item => item.id === draft.style.bodyColor)!.preview} clear={draft.style.bodyColor === 'clear'} ink={draft.style.numeralColor} filler={draft.style.filler} fallback={thumb('d20')} label="D20" /></div>
            <span className={styles.dieCaption}>D20</span>
          </div>
        </div>
        <div className={styles.mobileDice} role="group" aria-label="Состав набора" tabIndex={0}>{diceTypes.map(shape => <div className={styles.miniDie} key={shape} data-shape={shape}><img src={thumb(shape)} alt={shape.toUpperCase()} /><span>{shape.toUpperCase()}</span>{formArrows(shape)}</div>)}</div>
        <div className={styles.options}>
          <h1 ref={headingRef} tabIndex={-1}>{titles[screen - 1]}</h1>
          {screen === 1 && <fieldset className={styles.colors}><legend className={styles.srOnly}>Цвет всего набора</legend>{bodyColors.map(item => <label key={item.id} className={styles.colorOption}><input type="radio" name="set-color" checked={draft.style.bodyColor === item.id} onChange={() => setDraft(current => ({ ...current, style: { ...current.style, bodyColor: item.id } }))} /><span className={styles.swatch} data-clear={item.id === 'clear'} style={{ '--swatch': item.swatch } as CSSProperties}><Check aria-hidden="true" /></span><span>{item.name}</span></label>)}</fieldset>}
          {screen === 2 && <p className={styles.formHint}>Выберите форму стрелками у D4</p>}
          {screen === 3 && <div className={styles.typographyOptions}><div className={styles.fontPicker}>
            <button type="button" aria-label="Предыдущий шрифт" onClick={() => setDraft(current => ({ ...current, style: { ...current.style, numeralFont: numeralFonts[(numeralFonts.findIndex(font => font.id === current.style.numeralFont) + numeralFonts.length - 1) % numeralFonts.length].id } }))}><ChevronLeft /></button>
            <select value={draft.style.numeralFont} onChange={event => setDraft(current => ({ ...current, style: { ...current.style, numeralFont: event.target.value as NumeralFont } }))} aria-label="Шрифт набора">{numeralFonts.map(font => <option key={font.id} value={font.id}>{font.name}</option>)}</select>
            <button type="button" aria-label="Следующий шрифт" onClick={() => setDraft(current => ({ ...current, style: { ...current.style, numeralFont: numeralFonts[(numeralFonts.findIndex(font => font.id === current.style.numeralFont) + 1) % numeralFonts.length].id } }))}><ChevronRight /></button></div>
            <fieldset className={styles.numeralColors}><legend className={styles.srOnly}>Цвет цифр всего набора</legend>{numeralColors.map(item => <label key={item.id} className={styles.inkOption}><input type="radio" name="numeral-ink" checked={draft.style.numeralColor === item.id} onChange={() => setDraft(current => ({ ...current, style: { ...current.style, numeralColor: item.id } }))} /><span className={styles.inkSwatch} data-ink={item.id} /><span>{item.name}</span></label>)}</fieldset></div>}
          {screen === 4 && <><div className={styles.fillerMobile}>{fillers.map(filler => <button key={filler.id} type="button" aria-pressed={draft.style.filler === filler.id} onClick={() => setDraft(current => ({ ...current, style: { ...current.style, filler: filler.id } }))}>{filler.name}</button>)}</div><div className={styles.fillerPaging}><button type="button" aria-label="Предыдущие наполнители" onClick={() => setFillerOffset(current => (current + fillers.length - 1) % fillers.length)}><ChevronLeft /></button><p>{fillers.find(item => item.id === draft.style.filler)?.name}<small>{draft.style.filler === 'none' ? 'Без доплаты' : `+ ${formatSetPrice(priceForSet(draft) - priceForSet({ ...draft, style: { ...draft.style, filler: 'none' } }))} за набор`}</small></p><button type="button" aria-label="Следующие наполнители" onClick={() => setFillerOffset(current => (current + 1) % fillers.length)}><ChevronRight /></button></div></>}
          {error && <p role="alert">{error}</p>}
          {loaded && !canConfigureSet(draft) && <p role="alert">Некоторые выбранные формы сейчас недоступны для заказа.</p>}
        </div>
      </div>
      <div className={styles.purchaseBar}><div className={styles.total}><span>Набор · 7 кубиков</span><strong aria-live="polite">{formatSetPrice(priceForSet(draft))}</strong></div><nav className={styles.steps} aria-label={`Шаг ${screen} из 4`}>{screen > 1 && <button type="button" onClick={() => navigate(screen - 1)} aria-label="Предыдущий этап"><ChevronLeft /> <span>Назад</span></button>}<button type="button" className={styles.next} disabled={!loaded || !cart.ready || Boolean(error) || (screen === 4 && !canConfigureSet(draft))} onClick={() => screen === 4 ? finish() : navigate(screen + 1)}>{screen === 4 ? editId ? 'Сохранить изменения' : 'В корзину' : 'Далее'}<ChevronRight aria-hidden="true" /></button></nav></div>
    </div>
  </section>;
}
