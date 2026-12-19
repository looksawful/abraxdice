import type { BodyColor, Dice, Filler, Material, NumeralColor, NumeralFont } from '../lib/setPrototype.ts';
import type { DiceType } from '../lib/catalog.ts';
import { launchDiePhotos } from './launchDiePhotos.ts';

/** Evidence about a photographed physical sample, not an order configuration. */
export type AttributeEvidence<T> =
  | Readonly<{ status: 'observed' | 'reported'; value: T }>
  | Readonly<{ status: 'possible'; candidates: readonly T[] }>
  | Readonly<{ status: 'unknown' }>;
export type ObservationStatus = AttributeEvidence<never>['status'];
export type SampleStyle = Readonly<{
  material: AttributeEvidence<Material>;
  bodyColor: AttributeEvidence<BodyColor>;
  numeralFont: AttributeEvidence<NumeralFont>;
  numeralColor: AttributeEvidence<NumeralColor | 'unpainted'>;
  filler: AttributeEvidence<Filler>;
}>;

export type SampleSeries = Readonly<{
  title: string;
  style: SampleStyle;
  note: string;
  grouping: 'seven-dice-visible' | 'partial-group' | 'detail-series';
  // Only a seller-verified identity makes these photos pictures of a particular sellable set.
  identity: { kind: 'reference' } | { kind: 'verified-set'; setId: string };
}>;
const observed = <T extends string>(value: T) => ({ status: 'observed', value } as const);
const reported = <T extends string>(value: T) => ({ status: 'reported', value } as const);
const possible = <T extends string>(...candidates: T[]) => ({ status: 'possible', candidates } as const);
const unknown = { status: 'unknown' } as const;
function series(title: string, grouping: SampleSeries['grouping'], style: Omit<SampleStyle, 'material'>, note: string): SampleSeries {
  return {
    title, grouping, style: { material: reported('resin'), ...style },
    identity: { kind: 'reference' }, note,
  };
}

// The maker confirmed epoxy resin for the product; the recipe of each photographed piece has not
// been independently verified. Fonts are identified visually against the supplied TTF/GLB files.
// Grouping is by visible appearance, never a claim of common stock, batch, SKU or identical recipe.
const launchSetSeries = {
  red: 'launch-red',
  green: 'launch-green',
  amber: 'launch-amber',
  black: 'launch-black',
  blue: 'launch-blue',
  'red-white': 'launch-red-white',
} as const;
function launchSeries(title: string, setId: keyof typeof launchSetSeries, bodyColor: BodyColor): SampleSeries {
  return {
    title: 'Отдельные кубики · ' + title, grouping: 'detail-series',
    style: { material: reported('resin'), bodyColor: observed(bodyColor), numeralFont: unknown, numeralColor: unknown, filler: unknown },
    identity: { kind: 'verified-set', setId },
    note: 'Фотографии по цвету и форме из съёмки ABRAX. Не подтверждают остатки или рецепт.',
  };
}

