export const deliveryTitle = 'Доставка';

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
  "pickupText": "Самовывоз у метро «Ломоносовский проспект», выход № 4, или Яндекс Доставка.",
  "infoTitle": "Самовывоз и доставка",
  "addressTitle": "Самовывоз",
  "address": "Москва, метро «Ломоносовский проспект», выход № 4. Время и точку встречи согласуем в Telegram.",
  "mapCaption": "Ломоносовский проспект · выход № 4",
  "openMap": "Открыть на карте",
  "conditionsTitle": "Условия доставки",
  "conditions": "Отправляем Яндекс Доставкой. Стоимость и срок уточним при заказе.",
  "mapLabel": "Карта выхода № 4. Для управления нажмите Enter или коснитесь карты",
  "mapTitle": "Метро «Ломоносовский проспект», выход № 4",
  "legacyLink": "Перейти к доставке"
};
