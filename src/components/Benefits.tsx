import { setDice as diceShapes, setFonts, setPalette as shellColors } from '@/lib/setPrototype';

// Карточки сохраняют текущую сетку; изображения добавим отдельным проходом.
const cards = [
  { title: 'Выбирайте любую форму', text: `Мы выпускаем кубики в форм-факторах ${diceShapes.map(shape => shape.toUpperCase()).join(', ')}.` },
  { title: `Выбирайте из ${shellColors.length} цветов`, text: `Доступные цвета: ${shellColors.map(color => color.name.toLowerCase()).join(', ')}.` },
  { title: 'Выбирайте шрифт', text: `Мы предлагаем на выбор шрифты: ${setFonts.map(font => font.name).join(', ')}.` },
  { title: 'Качественные материалы', text: 'Тщательно подбираем материалы и уделяем внимание каждой детали: от чёткости граней до аккуратной финишной обработки.' },
  { title: 'Доставка по Москве и регионам', text: 'Получение готового набора или набора на заказ — от трёх дней.' },
];

export default function Benefits() {
  return <section className="wrapper section benefits" aria-labelledby="benefits-title">
    <h2 id="benefits-title" className="section-title">О кубиках</h2>
    <div className="benefits-viewport scroller" role="region" aria-label="О кубиках" tabIndex={0}>
      <div className="benefits-grid">
        {cards.map(({ title, text }, index) =>
          <article className="benefits-card box" key={index}>
            <h3>{title}</h3><p>{text}</p>
          </article>
        )}
      </div>
    </div>
  </section>;
}