export const sampleSeries = {
  'launch-red': launchSeries('Красный', 'red', 'red'),
  'launch-green': launchSeries('Зелёный', 'green', 'green'),
  'launch-amber': launchSeries('Янтарный', 'amber', 'amber'),
  'launch-black': launchSeries('Чёрный', 'black', 'black'),
  'launch-blue': launchSeries('Синий', 'blue', 'blue'),
  'launch-red-white': launchSeries('Красно-белый', 'red-white', 'red-white'),
  'blue-nova-white': series('Синие кубики с белыми цифрами', 'seven-dice-visible', {
    bodyColor: observed('blue'), numeralFont: observed('nova-flat'), numeralColor: observed('white'), filler: unknown,
  }, 'Синий просвет сквозь плотный корпус. Белая краска по виду; точный состав и наличие наполнителя не подтверждены.'),
  'black-avqest-foil': series('Чёрные кубики с поталью', 'seven-dice-visible', {
    bodyColor: observed('black'), numeralFont: observed('avqest'), numeralColor: observed('unpainted'), filler: reported('foil'),
  }, 'Поталь подтверждена на чёрных образцах (крупный план D6 и видео). Гравировка не выглядит окрашенной; это не доказательство чёрной краски.'),
  'purple-nova-inclusions': series('Фиолетовые кубики с блестящими частицами', 'partial-group', {
    bodyColor: observed('purple'), numeralFont: observed('nova-flat'), numeralColor: observed('unpainted'), filler: possible('glitter', 'glitter-rainbow'),
  }, 'Видны иридесцентные частицы, точный декоративный наполнитель и состав краски не подтверждены. На групповом фото распознаются шесть типов, D20 не подтверждён.'),
  'red-white-avqest': series('Красно-белые мраморные кубики', 'seven-dice-visible', {
    bodyColor: observed('red'), numeralFont: observed('avqest'), numeralColor: observed('unpainted'), filler: possible('white-streaks'),
  }, 'Красно-белая неоднородность корпуса. Белые разводы могут быть пигментом, а не отдельным наполнителем. Не однотонный красный и не бесцветный вариант.'),
  'yellow-green-renata': series('Жёлто-зелёные кубики с золотыми цифрами', 'partial-group', {
    bodyColor: possible('yellow-green', 'green', 'yellow'), numeralFont: observed('renata-cat'), numeralColor: observed('gold'), filler: unknown,
  }, 'Салатово-жёлтый просвет, зелёные разводы и неоднородность. Нужны точный пигмент и наполнитель; оттенок не равен однозначно одному свотчу.'),
  'red-renata-gold': series('Красный D% с золотыми цифрами', 'detail-series', {
    bodyColor: observed('red'), numeralFont: observed('renata-cat'), numeralColor: observed('gold'), filler: unknown,
  }, 'Глубокий красный в проходящем свете; видны десятки 10 и 70, это D%, не D10.'),
  'green-renata-gold': series('Зелёная стела с золотыми цифрами', 'detail-series', {
    bodyColor: observed('green'), numeralFont: observed('renata-cat'), numeralColor: observed('gold'), filler: unknown,
  }, 'D4 · Стела, зелёный корпус. Другие кубики на фоне не подтверждают состав конкретного набора.'),
  'amber-renata-d6': series('Янтарный D6 с золотыми цифрами', 'detail-series', {
    bodyColor: observed('amber'), numeralFont: observed('renata-cat'), numeralColor: observed('gold'), filler: unknown,
  }, 'Янтарно-оранжевый корпус; видны тёмные волокнистые линии, точный состав не определён.'),
  'warm-amber-renata': series('Янтарно-красные кубики с золотыми цифрами', 'partial-group', {
    bodyColor: possible('amber', 'red', 'warm-red'), numeralFont: observed('renata-cat'), numeralColor: observed('gold'), filler: unknown,
  }, 'Тёплый янтарно-красный диапазон зависит от света. D20, D10 и D% — отдельные крупные планы; единая партия и точный цвет не подтверждены.'),
  'green-dark-inclusion': series('Зелёный D8 с тёмными включениями', 'detail-series', {
    bodyColor: observed('green'), numeralFont: observed('renata-cat'), numeralColor: observed('gold'), filler: possible('moss'),
  }, 'Тёмные ветвящиеся включения похожи на ягель; вид наполнителя необходимо подтвердить у изготовителя.'),
  'amber-unpainted-d20': series('Янтарный D20 без окрашенных цифр', 'detail-series', {
    bodyColor: observed('amber'), numeralFont: observed('gothica'), numeralColor: observed('unpainted'), filler: unknown,
  }, 'На фото 32–33 числа 20 и 16: угловатые контуры 0 и 6, рубленая единица с наклонным флагом; визуальное совпадение с атласом Gothica Bold, не ответ изготовителя. Зернистость не доказывает люминофор или глиттер.'),
  'multicolor-renata-d6': series('Двухцветный D6 с золотыми цифрами', 'detail-series', {
    bodyColor: possible('red-green-dark', 'red-green', 'red', 'green', 'black'), numeralFont: observed('renata-cat'), numeralColor: observed('gold'), filler: unknown,
  }, 'Один кубик при разном освещении: красно-зелёный просвет и почти чёрная поверхность. Основной свотч и наполнитель не определены.'),
} as const satisfies Record<string, SampleSeries>;
export type SampleId = keyof typeof sampleSeries;

