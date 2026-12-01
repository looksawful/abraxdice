'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, CircleHelp, CircleOff, Gem, Layers3, Mountain, Sparkles, Sprout, Waves } from 'lucide-react';
import { SET_ACCENT_KEY, SET_DRAFT_KEY, PREVIOUS_SET_DRAFT_KEY, createSetDraft, cloneSet, getSetModel, initialSetSlots, readSetDraft, setFillers, setFonts, setInks, setPalette, setDieForms, setDice, setForm, setThumbnail, setProducts, priceForSet, formatSetPrice, type SetFiller, type SetFont } from '@/lib/setPrototype';
import type { DiceShape } from '@/lib/catalog';
import { useCart } from './CartState';
import PrototypeDie from './PrototypeDie';
import SetPetal, { petalPositions } from './SetPetal';
import styles from './DiceSetConstructor.module.css';
const steps = ['Цвет', 'Форма', 'Цифры', 'Наполнитель'];
const titles = ['Цвет набора', 'Форма кубиков', 'Шрифт и цвет цифр', 'Наполнитель'];
const EDIT_DRAFT_KEY = 'abraxdice:set-edit-draft:v1';
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
const fillerIcons: Record<SetFiller, typeof Gem> = { none: CircleOff, glow: Sparkles, moss: Sprout, glass: Gem, foil: Layers3, glitter: Sparkles, 'black-streaks': Waves, 'white-streaks': Waves, stones: Mountain };
export default function DiceSetConstructor() {
  const params = useSearchParams(); const router = useRouter(); const cart = useCart();
  const rawStep = Number(params.get('step')); const screen = rawStep >= 1 && rawStep <= 4 && Number.isInteger(rawStep) ? rawStep : 1;
  const editId = params.get('edit'); const presetId = params.get('preset');
  const draftKey = editId ? `edit:${editId}` : presetId ? `preset:${presetId}` : 'create';
  const [draft, setDraft] = useState(createSetDraft);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const loaded = loadedKey === draftKey;
  const [fillerOffset, setFillerOffset] = useState(0); const [error, setError] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousScreen = useRef(screen);
  useEffect(() => {
    if (!cart.ready || loaded) return;
    const item = editId ? cart.items.find(item => item.id === editId) : undefined;
    const product = presetId ? setProducts.find(item => item.id === presetId) : undefined;
    let saved = null;
    try { saved = readSetDraft(localStorage.getItem(SET_DRAFT_KEY)) ?? readSetDraft(localStorage.getItem(PREVIOUS_SET_DRAFT_KEY)); } catch {}
    if (editId && item) { saved = null; try { const editDraft = JSON.parse(localStorage.getItem(EDIT_DRAFT_KEY) || 'null'); if (editDraft?.id === editId) saved = readSetDraft(JSON.stringify(editDraft.config)); } catch {} }
    setDraft(cloneSet((editId && item ? saved : null) ?? item?.config ?? product?.config ?? saved ?? createSetDraft()));
    setError(editId && !item ? 'Набор больше не находится в корзине. Вернитесь в корзину.' : '');
    setLoadedKey(draftKey);
  }, [cart.ready, cart.items, draftKey, editId, loaded, presetId]);
  useEffect(() => {
    if (!loaded || error) return;
    try {
      if (editId) localStorage.setItem(EDIT_DRAFT_KEY, JSON.stringify({ id: editId, config: draft }));
      else localStorage.setItem(SET_DRAFT_KEY, JSON.stringify(draft));
    } catch {}
  }, [draft, loaded, editId, error]);
  useEffect(() => {
    if (!loaded || error) return;
    document.documentElement.dataset.setColor = draft.color;
    document.documentElement.dataset.setInk = draft.ink;
    try { localStorage.setItem(SET_ACCENT_KEY, `${draft.color}:${draft.ink}`); } catch {}
  }, [draft.color, draft.ink, loaded, error]);
  useEffect(() => { if (previousScreen.current !== screen) headingRef.current?.focus({ preventScroll: true }); previousScreen.current = screen; }, [screen]);
  const navigate = (step: number) => { const query = new URLSearchParams(params.toString()); query.set('step', String(step)); router.push(`/constructor?${query}`, { scroll: false }); };
  const thumb = (shape: DiceShape) => basePath + setThumbnail(shape, draft);
  const changeForm = (die: DiceShape, direction: number) => {
    const variants = setDieForms[die]; const index = variants.findIndex(form => form.id === draft.forms[die]);
    setDraft(current => setForm(current, die, variants[(index + direction + variants.length) % variants.length].id));
  };
  const formArrows = (die: DiceShape) => setDieForms[die].length > 1 && screen === 2 && <span className={styles.formArrows}>
    <button type="button" aria-label={`Предыдущая форма ${die.toUpperCase()}`} onClick={() => changeForm(die, -1)}><ChevronLeft aria-hidden="true" /></button>
    <span aria-live="polite">{setDieForms[die].find(form => form.id === draft.forms[die])?.name}</span>
    <button type="button" aria-label={`Следующая форма ${die.toUpperCase()}`} onClick={() => changeForm(die, 1)}><ChevronRight aria-hidden="true" /></button>
  </span>;
  const finish = () => {
    if (!loaded || !cart.ready || error) return;
    if (editId && !cart.edit(editId, draft)) { setError('Не удалось найти набор. Вернитесь в корзину.'); return; }
    if (!editId) cart.add(draft);
    else try { localStorage.removeItem(EDIT_DRAFT_KEY); } catch {}
    router.push('/cart');
  };
  const glyphStyle = (digit: number): CSSProperties => ({ maskImage: `url(${basePath}/numerals/${draft.font}.webp)`, maskSize: '800% 400%', maskPosition: `${(digit % 8) / 7 * 100}% ${Math.floor(digit / 8) / 3 * 100}%` });
  return <section className={styles['dice-set-constructor']} data-dice-set-constructor data-step={screen} data-color={draft.color}>
    <div className={styles.stage}>
      <div className={styles.editorTop}><Link href={editId ? '/cart' : '/'}><ArrowLeft aria-hidden="true" />{editId ? 'В корзину' : 'В магазин'}</Link><span>Набор из 7 кубиков</span>
        <details className={styles.help}><summary aria-label="Как оформить индивидуальный заказ"><CircleHelp aria-hidden="true" /></summary><div><strong>Индивидуальный заказ</strong><p>Другой состав или особые пожелания можно обсудить отдельно.</p><Link href="/contacts">Связаться с нами</Link></div></details>
      </div>
      <nav className={styles.progress} aria-label="Этапы настройки набора">{steps.map((step, index) => <button key={step} type="button" aria-current={screen === index + 1 ? 'step' : undefined} onClick={() => navigate(index + 1)}><span className={styles.stepNumber}>{index + 1}</span><span>{step}</span></button>)}</nav>
      <div className={styles.workspace}>
        <div className={styles.scene}>
          <div className={styles.wheel} aria-label="Набор из семи кубиков, D20 в центре">
            {screen === 3 ? <div className={styles.numeralWheel} aria-hidden="true" data-ink={draft.ink}>{Array.from({ length: 10 }, (_, digit) => {
              const angle = (-126 + digit * 36) * Math.PI / 180;
              return <div key={digit} className={styles.numeralTile} style={{ left: `${50 + Math.cos(angle) * 39}%`, top: `${50 + Math.sin(angle) * 39}%`, width: '16%', transform: 'translate(-50%, -50%)' }}><span style={glyphStyle(digit)} /></div>;
            })}</div> : screen === 4 ? petalPositions.map((position, index) => {
              const filler = setFillers[(fillerOffset + index) % setFillers.length]; const Icon = fillerIcons[filler.id];
              return <SetPetal key={position} position={position} className={styles.fillerButton} aria-pressed={draft.filler === filler.id} onClick={() => setDraft(current => ({ ...current, filler: filler.id }))}><Icon aria-hidden="true" /><span>{filler.name}</span></SetPetal>;
            }) : initialSetSlots.map((shape, index) => <SetPetal staticDisplay key={shape} position={petalPositions[index]} className={styles.dieButton} data-shape={shape}>
              <img src={thumb(shape)} alt={shape.toUpperCase()} draggable="false" /><span>{shape.toUpperCase()}</span>{formArrows(shape)}
            </SetPetal>)}
            <div className={styles.center}><PrototypeDie model={getSetModel('d20', draft)} color={setPalette.find(item => item.id === draft.color)!.preview} clear={draft.color === 'clear'} ink={draft.ink} filler={draft.filler} fallback={thumb('d20')} label="D20" /></div>
            <span className={styles.dieCaption}>D20</span>
          </div>
        </div>
        <div className={styles.mobileDice} role="group" aria-label="Состав набора" tabIndex={0}>{setDice.map(shape => <div className={styles.miniDie} key={shape} data-shape={shape}><img src={thumb(shape)} alt={shape.toUpperCase()} /><span>{shape.toUpperCase()}</span>{formArrows(shape)}</div>)}</div>
        <div className={styles.options}>
          <h1 ref={headingRef} tabIndex={-1}>{titles[screen - 1]}</h1>
          {screen === 1 && <fieldset className={styles.colors}><legend className={styles.srOnly}>Цвет всего набора</legend>{setPalette.map(item => <label key={item.id} className={styles.colorOption}><input type="radio" name="set-color" checked={draft.color === item.id} onChange={() => setDraft(current => ({ ...current, color: item.id }))} /><span className={styles.swatch} data-clear={item.id === 'clear'} style={{ '--swatch': item.swatch } as CSSProperties}><Check aria-hidden="true" /></span><span>{item.name}</span></label>)}</fieldset>}
          {screen === 2 && <p className={styles.formHint}>Выберите форму стрелками у D4</p>}
          {screen === 3 && <div className={styles.typographyOptions}><div className={styles.fontPicker}>
            <button type="button" aria-label="Предыдущий шрифт" onClick={() => setDraft(current => ({ ...current, font: setFonts[(setFonts.findIndex(font => font.id === current.font) + setFonts.length - 1) % setFonts.length].id }))}><ChevronLeft /></button>
            <select value={draft.font} onChange={event => setDraft(current => ({ ...current, font: event.target.value as SetFont }))} aria-label="Шрифт набора">{setFonts.map(font => <option key={font.id} value={font.id}>{font.name}</option>)}</select>
            <button type="button" aria-label="Следующий шрифт" onClick={() => setDraft(current => ({ ...current, font: setFonts[(setFonts.findIndex(font => font.id === current.font) + 1) % setFonts.length].id }))}><ChevronRight /></button></div>
            <fieldset className={styles.numeralColors}><legend className={styles.srOnly}>Цвет цифр всего набора</legend>{setInks.map(item => <label key={item.id} className={styles.inkOption}><input type="radio" name="numeral-ink" checked={draft.ink === item.id} onChange={() => setDraft(current => ({ ...current, ink: item.id }))} /><span className={styles.inkSwatch} data-ink={item.id} /><span>{item.name}</span></label>)}</fieldset></div>}
          {screen === 4 && <><div className={styles.fillerMobile}>{setFillers.map(filler => <button key={filler.id} type="button" aria-pressed={draft.filler === filler.id} onClick={() => setDraft(current => ({ ...current, filler: filler.id }))}>{filler.name}</button>)}</div><div className={styles.fillerPaging}><button type="button" aria-label="Предыдущие наполнители" onClick={() => setFillerOffset(current => (current + setFillers.length - 1) % setFillers.length)}><ChevronLeft /></button><p>{setFillers.find(item => item.id === draft.filler)?.name}<small>{draft.filler === 'none' ? 'Без доплаты' : `+ ${formatSetPrice(priceForSet(draft) - priceForSet({ ...draft, filler: 'none' }))} за набор`}</small></p><button type="button" aria-label="Следующие наполнители" onClick={() => setFillerOffset(current => (current + 1) % setFillers.length)}><ChevronRight /></button></div></>}
          {error && <p role="alert">{error}</p>}
        </div>
      </div>
      <div className={styles.purchaseBar}><div className={styles.total}><span>Набор · 7 кубиков</span><strong aria-live="polite">{formatSetPrice(priceForSet(draft))}</strong></div><nav className={styles.steps} aria-label={`Шаг ${screen} из 4`}>{screen > 1 && <button type="button" onClick={() => navigate(screen - 1)} aria-label="Предыдущий этап"><ChevronLeft /> <span>Назад</span></button>}<button type="button" className={styles.next} disabled={!loaded || !cart.ready || Boolean(error)} onClick={() => screen === 4 ? finish() : navigate(screen + 1)}>{screen === 4 ? editId ? 'Сохранить изменения' : 'В корзину' : 'Далее'}<ChevronRight aria-hidden="true" /></button></nav></div>
    </div>
  </section>;
}
