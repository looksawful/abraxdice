import { addSetItem, readSetCart } from '../src/lib/setCart.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { diceCatalog, createSetDraft, getOrderableShapes, canConfigureSet, readSetDraft, readyMadeSets, getReadyMadeSetAvailability, getSetModel, setForm, bodyColors, numeralColors, fillers, priceForSet, describeSet, fillerPreviewImage, setModelPath, setModelUrl } from '../src/lib/setPrototype.ts';

test('named shapes and policies are derived from the catalogue', () => {
  assert.equal(diceCatalog.d20.shapePolicy, 'fixed');
  assert.equal(diceCatalog.d20.defaultShape.id, 'icosahedron');
  assert.deepEqual(diceCatalog.d20.additionalShapes, []);
  assert.equal(diceCatalog.d6.shapePolicy, 'expandable');
  assert.equal(diceCatalog.d6.defaultShape.id, 'cube');
  assert.deepEqual(getOrderableShapes('d4').map(shape => shape.id), ['crystal', 'pyramid']);
  assert.equal(createSetDraft().forms.d8, 'octahedron');
  assert.ok(canConfigureSet(createSetDraft()));
});

test('legacy cart configuration migrates without changing selected shapes or common style', () => {
  const legacy = { color:'clear', font:'avqest', ink:'silver', filler:'moss', forms:{d4:'crystal',d6:'cube',d8:'standard',d10:'standard',d12:'standard',d20:'standard','d%':'standard'} };
  const migrated = readSetDraft(JSON.stringify(legacy));
  assert.deepEqual(migrated.style,{material:'resin',bodyColor:'clear',numeralFont:'avqest',numeralColor:'silver',filler:'moss'});
  assert.equal(migrated.forms.d4,'pyramid');
  assert.equal(migrated.forms.d20,'icosahedron');
  assert.equal(migrated.forms['d%'],'pentagonal-trapezohedron');
  assert.deepEqual(readSetDraft(JSON.stringify(migrated)),migrated);
});

test('ready-made stock is separate from manufacturing availability', () => {
  const example = readyMadeSets[0];
  assert.equal(getReadyMadeSetAvailability(example),'unknown');
  assert.equal(getReadyMadeSetAvailability({...example,stockQuantity:0}),'unavailable');
  assert.equal(getReadyMadeSetAvailability({...example,stockQuantity:3}),'available');
  assert.ok(canConfigureSet(example.config));
});
test('unavailable forms remain readable in old configurations but cannot be ordered', () => {
  const choice = diceCatalog.d4.additionalShapes[0];
  const configuration = createSetDraft();
  configuration.forms.d4 = choice.id;
  const previous = choice.orderAvailability;
  try {
    choice.orderAvailability = 'unavailable';
    assert.deepEqual(getOrderableShapes('d4').map(shape => shape.id), ['crystal']);
    assert.equal(canConfigureSet(configuration), false);
    assert.deepEqual(readSetDraft(JSON.stringify(configuration)), configuration);
  } finally { choice.orderAvailability = previous; }
});

test('ready-made configurations are immutable snapshots independent of a draft', () => {
  const ready = readyMadeSets[1];
  assert.ok(Object.isFrozen(ready.config.forms));
  assert.ok(Object.isFrozen(ready.config.style));
  const draft = createSetDraft();
  draft.forms.d4 = 'pyramid';
  draft.style.bodyColor = 'blue';
  assert.equal(ready.config.forms.d4, 'crystal');
  assert.equal(ready.config.style.bodyColor, 'green');
});


test('Crystal and Pyramid keep the approved D4 model identities across serialization', () => {
  const draft = createSetDraft();
  assert.equal(draft.schemaVersion, 2);
  assert.deepEqual(getOrderableShapes('d4').map(({id, name}) => [id, name]), [['crystal', 'Кристалл'], ['pyramid', 'Стела']]);
  assert.equal(draft.forms.d4, 'crystal');
  assert.equal(getSetModel('d4', draft), 'd4-1');
  const pyramid = setForm(draft, 'd4', 'pyramid');
  assert.equal(getSetModel('d4', pyramid), 'd4-3');
  for (const configuration of [draft, pyramid]) {
    assert.deepEqual(readSetDraft(JSON.stringify(configuration)), configuration);
    const cart = addSetItem([], configuration, 'one');
    assert.deepEqual(readSetCart(JSON.stringify(cart)), cart);
  }
  assert.equal(readyMadeSets[0].config.forms.d4, 'crystal');
  assert.equal(getSetModel('d4', readyMadeSets[0].config), 'd4-1');
});
test('unversioned D4 IDs migrate once without changing the saved model', () => {
  const { schemaVersion, ...unversioned } = createSetDraft();
  const flatStyle = { color:'red', font:'nova-flat', ink:'gold', filler:'none' };
  const oldForms = { d4:'stela', d6:'cube', d8:'standard', d10:'standard', d12:'standard', d20:'standard', 'd%':'standard' };
  for (const [oldShape, newShape, model, oldIndex] of [['stela','crystal','d4-1',0],['crystal','pyramid','d4-3',1]]) {
    for (const saved of [
      { ...unversioned, forms: { ...unversioned.forms, d4: oldShape } },
      { ...flatStyle, forms: { ...oldForms, d4: oldShape } },
      { ...flatStyle, d4Variant: oldIndex },
    ]) {
      const restored = readSetDraft(JSON.stringify(saved));
      assert.equal(restored.schemaVersion, 2);
      assert.equal(restored.forms.d4, newShape);
      assert.equal(getSetModel('d4', restored), model);
      assert.deepEqual(readSetDraft(JSON.stringify(restored)), restored);
      const cart = readSetCart(JSON.stringify([{ id:'legacy', quantity:3, config:saved }]));
      assert.deepEqual(cart, [{ id:'legacy', quantity:3, config:restored }]);
      assert.deepEqual(readSetCart(JSON.stringify(cart)), cart);
    }
  }
  const current = createSetDraft();
  assert.equal(readSetDraft(JSON.stringify({ ...current, schemaVersion:999 })), null);
  assert.equal(readSetDraft(JSON.stringify({ ...current, forms:{ ...current.forms, d4:'stela' } })), null);
  assert.equal(readSetDraft(JSON.stringify({ ...unversioned, forms:{ ...unversioned.forms, d4:'pyramid' } })), null);
});


