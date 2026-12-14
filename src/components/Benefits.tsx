import Link from 'next/link';
import { bentoCopy as copy } from '@/content/home';
import { mediaUrl } from '@/lib/catalogMedia';

export default function Benefits() {
  return <section className="wrapper section benefits" aria-labelledby="benefits-title">
    <div className="home-bento">
      <Link href="/constructor" className="bento-tile bento-build" data-set-color="red">
        <h2 id="benefits-title">{copy.title[0]} <br />{copy.title[1]}</h2>
      </Link>
      <article className="bento-tile bento-intro">
        <div><p className="bento-brand">{copy.brand}</p><h3>{copy.introTitle[0]} <br />{copy.introTitle[1]}</h3></div>
        <img src={mediaUrl('/brand/bento/blue-set.png')} width={213} height={198} alt="" loading="lazy" decoding="async" />
        <p>{copy.intro}</p>
      </article>
      <article className="bento-tile bento-shapes">
        <strong>{copy.shapesCount}</strong><p>{copy.shapesLabel}</p>
        <img src={mediaUrl('/brand/bento/red-shapes.png')} width={150} height={43} alt="" loading="lazy" decoding="async" />
      </article>
      <Link href="/delivery" className="bento-tile bento-delivery">
        <h3>{copy.deliveryTitle}</h3><p>{copy.delivery}</p>
      </Link>
      <article className="bento-tile bento-fillers"><h3>{copy.fillersTitle}</h3><p>{copy.fillers}</p></article>
      <article className="bento-tile bento-colors" data-set-color="blue"><h3>{copy.colorsTitle}</h3><p>{copy.colors}</p></article>
      <article className="bento-tile bento-fonts"><h3>{copy.fontsTitle}</h3><p>{copy.fonts}</p></article>
      <div className="bento-die" aria-hidden="true">
        <img src={mediaUrl('/brand/bento/d20-center.png')} width={358} height={358} alt="" loading="lazy" decoding="async" />
      </div>
    </div>
  </section>;
}
