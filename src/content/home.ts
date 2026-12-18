import { diceTypes, numeralFonts } from '@/lib/setPrototype';
import { launchDiePhotos } from './launchDiePhotos';
import { launchPackagingPhoto, launchSets } from './launchSets';
import { deliveryCopy } from './delivery';

export const hero = {
  "region": "3D-превью набора кубиков",
  "title": "КУБЫ ДЛЯ НРИ*",
  "footnote": "* Для Dungeons & Dragons, Pathfinder, Call of Cthulhu и других настольных ролевых игр.",
  "colorControls": "Цвет набора",
  "slideControls": "Выбрать слайд",
  "brand": "ABRAX",
  "configure": "Собрать набор"
};

export const bentoCopy = {
  brand: 'ABRAXDICE',
  title: ['Собери свой', 'набор кубиков'],
  introTitle: ['Кубы для', 'твоей игры'],
  intro: 'Игральные кубики для настольных ролевых игр',
  shapesCount: String(diceTypes.length).padStart(2, '0'),
  shapesLabel: 'форм в наборе',
  deliveryTitle: 'Доставка',
  delivery: deliveryCopy.shortMethods.replace(/\.$/, ''),
  fillersTitle: 'Наполнители',
  fillers: 'Поталь или чистая смола',
  colorsTitle: 'Цвета',
  colors: 'Выбери цвет корпуса',
  inkLabel: 'Цвет цифр',
  fontsTitle: 'Шрифты',
  fonts: 'Цифры на гранях: ' + numeralFonts.length + ' шрифта на выбор',
} as const;

export const faqTitle = 'Частые вопросы';
export const faq = [
  { question: 'Можно ли заказать один кубик?', answer: 'На сайте можно собрать набор из семи кубиков. Заказ отдельного кубика обсуждается индивидуально.', orderLink: true },
  { question: 'Можно ли изменить состав набора?', answer: 'Стандартный набор состоит из семи кубиков: D4, D6, D8, D10, D12, D20 и D%. Нестандартную комплектацию можно обсудить индивидуально.', orderLink: true },
  { question: 'Как обсудить индивидуальный заказ?', answer: 'Опишите желаемую комплектацию и оформление.', orderLink: true },
  { question: 'Как выбрать набор?', answer: 'Выберите готовый набор в каталоге или соберите свой в конструкторе: настройте цвет корпуса, форму, шрифт, цвет цифр и наполнитель.' },
  { question: 'Какие формы доступны?', answer: 'В стандартном наборе семь типов кубиков. Для D4 в конструкторе доступны две формы: кристалл и стела. Для нестандартной формы напишите нам в Telegram:', orderLink: true },
  { question: 'Можно изменить цвет?', answer: 'Да. Цвет корпуса и цвет цифр выбираются отдельно. Для цифр доступны белый, чёрный, золотой и серебряный цвета.' },
  { question: 'Что с материалами?', answer: 'Кубики отливаем из эпоксидной смолы, затем шлифуем и полируем вручную. Доступные варианты декоративных включений показаны в конструкторе.' },
  { question: 'Можно заказать свой вариант?', answer: 'Да. Соберите собственный набор в конструкторе. Если нужного сочетания нет среди доступных вариантов, обсудите индивидуальный заказ с нами:', orderLink: true },
  { question: 'Как узнать стоимость?', answer: deliveryCopy.faqCost, orderLink: true },
  { question: 'Когда будет готов заказ?', answer: 'Готовый набор не нужно изготавливать. Срок индивидуального заказа уточняем отдельно.', orderLink: true },
  { question: 'Как получить кубики?', answer: deliveryCopy.pickupText },
  { question: 'Как заказать набор?', answer: 'Пришлите ссылку на набор или опишите, какой хотите.', orderLink: true },
  { question: 'В чём приедет набор?', answer: 'В фирменном мешочке. Мешочки бывают белыми, чёрными и коричневыми.' },
];

const aboutDie = launchDiePhotos.find(({ setId, diceType, view }) => setId === 'amber' && diceType === 'd4' && view === 1)!;
const aboutSet = launchSets.find(({ id }) => id === 'blue')!;

export const aboutPhotos = [
  { ...launchPackagingPhoto, alt: launchPackagingPhoto.title },
  { ...aboutDie, id: 'about-amber-d4', alt: 'Янтарный кубик D4' },
  { ...aboutSet.photo, id: 'about-blue-set', alt: 'Синий набор кубиков ABRAX' },
];

export const about = {
  "title": "О нас",
  "galleryLabel": "Фотографии кубиков и упаковки",
  "photoLabel": "Фото",
  "photoCount": aboutPhotos.length,
  "photoUnavailable": "Фото недоступно",
  "previousPhoto": "Предыдущее фото",
  "nextPhoto": "Следующее фото",
  "logoAlt": "abraxdice",
  "text": "Делаем вручную: от 3D-модели до финальной полировки.",
  "storyTitle": "Почему Абракс?",
  "story": [
    "Мы очень любим ДНД — эта игра давно перестала быть для нас простым развлечением. С каждым днем игроков становится больше, а значит, на нас, ветеранов, ложится ответственность за то, с чем у новичков будет ассоциироваться мир НРИ.",
    "Цель Абракса — показать эстетику этого мира. И начинается она с кубов.",
    "Приобретая наши дайсы, ты становишься частью невероятно могущественной силы, о которой скоро узнает весь мир."
  ]
};
