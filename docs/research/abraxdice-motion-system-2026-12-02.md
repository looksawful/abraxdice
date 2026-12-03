# Motion System · четыре авторские пространственные траектории

Дата: 02.12.2026. Визуальный эталон: commit `b3570da`. Цель — сохранить авторское движение и сделать его переиспользуемым без изменения композиции. Источник истины: `src/lib/diceMotion.ts`; этот документ объясняет решения, а не переопределяет значения.

## Исследование и решение

| Подход | Первичный источник | Применимость |
| --- | --- | --- |
| Процедурная кривая, параметр и длина дуги | [Three.js Curve](https://threejs.org/docs/pages/Curve.html) | Аналитические формулы сохраняют точную форму. Arc-length sampling даёт равномерное расстояние по кривой, но меняет уже принятый ритм, поэтому сейчас не применяется. |
| Смешивание клипов, вес и синхронизация | [Three.js AnimationAction](https://threejs.org/docs/pages/AnimationAction.html), [Animation System](https://threejs.org/manual/pages/animation-system.html) | Полезная модель разделения данных и воспроизведения. Запекать наши процедурные пути в клипы или заменять морфинг на обычный crossfade не нужно: правила разведения сфер потеряются. |
| Blend space, переходы и отдельные дорожки | [Godot AnimationTree](https://docs.godotengine.org/en/stable/tutorials/animation/animation_tree.html) | Сохраняем общую фазу при смене пресета, отдельную локальную ротацию, явное управление переходами. Произвольный многомерный blend space не вводим без проверки геометрии. |
| Время и easing | [GSAP parseEase](https://gsap.com/docs/v3/GSAP/gsap.parseEase%28%29/), [ticker](https://gsap.com/docs/v3/GSAP/gsap.ticker/) | GSAP даёт функции easing; время движущейся сцены подаёт единственный внешний цикл кадра. Не добавляем второй ticker, чтобы не рассинхронизировать орбиту, морф и ротацию. |
| Визуальная регрессия | [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots) | Снимки следует сравнивать в одном окружении, при одинаковой фазе и настройках. Здесь используем уже существующий Chrome/CDP, не добавляем фреймворк. |

Вывод: один глубокий модуль с чистой математикой и небольшим интерфейсом лучше, чем четыре отдельных контроллера, импортированные GLB-клипы, универсальный animation graph или новая библиотека. Three.js остаётся потребителем координат, а не источником истины для движения. Имена пресетов стабильны; ribbon — скрученная центральная линия, не математическая поверхность Мёбиуса.

## Контракт

Координаты нормализованы относительно квадратной сцены, +Z направлено к камере; фаза в радианах, время в миллисекундах. Слоты 0–6: D4, D6, D8, D12, D10, D20, D%. D20 начинает в переднем центре, но центр последовательно занимает каждый кубик. Не путать порядок слотов с предметной моделью доступных форм.

Пресеты `eight`, `tilted`, `ribbon`, `trefoil` описаны одним реестром `PATHS`: формула центральной линии, ширина, высота, наклон по Z. Камера, профиль масштаба, 28-секундный цикл и параметры индивидуального вращения общие. Обычные переходы — 1800 мс, sine.inOut; пары eight ↔ tilted/ribbon — 2400 мс, quintic smootherstep и малое поперечное разведение задних ветвей. Не подменять эти правила промежуточной третьей петлёй. Все численные параметры живут только в реализации.

### Воспроизведение в другой сцене

```ts
import { gsap } from 'gsap';
import { createDiceMotion, DEFAULT_PATH } from '@/lib/diceMotion';

const motion = createDiceMotion(DEFAULT_PATH, gsap.parseEase('sine.inOut'));

// Один вызов на кадр, deltaMs — время между кадрами в мс.
motion.advance(deltaMs);
const { pose, quaternion } = motion.sample(dieIndex);
pivot.position.set(pose.x, pose.y, pose.z);
pivot.scale.setScalar(pose.radius);
pivot.quaternion.fromArray(quaternion);

// Не сбрасывает орбитальную фазу и собственное вращение.
motion.request('eight', reducedMotion);
```

`deltaMs`, `dieIndex`, `pivot`, `reducedMotion` предоставляет сцена. Не вызывать advance для каждого кубика. При скрытии вкладки, потере контекста и reduced motion адаптер останавливает цикл; запрос с immediate=true меняет путь без движения. Незавершённый морф заканчивается, затем применяется последний запрос. Материал, освещение, WebGL lifecycle и CSS находятся вне модуля; переключение не создаёт модель или рендерер.

### Попарный микс / ручной просмотр

```ts
import { morphPoseAt, poseAt, morphDuration } from '@/lib/diceMotion';

const phase = Math.PI / 3;
const index = 5;
const original = poseAt('ribbon', phase, index);
const mixed = morphPoseAt('ribbon', 'eight', 0.4, phase, index);
const durationMs = morphDuration('ribbon', 'eight');
```

Progress — уже сглаженный вес от 0 до 1. Для всех семи моделей при выборке использовать одинаковую фазу и вес; при анимации применять штатный контроллер. Ручной микс разрешён для любой из 12 направленных пар, в том числе сложных. Не складывать результаты нескольких пар произвольными весами: проверки такого blend space отсутствуют. Не добавляем пятый пресет или новый UI только ради демонстрации API.

## Приёмка и поддержка

- Эталонные формулы, все directed-пары, ротация и порядок переключений сохранены. Проверка против исходного модуля из b3570da: 1 674 120 числовых образцов, точное совпадение.
- Четыре фиксированных кадра Chrome/CDP, 390×844, reduced motion: SHA256 PNG и трансформов совпали до/после; дополнительно проверены живой переход, смена пигмента, семь моделей/один canvas, JS errors = 0.
- npm test: 46/46, npm run typecheck: PASS. Production build: PASS; существующие browser tests: 15/15. В тестах есть компактный эталон из b3570da и контракт единого времени; остальные проверки геометрии и всех пар сохранены.
- Для дальнейшей доработки менять параметры только после визуального согласования, обновлять эталон осознанно. Проверка сфер дискретная, не доказывает отсутствие всех проекционных перекрытий; скорость по длине дуги не постоянна. Реальный iPhone пока не проверен.
- GameDev/Topview применены как методические референсы локальной проверки и разделения камеры/сцены/движения. Их CLI на Лилит не найдены; новые 3D-сцены, ассеты, адаптеры и программы не создавались. Undermind: подключение проверено, подходящего рабочего пространства нет; новый workspace и deep search не создавались. Основные доказательства — официальные документации, найденные через Exa/Parallel, и локальная проверка исходников.

## 03.12.2026 · Двунаправленная групповая фаза: согласовано и реализовано

Аудит текущего Lilith main 1fc264c + локальные правки: poseAt/morphPoseAt уже допускают обе стороны общей фазы; spinAt независим. focusOffset возвращает кратчайшее знаковое смещение, forwardFocusOffset принудительно положительное; beginFocus обнуляет скорость на противоположной дуге, releaseFocus обнуляет velocity и при отмене filler, advanceFree всегда положителен; numeralTime растёт независимо. Это места изменения, а не повод переписывать геометрию.

Контракт для согласования: direction: 1|-1 (первоначально +1, сохраняется между этапами, не часть конфигурации товара), phase (непрерывная, нормализация только при выборке/поиске дуги), фактическая signed velocity отдельно от намерения. Один resolver фазовой дуги: shortest (tap, равенство pi решает текущая скорость/намерение), directed (swipe, filler). Рекомендация: tap сохраняет предпочтительное направление после hold, может временно двигаться против него; явный swipe меняет направление. Это сохраняет существующую семантику tap. Сосед определяется по фазе прохода: +1 => index-1 modulo 7, -1 => index+1; в свободной орбите ближайший впереди по направлению, исключая уже центрированный слот, при серии жестов опора на последний запрошенный слот, latest target без очереди полных оборотов. D4 alternative индекс 7 нормализуется к логическому 0. Filler offset учитывается при решении дуги, активный обзор сохраняет identity и yaw; при прерывании фиксировать текущую yaw без сброса фактической скорости.

C1: сохранить фазу и фактическую скорость в точке ретаргета; если знак противоречит цели, локально затормозить до 0, затем пересчитать направленную/кратчайшую дугу; не менять target identity. Для u=t/T, h=3u²-2u³, v=v0+(v1-v0)h; точный интеграл deltaPhase=v0*T*u+(v1-v0)*T*(u³-u⁴/2). Wolfram проверил endpoints v(0)=v0, v(1)=v1, a(0)=a(1)=0, при v1=0 тормозной путь v0*T/2. Для T=750ms от штатного TAU/28000 это 4.82143° (шаг 51.42857°); пример масштаба, не утверждённый тайминг. Существующий кубический подход с lead=v0*T/3 монотонен при знаке по цели и 0<=|lead|<=|distance| (Wolfram Reduce не нашёл отрицательной производной для положительной дуги). Если цель слишком близка, выбирать допустимое время подхода/торможения без мгновенного обнуления и без полного лишнего оборота; явно тестировать физически конфликтные ретаргеты. Старые тесты немедленного реверса и 850ms потребуют осознанной смены контракта, а не отключения. C1 не равнозначно доказанной непрерывности ускорения всей пространственной композиции.

Только групповая фазовая производная меняет знак. dt, локальные spinTimes/rates, filler yaw, faceTime, морфинг веса и stage/GSAP/Inspect идут вперёд. Морфинг 1.8/2.4s остаётся тем же, положительный clock, незавершённый морф заканчивается; не передавать signed dt в morph.advance/advancePath. Для автосмены путей рекомендовано сохранить полную порцию свободного обхода в выбранном направлении: считать положительный эквивалент free phase travel, при подтверждённой смене направления сбросить частичный счётчик устойчивого пресета, но не текущий morph; при частых реверсах автосмена позже, это намеренная семантика (предложение). Color/Filler общий phase; Font/Ink собственная фазовая координата спутников с периодом 32s, тот же direction, без перемножения уже накопленного numeralTime на знак; не реверсировать face review. При переходе между этапами фазы сохраняются, shapeOffset unwrap/fillerOffset захватываются от фактической фазы, offscreen parking и safe swaps не зеркалируются. Shape turn зависит только от выбранной формы, stage progress только от вертикального scroll. Inspect локальные жесты не меняют глобальное direction; после закрытия разгон в сохранённую сторону. Ручной drag Font/Ink переиспользует quaternion/nearestFace/idle логику Inspect, не крутит орбиту и не меняет direction.

Первичные источники: [ROS angles source](https://github.com/ros/angles/blob/fe974f2d84b719d3aa0593a4bf633183d75ba213/angles/include/angles/angles.h) — shortest vs normalized directed arc; [ROS2 joint trajectory controller](https://github.com/ros-controls/ros2_controllers/blob/8b90d97f/joint_trajectory_controller/src/trajectory.cpp) — wrapping and position/velocity Hermite; [SciPy CubicHermiteSpline](https://docs.scipy.org/doc/scipy/reference/generated/scipy.interpolate.CubicHermiteSpline.html) — C1; [Three.js Quaternion](https://threejs.org/docs/pages/Quaternion.html) — local rotation separate; [GSAP ticker](https://gsap.com/docs/v3/GSAP/gsap.ticker/) — one frame source. Exa/Parallel searches and Wolfram symbolic check completed. No background subagent, no new dependencies.

Порядок реализации: 1) characterize default +1; 2) pure resolver + tests across seam, all seven slots and directions; 3) signed group clock, braking, hold/release, filler and morph; 4) phase handoff and signed numeral orbit; 5) only then gestures + manual rotation; 6) CDP visual/gesture regression. Test all paths and morph pairs both ways, deterministic frame subdivision, interrupted retarget/hold/review, reverse during morph/Shape/Filler, phase/velocity continuity, local quaternion unaffected, no extra lap, reduced motion, parking, selection and one canvas. No production code modified; exact gesture mapping, braking durations and cycle policy require visual/author approval.

