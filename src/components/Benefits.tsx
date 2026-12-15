'use client';

import Link from 'next/link';
import { useState } from 'react';
import { bentoCopy as copy } from '@/content/home';
import { diceTypes, type DiceType } from '@/lib/catalog';
import { mediaUrl } from '@/lib/catalogMedia';
import { availableBodyColors, availableFillers, numeralColors, numeralFonts, fillerPreviewImage, createSetDraft, diceCatalog, getSetModel, setThumbnail } from '@/lib/setPrototype';
import PrototypeDie from './PrototypeDie';

const bentoFillers = availableFillers.filter(option => option.id !== 'moss');
const bentoColors = ['red', 'green', 'blue', 'purple', 'black', 'amber', 'clear'].flatMap(id =>
  availableBodyColors.filter(color => color.id === id));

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
  return <section className="wrapper section benefits" aria-labelledby="benefits-title">
    <div className="home-bento">
      <div className="home-bento-grid">
        <Link href="/constructor" className="bento-tile bento-build" data-set-color="red">
          <h2 id="benefits-title">{copy.title[0]} <br />{copy.title[1]}</h2>
        </Link>
        <article className="bento-tile bento-fillers">
          <div className="bento-specimens bento-filler-samples" role="img" aria-label={bentoFillers.map(option => option.name).join(", ")}>
            {bentoFillers.map(option => <img key={option.id} src={mediaUrl(fillerPreviewImage(option.id))} alt="" width={54} height={54} loading="lazy" decoding="async" />)}
          </div>
          <h3>{copy.fillersTitle}</h3><p>{copy.fillers}</p>
        </article>
        <article className="bento-tile bento-colors" data-set-color="blue">
          <div className="bento-specimens bento-body-samples" role="img" aria-label={bentoColors.map(color => color.name).join(", ")}>
            {bentoColors.map(color => <span key={color.id} style={{ backgroundColor: color.swatch }} />)}
          </div>
          <h3>{copy.colorsTitle}</h3><p>{copy.colors}</p>
        </article>
        <article className="bento-tile bento-intro">
          <div><p className="bento-brand">{copy.brand}</p><h3>{copy.introTitle[0]} <br />{copy.introTitle[1]}</h3></div>
          <img src={mediaUrl('/brand/bento/blue-set.png')} width={213} height={198} alt="" loading="lazy" decoding="async" />
          <p>{copy.intro}</p>
        </article>
        <article className="bento-tile bento-shapes">
          <strong>{copy.shapesCount}</strong><p id="bento-shapes-label">{copy.shapesLabel}</p>
          <div className="bento-shape-choices" role="group" aria-labelledby="bento-shapes-label">
            {diceTypes.map(shape => <button key={shape} type="button" aria-label={shapeLabel(shape)}
              aria-pressed={die === shape} aria-controls="bento-die" onClick={() => setDie(shape)}>
              <img src={mediaUrl(`/shape-thumbnails/soft-monochrome/${shapeIcons[shape]}.png`)} width={24} height={24} alt="" loading="lazy" decoding="async" />
            </button>)}
          </div>
        </article>
        <Link href="/delivery" className="bento-tile bento-delivery">
          <h3>{copy.deliveryTitle}</h3><p>{copy.delivery}</p>
        </Link>
        <article className="bento-tile bento-fonts">
          <h3>{copy.fontsTitle}</h3><p>{copy.fonts}</p>
          <div className="bento-specimens bento-font-samples" role="img" aria-label={numeralFonts.map(font => font.name).join(", ")}>
            {numeralFonts.map(font => <span key={font.id} style={{ backgroundImage: `url("${mediaUrl('/numerals/' + font.id + '.webp')}")` }} />)}
          </div>
          <p>{copy.inkLabel}</p>
          <div className="bento-specimens bento-ink-samples" role="img" aria-label={numeralColors.map(color => color.name).join(", ")}>
            {numeralColors.map(color => <span key={color.id} style={{ backgroundColor: color.paint }} />)}
          </div>
        </article>
      </div>
      <div id="bento-die" className="bento-die">
        <PrototypeDie model={getSetModel(die, fields)} color={body.preview} ink={fields.style.numeralColor}
          fallback={mediaUrl(setThumbnail(die, fields))} label={shapeLabel(die)} inline />
      </div>
    </div>
  </section>;
}
