import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sampleMedia, sampleSeries } from '../src/content/diceSamples.ts';
import { catalogOptionsWithMedia, catalogVariationSummary, cardsForMedia, mediaForSet, modelLinksForMedia } from '../src/lib/catalogMedia.ts';
import { readyMadeSets, materials, bodyColors, numeralFonts, numeralColors, fillers, diceTypes, getDiceShapes, getEngravedSetModel } from '../src/lib/setPrototype.ts';

const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const url = path => '../../' + path.replace(/^\//, '');
const category = { dieType:'Тип кубика',shape:'Форма',material:'Материал',bodyColor:'Цвет корпуса',numeralFont:'Шрифт',numeralColor:'Цвет цифр',filler:'Наполнитель' };
const options = catalogOptionsWithMedia(), totals = catalogVariationSummary();
const facts = [
 ['material','Материал',materials], ['bodyColor','Корпус',bodyColors],
 ['numeralFont','Шрифт',numeralFonts], ['numeralColor','Цифры',[...numeralColors,{id:'unpainted',name:'Без видимой окраски'}]], ['filler','Наполнитель',fillers],
];
function valueText(fact, vocabulary) {
 const name=id=>vocabulary.find(x=>x.id===id)?.name ?? id;
 if(fact.status==='unknown')return 'Не определено';
 if(fact.status==='possible')return 'Возможно: '+fact.candidates.map(name).join(' / ');
 return name(fact.value)+' · '+(fact.status==='reported'?'сообщено':'по виду');
}
const counts = row => ['photo','video'].map(kind => row.realMedia.filter(link => link.asset.kind===kind && link.evidence!=='possible').length);
const preview = item => item.preview.kind==='swatch'
 ? '<span class="swatch" style="--swatch:'+escape(item.preview.color)+'"></span>'
 : 'src' in item.preview ? '<img class="mini" loading="lazy" src="'+escape(url(item.preview.src))+'" alt="">'
 : '—';
const rows = options.map((item,index)=>{
 const [photo,video]=counts(item);
 const possible=item.realMedia.filter(link=>link.evidence==='possible');
 return '<tr><th scope="row">'+escape(category[item.facet.kind])+'</th><td>'+preview(item)+' '+escape(item.title)+'</td><td>'+ (item.orderAvailability==='available'?'В конструкторе':'Сохранён')+'</td><td>'+photo+'</td><td>'+video+'</td><td>'+possible.length+'</td><td>'+item.modelIds.length+'</td><td><button data-index="'+index+'" type="button">'+item.realMedia.length+' медиа</button></td></tr>';
}).join('');
const assetCards=sampleMedia.map(asset=>{
 const subject=asset.subject, series=subject.kind==='dice'?sampleSeries[subject.sampleId]:null;
 const links=cardsForMedia(asset.id);
 const models=modelLinksForMedia(asset.id).map(link=>{
  const label=link.die.diceType.toUpperCase()+' · '+link.die.shape+' · '+link.font+(link.evidence==='possible'?' (возможно)':'');
  return link.modelSrc?'<a href="'+escape(url(link.modelSrc))+'">'+escape(label)+'</a>':escape(label)+' (геометрия отсутствует); <a href="'+escape(url(link.numeralAtlas))+'">цифры</a>';
 }).join('; ');
 const view=asset.kind==='photo' ? '<a href="'+escape(url(asset.src))+'" target="_blank"><img loading="lazy" src="'+escape(url(asset.src))+'" alt="'+escape(asset.alt)+'"></a>'
 : '<video controls playsinline preload="none" poster="'+escape(url(asset.poster))+'" src="'+escape(url(asset.src))+'" aria-label="'+escape(asset.alt)+'"></video>';
 const detail=series?'<dl>'+facts.map(([key,label,vocabulary])=>'<div><dt>'+escape(label)+'</dt><dd>'+escape(valueText(series.style[key],vocabulary))+'</dd></div>').join('')+'</dl><p>'+escape(subject.dice.map(die=>die.diceType.toUpperCase()+' · '+getDiceShapes(die.diceType).find(shape=>shape.id===die.shape).name).join('; '))+'</p><p class="note">'+escape(series.note)+'</p>':'<p>Упаковка; только контекстная связь с образцами.</p>';
 return '<article data-id="'+escape(asset.id)+'">'+view+'<div class="content"><small>'+escape(asset.id)+' · '+(asset.kind==='photo'?'Фото':'Видео')+'</small><h3>'+escape(asset.alt)+'</h3>'+detail+(models?'<p class="note">3D (форма и шрифт): '+models+'</p>':'')+'<p class="note">Карточки: '+(links.map(link=>'<a href="/product/?item='+encodeURIComponent(link.product.id)+'">'+escape(link.product.title)+'</a>').join(', ')||'нет')+'</p><details><summary>Источник</summary><p>'+asset.source.names.map(escape).join('<br>')+'<br>SHA-256: <code>'+escape(asset.source.sha256)+'</code></p></details></div></article>';
}).join('');
const setRows=readyMadeSets.map(product=>{
 const m=mediaForSet(product);
 const exact=diceTypes.filter(type=>getEngravedSetModel(type,product.config.forms[type],product.config.style.numeralFont)).length;
 return '<tr><td><a href="/product/?item='+encodeURIComponent(product.id)+'">'+escape(product.title)+'</a></td><td>'+m.photos.length+'</td><td>'+m.videos.length+'</td><td>'+diceTypes.length+'</td><td>'+exact+'/'+diceTypes.length+'</td><td>Референсы, не подтверждённый товар</td></tr>'}).join('');
const missingModels=diceTypes.flatMap(type=>getDiceShapes(type).flatMap(shape=>numeralFonts
 .filter(font=>!getEngravedSetModel(type,shape.id,font.id))
 .map(font=>type.toUpperCase()+' · '+shape.name+' · '+font.name)));
const missingPhotos=options.filter(item=>item.orderAvailability==='available' && !item.realMedia.some(link=>link.asset.kind==='photo' && link.evidence!=='possible'))
 .map(item=>category[item.facet.kind]+' · '+item.title);
const missingVideos=options.filter(item=>item.orderAvailability==='available' && !item.realMedia.some(link=>link.asset.kind==='video' && link.evidence!=='possible'))
 .map(item=>category[item.facet.kind]+' · '+item.title);
const unresolvedRows=Object.entries(sampleSeries).flatMap(([id,series])=>{
 const pending=facts.filter(([key])=>['unknown','possible'].includes(series.style[key].status));
 if(!pending.length)return [];
 const assets=sampleMedia.filter(asset=>asset.subject.kind==='dice'&&asset.subject.sampleId===id);
 return '<tr><th scope="row">'+escape(series.title)+'</th><td>'+escape(assets.map(asset=>asset.id).join(', '))+'</td><td>'+pending.map(([key,label,vocabulary])=>escape(label+': '+valueText(series.style[key],vocabulary))).join('<br>')+'</td></tr>';
}).join('');
const gapList=items=>items.length?'<ul>'+items.map(item=>'<li>'+escape(item)+'</li>').join('')+'</ul>':'<p>Нет.</p>';
const gaps='<h2>Требует сверки</h2><p class="note">Только недостающие данные текущих образцов и вариантов конструктора. Референс не подтверждает складской экземпляр. Модели ниже пока имеют только представление формы и атлас шрифта.</p>'
 +'<h3>Точная геометрия · '+missingModels.length+'</h3>'+gapList(missingModels)
 +'<details><summary>Нет распознанного фото · '+missingPhotos.length+' вариантов</summary>'+gapList(missingPhotos)+'</details>'
 +'<details><summary>Нет распознанного видео · '+missingVideos.length+' вариантов</summary>'+gapList(missingVideos)+'</details>'
 +'<h3>Характеристики физических образцов</h3><div class="scroll"><table><thead><tr><th>Группа</th><th>Медиа</th><th>Неизвестно или возможно</th></tr></thead><tbody>'+unresolvedRows+'</tbody></table></div>';
const filterData=JSON.stringify(options.map(x=>({label:category[x.facet.kind]+' · '+x.title,ids:x.realMedia.map(y=>y.asset.id)}))).replace(/</g,'\\u003c');
const html='<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AbraxDice — инвентарь медиа</title><style> *{box-sizing:border-box}body{margin:0;background:#171717;color:#eee;font:15px/1.5 system-ui,sans-serif}main{max-width:1280px;margin:auto;padding:clamp(16px,3vw,48px)}h1{font-size:clamp(28px,4vw,48px);line-height:1.1}h2{margin-top:2rem}h3{font-size:1rem;margin:.25rem 0 .8rem}a{color:#e6bb77}button{font:inherit;color:inherit;background:#292929;border:1px solid #666;border-radius:6px;padding:.4rem .7rem;cursor:pointer}button:focus-visible,a:focus-visible{outline:2px solid #e6bb77;outline-offset:3px}.summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px}.summary div{background:#242424;padding:14px;border:1px solid #3b3b3b;border-radius:8px}.summary strong{display:block;font-size:1.9rem}.scroll{overflow:auto}table{border-collapse:collapse;min-width:680px;width:100%;font-variant-numeric:tabular-nums}th,td{text-align:left;padding:.55rem;border-bottom:1px solid #3a3a3a}thead{background:#292929}tbody th{font-weight:500}.mini,.swatch{width:32px;height:32px;object-fit:contain;display:inline-block;vertical-align:middle;border-radius:4px;background:var(--swatch,#292929);border:1px solid #666}.gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:14px}.gallery article{background:#242424;border:1px solid #444;border-radius:10px;overflow:hidden}.gallery article[hidden]{display:none}.gallery img,.gallery video{display:block;width:100%;aspect-ratio:1;object-fit:contain;background:#121212}.content{padding:14px}.content dl{margin:0}.content dl div{display:flex;gap:8px;justify-content:space-between;border-bottom:1px solid #444;padding:.3rem 0}.content dd{margin:0;text-align:right}.note,small{color:#bdbdbd}code{overflow-wrap:anywhere}.toolbar{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:1rem 0}summary{cursor:pointer} </style><main><h1>AbraxDice · Инвентарь медиа</h1><p>Данные из единого каталога. Наблюдение, возможный кандидат и неизвестное не равны подтверждённой конфигурации. Исходные фото и видео хранятся локально.</p><div class="summary"><div><strong>'+sampleMedia.filter(x=>x.kind==='photo').length+'</strong>Фото (включая 4 упаковки)</div><div><strong>'+sampleMedia.filter(x=>x.kind==='video').length+'</strong>Видео</div><div><strong>'+Object.keys(sampleSeries).length+'</strong>Групп образцов</div><div><strong>'+totals.authoredEngravings+'/'+totals.shapeFontCombinations+'</strong>Точных моделей формы + шрифта</div><div><strong>'+totals.orderableConfigurations+'</strong>Сочетаний конструктора</div></div><h2>Связь характеристик с медиа</h2><p class="note">Фото/видео — распознано или сообщено. Кандидаты — возможные совпадения. 3D — число точных геометрий с гравировкой, не отдельные модели каждой окраски.</p><div class="scroll"><table><thead><tr><th>Сущность</th><th>Вариант</th><th>Статус</th><th>Фото</th><th>Видео</th><th>Кандидаты</th><th>3D</th><th>Образцы</th></tr></thead><tbody>'+rows+'</tbody></table></div><h2>Карточки наборов</h2><div class="scroll"><table><thead><tr><th>Карточка</th><th>Фото</th><th>Видео</th><th>Типов</th><th>Точные 3D</th><th>Связь</th></tr></thead><tbody>'+setRows+'</tbody></table></div>'+gaps+'<h2 id="media">Медиаархив</h2><div class="toolbar"><button id="all" type="button">Все медиа</button><span id="status" role="status">Показано '+sampleMedia.length+'</span></div><div class="gallery">'+assetCards+'</div></main><script>const filters='+filterData+';const cards=[...document.querySelectorAll("article[data-id]")],status=document.querySelector("#status");function filter(row){const set=row?new Set(row.ids):null;for(const card of cards)card.hidden=!!set&&!set.has(card.dataset.id);status.textContent=(row?row.label+" · ":"")+"Показано "+cards.filter(c=>!c.hidden).length;document.querySelector("#media").scrollIntoView({block:"start"});}document.querySelectorAll("button[data-index]").forEach(b=>b.addEventListener("click",()=>filter(filters[Number(b.dataset.index)])));document.querySelector("#all").addEventListener("click",()=>filter(null));</script></html>';
const folder=resolve('public/photos/about-review');
mkdirSync(folder,{recursive:true});
writeFileSync(resolve(folder,'media-inventory.html'),html,'utf8');
console.log('Media inventory: '+resolve(folder,'media-inventory.html')+' · '+options.length+' options · '+sampleMedia.length+' media');