test('confirmed material options round trip as stable configurations',()=>{
 const bodyIds=bodyColors.map(c=>c.id);
 for(const id of ['red','blue','green','purple','black','amber','clear','water-blue','water-turquoise','yellow','brown','warm-red'])assert.ok(bodyIds.includes(id),id);
 assert.equal(new Set(bodyIds).size,bodyIds.length);
 assert.deepEqual(numeralColors.map(c=>c.id),['gold','silver','white','black']);
 const choices=['glitter-red','glitter-green','glitter-rainbow','glitter-clear'];
 for(const id of choices)assert.ok(fillers.some(f=>f.id===id),id);
 for(const color of bodyColors)for(const ink of numeralColors)for(const filler of ['none','glitter',...choices]){
  const draft=createSetDraft();
  Object.assign(draft.style,{bodyColor:color.id,numeralColor:ink.id,filler});
  assert.deepEqual(readSetDraft(JSON.stringify(draft)),draft);
  assert.ok(describeSet(draft).includes(ink.name));
  assert.equal(priceForSet(draft),140000);
 }
});


test('every filler including the four glitter colors has a valid local preview image',()=>{
 for(const item of fillers){
  const asset=readFileSync(new URL('../public'+fillerPreviewImage(item.id),import.meta.url));
  assert.equal(asset.toString('ascii',8,12),'WEBP',item.id);
 }
});

import { availableBodyColors, availableFillers, getDiceShapes, getEngravedSetModel, numeralFonts, twoToneSecondary } from '../src/lib/setPrototype.ts';

test('catalog body colors and distinct two-tone presets are orderable and survive draft/cart round trips',()=> {
 const approved=['amber','black','blue','brown','clear','green','purple','red','red-green','red-green-dark','red-white','warm-red','water-blue','water-turquoise','yellow','yellow-green'];
 assert.deepEqual(availableBodyColors.map(c=>c.id).sort(),approved);
 for(const id of approved){
  const draft=createSetDraft();draft.style.bodyColor=id;
  assert.equal(canConfigureSet(draft),true,id);
  assert.deepEqual(readSetDraft(JSON.stringify(draft)),draft);
  assert.deepEqual(readSetCart(JSON.stringify([{id:'old',config:draft,quantity:1}]))[0].config,draft);
 }
});

test('only distinct pigment pairs have a two-tone swatch and warning metadata', () => {
  assert.deepEqual(Object.keys(twoToneSecondary).sort(), ['red-green','red-green-dark','red-white','yellow-green']);
  for(const color of availableBodyColors) {
    assert.equal(color.previewSwatch.includes('linear-gradient'), Boolean(twoToneSecondary[color.id]));
    if(twoToneSecondary[color.id]) assert.match(color.previewSwatch, /50%.*50%/);
  }
});

test('only approved fillers are offered while retired configurations remain readable', () => {
  assert.deepEqual(availableFillers.map(filler => filler.id), ['none', 'foil']);
  assert.equal(fillers.find(filler => filler.id === 'glow').name, 'Люминофор');
  const unavailable = createSetDraft();
  unavailable.style.filler = 'glow';
  assert.equal(canConfigureSet(unavailable), false);
  for (const { id } of fillers) {
    const draft = createSetDraft();
    draft.style.filler = id;
    assert.equal(readSetDraft(JSON.stringify(draft))?.style.filler, id);
  }
});

test('engraved assets resolve by physical form and the exact selected font',()=>{
 const missing=[];
 const assets=new Set();
 const suffix={'nova-flat':'NOVAFLAT',avqest:'AVQEST','renata-cat':'RC',gothica:'GOTHIC'};
 for(const die of Object.keys(diceCatalog))for(const {id:form} of getDiceShapes(die))for(const {id:font} of numeralFonts){
  const asset=getEngravedSetModel(die,form,font);
  if(!asset){missing.push([die,form,font]);continue}
  assert.equal(assets.has(asset),false,asset);
  assets.add(asset);
  const assetUrl = new URL(setModelUrl(asset, '/abraxdice'), 'https://example.test');
  assert.equal(assetUrl.pathname, '/abraxdice' + setModelPath(asset));
  assert.equal(assetUrl.searchParams.get('v'), '3');
  const bytes=readFileSync(new URL('../public'+setModelPath(asset),import.meta.url));
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  const json=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  assert.ok(json.scenes[0].extras?.castPlanes?.length, asset);
  const mesh=json.meshes[0];
  assert.ok(mesh.name.toUpperCase().includes(suffix[font]),`${asset}: ${mesh.name}`);
  assert.ok(mesh.primitives.some(primitive=>json.materials[primitive.material].name.startsWith('Engraving')),asset);
 }
 assert.equal(assets.size,28);
 assert.deepEqual(missing,[
  ['d4','crystal','renata-cat'],['d4','pyramid','nova-flat'],
  ['d4','pyramid','avqest'],['d4','pyramid','gothica'],
 ]);
});
