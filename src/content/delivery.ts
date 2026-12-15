export const deliveryTitle = 'Доставка';

export const deliveryMethods = {
  pickup: { city: 'Москва', metro: 'Ломоносовский проспект', exit: 4 },
  courier: { name: 'Яндекс Доставка' },
} as const;

const { pickup, courier } = deliveryMethods;
const pickupLocation = `метро «${pickup.metro}», выход № ${pickup.exit}`;
const pickupAddress = `${pickup.city}, ${pickupLocation}`;
const shortMethods = `Самовывоз в Москве или ${courier.name}.`;
const detailedMethods = `Самовывоз: ${pickupAddress}. Или ${courier.name}.`;
const timingNote = 'Срок получения согласуем при заказе.';
const costNote = 'Стоимость доставки рассчитывается отдельно.';

// Exit 4, not a seller address. Position checked against Moscow open-data exit map.
export const pickupMap = {
  latitude: 55.706812,
  longitude: 37.514546,
  get embed() { return 'https://yandex.ru/map-widget/v1/?ll=' + this.longitude + '%2C' + this.latitude + '&z=18&pt=' + this.longitude + '%2C' + this.latitude + '%2Cpm2rdm4&lang=ru_RU'; },
  get directions() { return 'https://yandex.ru/maps/?l=map&pt=' + this.longitude + '%2C' + this.latitude + '&z=18'; },
} as const;

export const deliveryCopy = {
  "orderTitle": "Как оформить заказ",
  "intro": "Выберите готовый набор или соберите свой. Детали заказа и получения согласуем в Telegram.",
  "stepLabel": "Шаги оформления заказа",
  "choose": "Выберите набор",
  "chooseStart": "Найдите набор в ",
  "catalogLink": "каталоге",
  "chooseOr": " или ",
  "constructorLink": "соберите свой",
  "chooseEnd": " в конструкторе.",
  "order": "Оформите заказ",
  "orderStart": "Напишите нам в Telegram: ",
  "orderEnd": ". Пришлите ссылку на набор или опишите, какой хотите.",
  "wait": "Дождитесь готовности",
  "waitText": "Готовые наборы не нужно изготавливать. Срок для индивидуального заказа согласуем отдельно.",
  "pickup": "Заберите заказ",
  "pickupText": detailedMethods,
  "shortMethods": shortMethods,
  "checkoutNote": shortMethods + ' Стоимость и срок уточним при заказе.',
  "costNote": costNote,
  "timingNote": timingNote,
  "faqCost": "Цена готового набора указана в каталоге. Стоимость индивидуального заказа и доставки уточняем в Telegram.",
  "totalWithoutDelivery": "Итого без доставки",
  "infoTitle": "Самовывоз и доставка",
  "addressTitle": "Самовывоз",
  "address": pickupAddress + ". Время и точку встречи согласуем в Telegram.",
  "mapCaption": `${pickup.metro} · выход № ${pickup.exit}`,
  "openMap": "Открыть на карте",
  "conditionsTitle": "Условия доставки",
  "conditions": courier.name + ". Стоимость и срок уточним при заказе.",
  "mapLabel": `Карта выхода № ${pickup.exit}. Для управления нажмите Enter или коснитесь карты`,
  "mapTitle": pickupLocation,
  "legacyLink": "Перейти к доставке"
};
