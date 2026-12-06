import { diceTypes, numeralFonts, availableBodyColors } from '@/lib/setPrototype';

export const hero = {
  "region": "Варианты кубиков",
  "roleDescription": "слайдер",
  "previous": "Предыдущий кубик",
  "next": "Следующий кубик",
  "loading": "Загрузка",
  "title": "Магазин авторских кубов ",
  "subtitle": "Хотите вдохнуть жизнь в ваше приключение? ",
  "configure": "Собрать свой набор",
  "readyMade": "Готовые наборы"
};

export const benefitsTitle = 'О кубиках';
export const benefits = [
  { title: 'Выбирайте любую форму', text: `Мы выпускаем кубики в форм-факторах ${diceTypes.map(shape => shape.toUpperCase()).join(', ')}.` },
  { title: `Выбирайте из ${availableBodyColors.length} цветов`, text: `Доступные цвета: ${availableBodyColors.map(color => color.name.toLowerCase()).join(', ')}.` },
  { title: 'Выбирайте шрифт', text: `Мы предлагаем на выбор шрифты: ${numeralFonts.map(font => font.name).join(', ')}.` },
  { title: 'Качественные материалы', text: 'Тщательно подбираем материалы и уделяем внимание каждой детали: от чёткости граней до аккуратной финишной обработки.' },
  { title: 'Доставка по Москве и регионам', text: 'Получение готового набора или набора на заказ — от трёх дней.' },
];

export const faqTitle = 'Частые вопросы';
const placeholderAnswer = "Подробная информация по этому вопросу появится после согласования содержания. Этот временный абзац помогает проверить читаемость текста и поведение раскрывающегося блока на разных экранах. Окончательные условия и формулировки добавим перед выпуском сайта.";
export const faq = [
  { question: 'Можно ли заказать один кубик?', answer: placeholderAnswer },
  { question: 'Можно ли изменить состав набора?', answer: placeholderAnswer },
  { question: 'Как обсудить индивидуальный заказ?', answer: placeholderAnswer },
  { question: 'Как выбрать кубик?', answer: placeholderAnswer },
  { question: 'Какие формы доступны?', answer: placeholderAnswer },
  { question: 'Можно изменить цвет?', answer: placeholderAnswer },
  { question: 'Что с материалами?', answer: placeholderAnswer },
  { question: 'Можно заказать свой вариант?', answer: placeholderAnswer },
  { question: 'Как узнать стоимость?', answer: placeholderAnswer },
  { question: 'Когда будет готов заказ?', answer: placeholderAnswer },
  { question: 'Как получить кубики?', answer: placeholderAnswer },
  { question: 'Как связаться с вами?', answer: placeholderAnswer },
];

export const about = {
  "title": "О нас",
  "imageAlt": "Вакуумная камера с манометром для удаления пузырьков из смолы",
  "credit": "Иллюстрация оборудования: ",
  "author": "Emccorm / Wikimedia Commons",
  "license": "CC BY 3.0",
  "crop": " (кадрировано).",
  "mascotAlt": "Маскот abraxdice",
  "text": "В этом разделе будет история проекта: как появилась идея и что определяет характер коллекции. Пока мы используем временный текст, чтобы проверить ритм длинного абзаца и сочетание с фотографиями. После утверждения содержания он будет заменён полноценным описанием."
};
