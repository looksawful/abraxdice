'use client';

import Link from 'next/link';
import { useState } from 'react';
import { bentoCopy as copy } from '@/content/home';
import { diceTypes, type DiceType } from '@/lib/catalog';
import { mediaUrl } from '@/lib/catalogMedia';
import {
  availableBodyColors, availableFillers, numeralColors, numeralFonts, fillerPreviewImage,
  createSetDraft, diceCatalog, getSetModel, setThumbnail,
} from '@/lib/setPrototype';
import PrototypeDie from './PrototypeDie';

const fields = createSetDraft();
const bentoColors = ['red', 'green', 'blue', 'purple', 'black', 'amber', 'clear'].flatMap(id =>
  availableBodyColors.filter(color => color.id === id));
const label = (die: DiceType) => die.toUpperCase();
const shapeLabel = (die: DiceType) => label(die) + ' · ' + diceCatalog[die].defaultShape.name;
const art = (filename: string) => mediaUrl('/brand/bento/' + filename);

export default function Benefits() {
  const [die, setDie] = useState<DiceType>('d20');
  const [style, setStyle] = useState(fields.style);
  const draft = { ...fields, style };
  const body = bentoColors.find(({ id }) => id === style.bodyColor) ?? bentoColors[0];
  return <section className="wrapper section benefits" aria-labelledby="benefits-title">
    <div className="home-bento">
      <div className="home-bento-grid">
        <article className="bento-tile bento-build">
          <h2 id="benefits-title">{copy.title[0]} <br />{copy.title[1]}</h2>
        </article>
        <article className="bento-tile bento-fillers">
          <div className="bento-specimens bento-filler-samples" role="group" aria-label={copy.fillersTitle}>
            {availableFillers.map(option => <button key={option.id} type="button" aria-controls="bento-die"
              aria-label={option.name} title={option.name} aria-pressed={style.filler === option.id}
              onClick={() => setStyle(previous => ({ ...previous, filler: option.id }))}>
              <img src={mediaUrl(fillerPreviewImage(option.id))} alt="" width={56} height={56} loading="lazy" decoding="async" />
            </button>)}
          </div>
          <h3>{copy.fillersTitle}</h3>
          <p>{copy.fillers}</p>
        </article>
        <article className="bento-tile bento-colors" data-set-color="blue">
          <div className="bento-specimens bento-body-samples" role="group" aria-label={copy.colorsTitle}>
            {bentoColors.map(color => <button key={color.id} type="button" aria-label={color.name} title={color.name}
              aria-controls="bento-die" aria-pressed={style.bodyColor === color.id}
              onClick={() => setStyle(previous => ({ ...previous, bodyColor: color.id }))}>
              <span style={{ backgroundColor: color.swatch }} />
            </button>)}
          </div>
          <h3>{copy.colorsTitle}</h3>
          <p>{copy.colors}</p>
        </article>
        <Link href="/catalog" className="bento-tile bento-intro">
          <p className="bento-brand">{copy.brand}</p>
          <h3>{copy.introTitle[0]} <br />{copy.introTitle[1]}</h3>
          <img src={art('blue-set.png')} width={213} height={198} alt="" loading="lazy" decoding="async" />
          <p>{copy.intro}</p>
        </Link>
        <article className="bento-tile bento-shapes">
          <p className="bento-shape-count" aria-hidden="true">{copy.shapesCount}</p>
          <h3 id="bento-shapes-label">{copy.shapesLabel}</h3>
          <div className="bento-shape-choices" role="group" aria-labelledby="bento-shapes-label">
            {diceTypes.map(shape => <button key={shape} type="button" aria-label={shapeLabel(shape)}
              title={shapeLabel(shape)} aria-pressed={die === shape} aria-controls="bento-die" onClick={() => setDie(shape)}>
              <img src={art('shape-' + (shape === 'd%' ? 'd100' : shape) + '.png')} width={34} height={34} alt="" loading="lazy" decoding="async" />
            </button>)}
          </div>
        </article>
        <Link href="/delivery" className="bento-tile bento-delivery">
          <h3>{copy.deliveryTitle}</h3>
          <p>{copy.delivery}</p>
        </Link>
        <article className="bento-tile bento-fonts">
          <h3>{copy.fontsTitle}</h3>
          <p>{copy.fonts}</p>
          <div className="bento-specimens bento-font-samples" role="group" aria-label={copy.fontsTitle}>
            {numeralFonts.map(font => <button key={font.id} type="button" aria-controls="bento-die"
              aria-label={font.name} title={font.name} aria-pressed={style.numeralFont === font.id}
              onClick={() => setStyle(previous => ({ ...previous, numeralFont: font.id }))}>
              <img src={art('numeral-' + font.id + '.png')} alt="" width={48} height={48} loading="lazy" decoding="async" />
            </button>)}
          </div>
          <p className="bento-ink-label">{copy.inkLabel}</p>
          <div className="bento-specimens bento-ink-samples" role="group" aria-label={copy.inkLabel}>
            {numeralColors.map(ink => <button key={ink.id} type="button" aria-controls="bento-die"
              aria-label={ink.name} title={ink.name} aria-pressed={style.numeralColor === ink.id}
              onClick={() => setStyle(previous => ({ ...previous, numeralColor: ink.id }))}>
              <span style={{ backgroundColor: ink.paint }} />
            </button>)}
          </div>
        </article>
      </div>
      <div id="bento-die" className="bento-die">
        <PrototypeDie model={getSetModel(die, draft)} bodyColor={style.bodyColor} color={body.preview} ink={style.numeralColor}
          clear={style.bodyColor === 'clear'} filler={style.filler}
          fallback={mediaUrl(setThumbnail(die, draft))} label={shapeLabel(die)} inline />
      </div>
    </div>
  </section>;
}