// These shapes are observations of the existing photographed objects; changing future defaults
// must not change past observations. D10 and D% have independent identities.
const crystalDice = {
  d4: { diceType: 'd4', shape: 'crystal' },
  d6: { diceType: 'd6', shape: 'cube' },
  d8: { diceType: 'd8', shape: 'octahedron' },
  d10: { diceType: 'd10', shape: 'pentagonal-trapezohedron' },
  d12: { diceType: 'd12', shape: 'dodecahedron' },
  d20: { diceType: 'd20', shape: 'icosahedron' },
  'd%': { diceType: 'd%', shape: 'pentagonal-trapezohedron' },
} as const satisfies { [T in DiceType]: Extract<Dice, { diceType: T }> };
const pyramid = { diceType: 'd4', shape: 'pyramid' } as const satisfies Dice;
const dice = (...types: DiceType[]): readonly Dice[] => types.map(type => crystalDice[type]);
const allSeven = dice('d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd%');
const purpleSix = dice('d4', 'd6', 'd8', 'd10', 'd12', 'd%');

export type MediaSubject =
  | Readonly<{ kind: 'dice'; sampleId: SampleId; view: 'group' | 'detail'; dice: readonly Dice[] }>
  | Readonly<{ kind: 'packaging'; contextSampleIds: readonly SampleId[] }>;
const group = (sampleId: SampleId, items: readonly Dice[]): MediaSubject => ({ kind: 'dice', sampleId, view: 'group', dice: items });
const detail = (sampleId: SampleId, ...items: Dice[]): MediaSubject => ({ kind: 'dice', sampleId, view: 'detail', dice: items });
const packaging = (...contextSampleIds: SampleId[]): MediaSubject => ({ kind: 'packaging', contextSampleIds });
const one = (type: DiceType) => crystalDice[type];

type Source = Readonly<{ kind: 'client-telegram'; names: readonly string[]; sha256: string }>;
type MediaBase = Readonly<{ id: string; src: string; alt: string; width: number; height: number; source: Source; subject: MediaSubject }>;
export type SamplePhoto = MediaBase & Readonly<{ kind: 'photo' }>;
export type SampleVideo = MediaBase & Readonly<{ kind: 'video'; poster: string; durationSeconds: number }>;
export type SampleMedia = SamplePhoto | SampleVideo;
type SourceMetadata = Omit<Source, 'kind'> & { width: number; height: number };
const source = ({ names, sha256 }: SourceMetadata): Source => ({ kind: 'client-telegram', names, sha256 });
const localFolder = '/photos/about-review/';
const padded = (number: number) => String(number).padStart(2, '0');
function photo(number: number, meta: SourceMetadata, alt: string, subject: MediaSubject): SamplePhoto {
  return { kind: 'photo', id: 'photo-' + padded(number), src: localFolder + number + '.jpg', width: meta.width, height: meta.height, alt, subject, source: source(meta) };
}
function video(number: number, meta: SourceMetadata & { durationSeconds: number }, alt: string, subject: MediaSubject): SampleVideo {
  const id = 'video-' + padded(number);
  return { kind: 'video', id, src: localFolder + id + '.mp4', poster: localFolder + id + '.jpg', width: meta.width, height: meta.height, durationSeconds: meta.durationSeconds, alt, subject, source: source(meta) };
}

