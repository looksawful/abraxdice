'use client';

import Link from 'next/link';
import { useState } from 'react';
import { bentoCopy as copy } from '@/content/home';
import { deliveryCopy, pickupMap } from '@/content/delivery';
import { diceTypes, type DiceType } from '@/lib/catalog';
import { mediaUrl } from '@/lib/catalogMedia';
import { availableBodyColors, availableFillers, numeralFonts, fillerPreviewImage, createSetDraft, diceCatalog, getSetModel, setThumbnail } from '@/lib/setPrototype';
import PrototypeDie from './PrototypeDie';

const fields = createSetDraft();
const bentoFillers = availableFillers.filter(({ id }) => id === 'glow' || id === 'foil');
const bentoColors = ['red', 'green', 'blue', 'purple', 'black', 'amber', 'clear'].flatMap(id =>
  availableBodyColors.filter(color => color.id === id));
const label = (die: DiceType) => die.toUpperCase();
const shapeLabel = (die: DiceType) => label(die) + ' · ' + diceCatalog[die].defaultShape.name;

function DiceImage({ die, className }: { die: DiceType; className?: string }) {
  return <img className={className} src={mediaUrl(setThumbnail(die, fields))} alt="" width={100} height={100} loading="lazy" decoding="async" />;
}

export default function Benefits() {
  const [die, setDie] = useState<DiceType>('d20');
  const [style, setStyle] = useState(fields.style);
  const draft = { ...fields, style };
  const body = bentoColors.find(({ id }) => id === style.bodyColor)!;
  return <section className="wrapper section benefits" aria-labelledby="benefits-title">
    <div className="home-bento">
      <div className="home-bento-grid">
        <article className="bento-tile bento-build">
          <p className="bento-brand">{copy.brand}</p>
          <h2 id="benefits-title">{copy.introTitle[0]} <br />{copy.introTitle[1]}</h2>
          <DiceImage die="d6" className="bento-build-die" />
        </article>
        <article className="bento-tile bento-fillers">
          <DiceImage die="d12" className="bento-tile-art" />
          <h3>{copy.fillersTitle}</h3><p>{copy.fillers}</p>
          <div className="bento-specimens bento-filler-samples" role="group" aria-label={copy.fillersTitle}>
            {bentoFillers.map(option => <button key={option.id} type="button" aria-controls="bento-die"
              aria-pressed={style.filler === option.id} onClick={() => setStyle(previous => ({ ...previous, filler: previous.filler === option.id ? 'none' : option.id }))}>
              <img src={mediaUrl(fillerPreviewImage(option.id))} alt="" width={54} height={54} loading="lazy" decoding="async" />{option.name}
            </button>)}
          </div>
        </article>
        <article className="bento-tile bento-colors">
          <img className="bento-tile-art" src={mediaUrl('/brand/bento/blue-set.png')} alt="" width={213} height={198} loading="lazy" decoding="async" />
          <h3>{copy.colorsTitle}</h3><p>{copy.colors}</p>
          <div className="bento-specimens bento-body-samples" role="group" aria-label={copy.colorsTitle}>
            {bentoColors.map(color => <button key={color.id} type="button" aria-label={color.name} aria-controls="bento-die"
              aria-pressed={style.bodyColor === color.id} onClick={() => setStyle(previous => ({ ...previous, bodyColor: color.id }))}>
              <span style={{ backgroundColor: color.swatch }} />
            </button>)}
          </div>
        </article>
        <article className="bento-tile bento-shapes">
          <h3 id="bento-shapes-label"><Link href="/constructor">{copy.shapesTitle}</Link></h3>
          <div className="bento-shape-choices" role="group" aria-labelledby="bento-shapes-label">
            {diceTypes.map(shape => <button key={shape} type="button" aria-label={shapeLabel(shape)}
              aria-pressed={die === shape} aria-controls="bento-die" onClick={() => setDie(shape)}>
              <DiceImage die={shape} />{shape === 'd%' ? 'D100' : label(shape)}
            </button>)}
          </div>
        </article>
        <Link href="/catalog" className="bento-tile bento-intro">
          <h3>{copy.readyTitle}</h3>
          <img src={mediaUrl('/brand/bento/blue-set.png')} width={213} height={198} alt="" loading="lazy" decoding="async" />
        </Link>
        <article className="bento-tile bento-fonts">
          <h3>{copy.fontsTitle}</h3>
          <div className="bento-specimens bento-font-samples" role="group" aria-label={copy.fontsTitle}>
            {numeralFonts.map(font => <button key={font.id} type="button" aria-controls="bento-die"
              aria-pressed={style.numeralFont === font.id} onClick={() => setStyle(previous => ({ ...previous, numeralFont: font.id }))}>
              <span aria-hidden="true" style={{ backgroundImage: 'url("' + mediaUrl('/numerals/' + font.id + '.webp') + '")' }} />{font.name}
            </button>)}
          </div>
        </article>
        <Link href="/delivery" className="bento-tile bento-delivery">
          <figure>
            <img src={mediaUrl(pickupMap.image)} width={304} height={222} alt="" loading="lazy" decoding="async" />
            <figcaption>{deliveryCopy.mapCaption}</figcaption>
          </figure>
          <h3>{copy.deliveryTitle}</h3>
        </Link>
      </div>
      <div id="bento-die" className="bento-die">
        <PrototypeDie model={getSetModel(die, draft)} bodyColor={style.bodyColor} color={body.preview} ink={style.numeralColor}
          clear={style.bodyColor === 'clear'} filler={style.filler}
          fallback={mediaUrl(setThumbnail(die, draft))} label={shapeLabel(die)} inline />
      </div>
    </div>
  </section>;
}