Реализация 03.12: 250 мс brake, 750 мс resume из фактической скорости (точный интеграл, разбиение при нулевой скорости), прежний cubic approach с ограниченным travel. Phase хранится периодически, непрерывна в геометрии, а не как неограниченно растущий скаляр. phaseArc shortest/direct, точное равенство π при tap решается текущей скоростью или preference. Первый swipe после tap/reversal выбирает ближайшего впереди, только серия явных одинаковых swipe использует pending slot. Морфинг не получает отрицательного времени, активный морф не сбрасывается. Локальные spins и quaternion drag независимы. RED/GREEN 85 unit, default fingerprint сохранён, typecheck; 69120 stress samples направления/ретаргета без мгновенных скачков pose/velocity в момент команды. Проверки дискретны, не доказательство C2 для всей композиции.

Дополнительный численный прогон на итоговом runtime: 288 комбинаций (12 пар морфов × 2 направления × 12 начальных фаз), 54 240 кадров по 16 мс, 1 139 040 проверок пар ограничивающих сфер. Минимальный зазор 0.044064 world units, максимальная консервативная проекция 0.487554 при camera half-span 0.56; пересечений в выборке нет.

## 04.12.2026 · Регрессия скорости после offscreen parking

Причина: геометрия изменилась, время нет; вложенный smoothstep и quintic сжимают видимый путь. A/B против 1fc264c при одинаковом фазовом прогрессе, 390 px, ribbon, 6 начальных фаз, оба D4: p95 projected center speed Color→Shape 1745→3158 px/s, Shape→Font 240→1173 px/s, Ink→Filler 401→401. Старый Shape→Font имел другие пути и невидимые respawn, сравнение не означает одинаковую хореографию. Живой CDP до исправления: p95 3244/1042 px/s, peak 4367/3205; rAF p50/p95 ~17ms. В Shape→Font активное движение видимого центра D20 ~102ms.