// Album order is preserved for the existing About gallery. The original filename and SHA-256
// survive renames, and duplicates of the same Telegram attachment have one media identity.
export const sampleMedia: readonly SampleMedia[] = [
  photo(1, {"sha256":"59309298533ded4d357598392b64f93ebc64d462fa0b04b317bedf5e93eeb8c6","names":["photo_1_2026-12-10_14-05-53.jpg","photo_2026-12-06_19-46-39 (2).jpg"],"width":960,"height":1280}, "Синий набор из семи кубиков с белыми цифрами", group('blue-nova-white', allSeven)),
  photo(2, {"sha256":"0f8855d21b3bd610b215c298d71a003ae13dca85a8b5479803308d890f7893ed","names":["photo_2_2026-12-10_14-05-53.jpg","photo_2026-12-06_19-46-39.jpg"],"width":960,"height":1280}, "Чёрные кубики, семь типов на столе", group('black-avqest-foil', allSeven)),
  photo(3, {"sha256":"e7159218ea75e4e7abd64b958ae0843a5dcf4c50a40d4189e5b4c3ebd1b7d575","names":["photo_3_2026-12-10_14-05-53.jpg","photo_2026-12-06_19-46-38.jpg"],"width":960,"height":1280}, "Чёрный D4 · Кристалл, гравировка 2", detail('black-avqest-foil', one('d4'))),
  photo(4, {"sha256":"a5d1a3cd71534f416fe4158ff567eb9b0bdd7f03a1f303b7a81406b20d633e6e","names":["photo_4_2026-12-10_14-05-53.jpg","photo_2026-12-06_19-46-37.jpg"],"width":960,"height":1280}, "Чёрный D6 с золотистой поталью у ребра", detail('black-avqest-foil', one('d6'))),
  photo(5, {"sha256":"d2081e51de73ca8deadf958f07cc860cbfeb7e94712dc58cdd8459a6636cc8c8","names":["photo_5_2026-12-10_14-05-53.jpg","photo_2026-12-06_19-46-36.jpg"],"width":960,"height":1280}, "Шесть различимых фиолетовых кубиков с блестящими частицами", group('purple-nova-inclusions', purpleSix)),
  photo(6, {"sha256":"2a8e43edc00ad0924f78744c7117d31099da67c683cb0b473890c6b524fb6eed","names":["photo_6_2026-12-10_14-05-53.jpg","photo_2026-12-06_19-46-35 (2).jpg"],"width":960,"height":1280}, "Фиолетовый D10 с неокрашенной гравировкой", detail('purple-nova-inclusions', one('d10'))),
  photo(7, {"sha256":"894e3e91eb85567fc9674ac361c6ab8e71b87ebcec5a72e0af54aa67d038fc8b","names":["photo_7_2026-12-10_14-05-53.jpg","photo_2026-12-06_19-46-35.jpg"],"width":960,"height":1280}, "Красно-белые мраморные кубики, семь типов", group('red-white-avqest', allSeven)),
  photo(8, {"sha256":"b2de844986b69bee56264a690b6da02766ec1807865bbe2593839fe399c83507","names":["photo_8_2026-12-10_14-05-53.jpg","photo_2026-12-06_19-46-31.jpg"],"width":960,"height":1280}, "Красно-белые мраморные кубики, другой ракурс", group('red-white-avqest', allSeven)),
  photo(9, {"sha256":"282fa6f752e7823b7a85582397fb2e2dedb63a1d61738907025e0b8bcdd54b3f","names":["photo_9_2026-12-10_14-05-53.jpg","photo_2026-12-06_19-46-32.jpg"],"width":1920,"height":2560}, "Крупный план чёрного D6 с поталью", detail('black-avqest-foil', one('d6'))),
  photo(10, {"sha256":"8bfd809f0811c22b1502bbe072705c0a8803e43ffa895c9881a879650d3571c1","names":["photo_10_2026-12-10_14-05-53.jpg","photo_2026-12-06_19-46-33.jpg"],"width":1920,"height":2560}, "Чёрный D6 с поталью при другом освещении", detail('black-avqest-foil', one('d6'))),
  photo(11, {"sha256":"6b96284d4e8656462ba6881c99b500ac4d12dccc73f78d148f2acce3d7f87c0b","names":["photo_11_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Фирменные мешочки и несколько групп кубиков", packaging('blue-nova-white', 'red-renata-gold', 'green-renata-gold')),
  photo(12, {"sha256":"8c5f8ff1f43dcf7cc94f780c7e315cf548143185479bd51bc65834b0fa74b3db","names":["photo_12_2026-12-10_14-05-53.jpg"],"width":2560,"height":1920}, "Фирменные мешочки и кубики, общий ракурс", packaging('blue-nova-white', 'red-renata-gold', 'green-renata-gold')),
  photo(13, {"sha256":"d4049faf5c4f3ab2122a402d7827910f459085f9ccb569f94d7dcb2cbb84d48f","names":["photo_13_2026-12-10_14-05-53.jpg"],"width":2560,"height":1920}, "Крупный план фирменных мешочков", packaging('red-renata-gold')),
  photo(14, {"sha256":"246b441bf96a07c22093f4b9e49f735e4212f185f94804eac6e187da14a0cbae","names":["photo_14_2026-12-10_14-05-53.jpg"],"width":2560,"height":1920}, "Логотипы на коричневом и чёрном мешочках, красные кубики", packaging('red-renata-gold')),
  photo(15, {"sha256":"563317faee91af6cf0a0b6a0937742976a6ef303f1e250df15aad4541122ff58","names":["photo_15_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Жёлто-зелёный D4 · Стела в руке, золотая 4", detail('yellow-green-renata', pyramid)),
  photo(16, {"sha256":"bce59ed4923506907bdbbe109d2d16bed68a7b59c5bf551e670130e75e7c9342","names":["photo_16_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Жёлто-зелёный D4 · Стела, золотая 2", detail('yellow-green-renata', pyramid)),
  photo(17, {"sha256":"45f3aae89e2d6ad2602426d4b9e707bcc377985726742b2baf8aaacb25927c18","names":["photo_17_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Жёлто-зелёный D12 с золотыми цифрами", detail('yellow-green-renata', one('d12'))),
  photo(18, {"sha256":"feff8d22e1c6615f3b4fa96428c6fe76768210d1508da511433723199bcae496","names":["photo_18_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Красный D% с золотыми цифрами, десятки 10 и 70", detail('red-renata-gold', one('d%'))),
  photo(19, {"sha256":"c5a3d4eb3813343aa42ed9f895df92c5bab2b337b4840a82a3a34f2aaf59a914","names":["photo_19_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Синий D8 с белыми цифрами 3 и 2", detail('blue-nova-white', one('d8'))),
  photo(20, {"sha256":"c03bbf589ebad7fb20f90507c554fbeca8976032e77605a9cf00655053b4950a","names":["photo_20_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Синий D8, другой ракурс", detail('blue-nova-white', one('d8'))),
  photo(21, {"sha256":"61f94b34e10c54a2d7aaeaf7fea8664017f1902ff09ed4d41b8e933681fb97c2","names":["photo_21_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Жёлто-зелёный D8 с золотыми цифрами", detail('yellow-green-renata', one('d8'))),
  photo(22, {"sha256":"6bee5fbf9a4caa3c5aede9949c7c2aedcf7971f39acec0e635b0cf5e28715afc","names":["photo_22_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Зелёный D4 · Стела с золотой 4", detail('green-renata-gold', pyramid)),
  photo(23, {"sha256":"ca57816da8f9f86fbce3c96349a9861358e3f96692bd8a5ee5ef54f686b7dcd1","names":["photo_23_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Янтарный D6 в руке, золотая 6", detail('amber-renata-d6', one('d6'))),
  photo(24, {"sha256":"ceadae6b8b7cebeb6a4dd6e54ad8845697b20dd470a8af37069883826dd0ebc5","names":["photo_24_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Янтарный D6 при проходящем свете", detail('amber-renata-d6', one('d6'))),
  photo(25, {"sha256":"804cccec079766f21da305ce9b83ced9085b0ddad2fffa1e5b5b599ab91a1e6e","names":["photo_25_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Янтарно-красный D20 в руке, золотая 20", detail('warm-amber-renata', one('d20'))),
  photo(26, {"sha256":"af635519168913d80606ea4b199f32d8b91c29fbafee9d39e1d683c5f96f62fd","names":["photo_26_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Янтарно-красный D20 на ткани, золотые цифры", detail('warm-amber-renata', one('d20'))),
  photo(27, {"sha256":"30f96fe74e7270cde2e7f4a45ca2806b1bced536cd4f64c105b27511fe3ec8b7","names":["photo_27_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Янтарно-красный D10 в руке, цифры 3 и 5", detail('warm-amber-renata', one('d10'))),
  photo(28, {"sha256":"ea28ec8f726a9ecf4a2c01d1b66e5510693b21a277fe0fef7c54da0fad945e7f","names":["photo_28_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Янтарно-красный D10, золотая 6", detail('warm-amber-renata', one('d10'))),
  photo(29, {"sha256":"f5e56fd6255be7cbf12ae1f69abb5d0442632578703f7376468882d95b01f7e7","names":["photo_29_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Зелёный D8 с тёмными ветвящимися включениями", detail('green-dark-inclusion', one('d8'))),
  photo(30, {"sha256":"5bd8a195bb57b6c8a9c10e881ec367261740064a152a54afded145df70b2a82f","names":["photo_30_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Зелёный D8 при другом освещении, золотые 1 и 4", detail('green-dark-inclusion', one('d8'))),
  photo(31, {"sha256":"49c7846020c38e5b1f573b2c7d25d8b5dfb30a0ebd8fb9dbe1d99f6956b87c57","names":["photo_31_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Янтарно-красный D% с золотыми десятками", detail('warm-amber-renata', one('d%'))),
  photo(32, {"sha256":"da63df2ea839fad2afb98a65bae9bd8730fe9bc448696aaf951b6273dd3f9adc","names":["photo_32_2026-12-10_14-05-53.jpg"],"width":2560,"height":1920}, "Янтарный D20, зернистость и неокрашенная гравировка", detail('amber-unpainted-d20', one('d20'))),
  photo(33, {"sha256":"393ad80049764d1eb73d2b0cd98cc4826114941cf8aeff9255df247dc278b332","names":["photo_33_2026-12-10_14-05-53.jpg"],"width":2560,"height":1920}, "Янтарный D20 в руке, неокрашенная 20", detail('amber-unpainted-d20', one('d20'))),
  photo(34, {"sha256":"0c80f5bdd44636864bef914ce145d13c7c20971ebf4aeb2058cf97d68d5b7f2a","names":["photo_34_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Двухцветный D6, красно-зелёный просвет", detail('multicolor-renata-d6', one('d6'))),
  photo(35, {"sha256":"ae560781253f4f64706e68a6ed81713fcffbdd10c920c339adebfaf1f96e6583","names":["photo_35_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Двухцветный D6, две грани в проходящем свете", detail('multicolor-renata-d6', one('d6'))),
  photo(36, {"sha256":"4a6c1d7d5b105e8ca6e38c9a65ad1622d87b503d3744af4c57937765a9bcd320","names":["photo_36_2026-12-10_14-05-53.jpg"],"width":1920,"height":2560}, "Тот же D6 при отражённом свете, золотая 6", detail('multicolor-renata-d6', one('d6'))),
  video(1, {"sha256":"8dec923d0a94bc84679fef4186ff0a69e58cb11c165c16647f4b8131eb5b1f79","names":["video.mp4"],"width":400,"height":400,"durationSeconds":16.68}, "Видео красно-белых кубиков, D6 и другие формы", group('red-white-avqest', dice('d4', 'd6', 'd8', 'd12'))),
  video(2, {"sha256":"78d30d0a0cba145670e7c745a08b73d23a00df5c89228f390eb015a92dbd1aa3","names":["video2.mp4"],"width":400,"height":400,"durationSeconds":16.83}, "Видео фиолетовых кубиков, видны блестящие частицы", group('purple-nova-inclusions', purpleSix)),
  video(3, {"sha256":"804436175c6178c97a615626bc37efe5076fbac158769c92795138807561bd08","names":["video3.mp4"],"width":400,"height":400,"durationSeconds":24.72}, "Видео чёрных кубиков с поталью", group('black-avqest-foil', allSeven)),
  video(4, {"sha256":"c5b8be1e4a1d2ef23a99a871afed4339b57045ddc3d4d1e58be3f4205b059fdd","names":["video4.mp4"],"width":400,"height":400,"durationSeconds":28.42}, "Видео синего набора с белыми цифрами", group('blue-nova-white', allSeven)),
];
export const samplePhotos = sampleMedia.filter((asset): asset is SamplePhoto => asset.kind === 'photo');
export const sampleVideos = sampleMedia.filter((asset): asset is SampleVideo => asset.kind === 'video');

// Keep this product shoot separate from the original reference album.
export const launchDieSampleMedia: readonly SamplePhoto[] = launchDiePhotos.flatMap(entry => {
  if (entry.setId === 'red-green') return []; // No separately identified photos for the mixed set.
  const sampleId = launchSetSeries[entry.setId];
  const die = entry.diceType;
  return [{ kind: 'photo', id: 'launch-die-' + entry.setId + '-' + die + '-' + entry.view,
    src: entry.src, width: entry.width, height: entry.height,
    alt: sampleSeries[sampleId].title + ' · ' + die.toUpperCase() + ' · ракурс ' + entry.view,
    source: { kind: 'client-telegram', names: [entry.source.name], sha256: entry.source.sha256 },
    subject: detail(sampleId, one(die)),
  }];
});
