'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { bentoCopy as copy } from '@/content/home';
import { diceTypes, type DiceType } from '@/lib/catalog';
import { mediaUrl } from '@/lib/catalogMedia';
import { availableBodyColors, createSetDraft, diceCatalog, getSetModel, setThumbnail } from '@/lib/setPrototype';
import PrototypeDie from './PrototypeDie';

const fields = createSetDraft();
const body = availableBodyColors.find(({ id }) => id === fields.style.bodyColor)!;

const shapeIcons = {
  d4: 'd4-crystal',
  d6: 'd6',
  d8: 'd8',
  d10: 'd10',
  d12: 'd12',
  d20: 'd20',
  'd%': 'd00',
} satisfies Record<DiceType, string>;

function shapeLabel(die: DiceType) {
  return `${die.toUpperCase()} · ${diceCatalog[die].defaultShape.name}`;
}

export default function Benefits() {
  const [die, setDie] = useState<DiceType>('d20');
  const reel = useRef<HTMLDivElement>(null);
  const viewer = useRef<HTMLDivElement>(null);

  const selectDie = (shape: DiceType) => {
    setDie(shape);
    const scroller = reel.current, preview = viewer.current;
    if (!scroller || !preview || scroller.scrollWidth <= scroller.clientWidth) return;
    const viewport = scroller.getBoundingClientRect();
    const dieBounds = preview.getBoundingClientRect();
    if (dieBounds.left >= viewport.left && dieBounds.right <= viewport.right) return;
    scroller.scrollBy({ left: dieBounds.left + dieBounds.width / 2 - (viewport.left + viewport.width / 2) });
  };

  return <section className="wrapper section benefits" aria-labelledby="benefits-title">
    <div className="home-bento-scroll" ref={reel}>
      <div className="home-bento">
        <div className="home-bento-grid">
          <Link href="/constructor" className="bento-tile bento-build" data-set-color="red">
            <h2 id="benefits-title">{copy.title[0]} <br />{copy.title[1]}</h2>
          </Link>
          <article className="bento-tile bento-intro">
            <div><p className="bento-brand">{copy.brand}</p><h3>{copy.introTitle[0]} <br />{copy.introTitle[1]}</h3></div>
            <img src={mediaUrl('/brand/bento/blue-set.png')} width={213} height={198} alt="" loading="lazy" decoding="async" />
            <p>{copy.intro}</p>
          </article>
          <article className="bento-tile bento-shapes">
            <strong>{copy.shapesCount}</strong><p id="bento-shapes-label">{copy.shapesLabel}</p>
            <div className="bento-shape-choices" role="group" aria-labelledby="bento-shapes-label">
              {diceTypes.map(shape => <button key={shape} type="button" aria-label={shapeLabel(shape)}
                aria-pressed={die === shape} aria-controls="bento-die" onClick={() => selectDie(shape)}>
                <img src={mediaUrl(`/shape-thumbnails/soft-monochrome/${shapeIcons[shape]}.png`)} width={24} height={24} alt="" loading="lazy" decoding="async" />
              </button>)}
            </div>
          </article>
          <Link href="/delivery" className="bento-tile bento-delivery">
            <h3>{copy.deliveryTitle}</h3><p>{copy.delivery}</p>
          </Link>
          <article className="bento-tile bento-fillers"><h3>{copy.fillersTitle}</h3><p>{copy.fillers}</p></article>
          <article className="bento-tile bento-colors" data-set-color="blue"><h3>{copy.colorsTitle}</h3><p>{copy.colors}</p></article>
          <article className="bento-tile bento-fonts"><h3>{copy.fontsTitle}</h3><p>{copy.fonts}</p></article>
        </div>
        <div id="bento-die" className="bento-die" ref={viewer}>
          <PrototypeDie model={getSetModel(die, fields)} color={body.preview} ink={fields.style.numeralColor}
            fallback={mediaUrl(setThumbnail(die, fields))} label={shapeLabel(die)} inline />
        </div>
      </div>
    </div>
  </section>;
}