Решение: STAGE_DURATION_MS = 1750/2200/300/1100; STAGE_PACE хранит временные контрольные точки для Color↔Shape и Shape↔Font, монотонная кубическая C1-репараметризация quintic clock, геометрия unchanged. Inverse mapping для seek/request; публичные velocity/acceleration через chain rule. При multi-stage retarget — локальные последовательные leg до ближайшей границы, без hold, а не сжатие всего пути в один global easing. Font↔Ink 300ms без пространственной смены, Ink↔Filler 1100ms без изменения. Debug durations читаются из TS, не дублируют defaults в HTML. RED projected speed, GREEN: выборка 4 paths ×6 phases ×2 формы, 4ms: Color→Shape max <=2650px/s, Shape→Font max <=1600px/s, D20 видимое движение >=450ms. Это регрессионные бюджеты для модели 390px, не универсальная физическая гарантия. Численная C1 проверка обратимости и ретаргета; субъективная визуальная приёмка и физический Safari/iPhone отдельно.

Живой CDP после исправления (390×844, отдельный прогон, другие начальные фазы): p95 center speed Color→Shape 1288, Shape→Font 402, Ink→Filler 376 px/s; обратные Shape→Color 1320, Font→Shape 433 px/s; peak 1678/1345 px/s для двух исправленных прямых переходов. rAF median 17ms, p95 17–83ms при параллельных browser/build проверках; не обещание стабильного FPS на всех устройствах. JS exceptions []. Основной production build и 15/15 commerce browser tests прошли.
