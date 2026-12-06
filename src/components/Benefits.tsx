import { benefits, benefitsTitle } from '@/content/home';

// Карточки сохраняют текущую сетку; изображения добавим отдельным проходом.

export default function Benefits() {
  return <section className="wrapper section benefits" aria-labelledby="benefits-title">
    <h2 id="benefits-title" className="section-title">{benefitsTitle}</h2>
    <div className="benefits-viewport scroller" role="region" aria-label={benefitsTitle} tabIndex={0}>
      <div className="benefits-grid">
        {benefits.map(({ title, text }, index) =>
          <article className="benefits-card box" key={index}>
            <h3>{title}</h3><p>{text}</p>
          </article>
        )}
      </div>
    </div>
  </section>;
}
