import test from 'node:test';
import assert from 'node:assert/strict';
import { diceCatalog, createSetDraft, getOrderableShapes, canConfigureSet, readSetDraft, readyMadeSets, getReadyMadeSetAvailability } from '../src/lib/setPrototype.ts';

test('named shapes and policies are derived from the catalogue', () => {
  assert.equal(diceCatalog.d20.shapePolicy, 'fixed');
  assert.equal(diceCatalog.d20.defaultShape.id, 'icosahedron');
  assert.deepEqual(diceCatalog.d20.additionalShapes, []);
  assert.equal(diceCatalog.d6.shapePolicy, 'expandable');
  assert.equal(diceCatalog.d6.defaultShape.id, 'cube');
  assert.deepEqual(getOrderableShapes('d4').map(shape => shape.id), ['stela', 'crystal']);
  assert.equal(createSetDraft().forms.d8, 'octahedron');
  assert.ok(canConfigureSet(createSetDraft()));
});

test('legacy cart configuration migrates without changing selected shapes or common style', () => {
  const legacy = { color:'clear', font:'avqest', ink:'silver', filler:'moss', forms:{d4:'crystal',d6:'cube',d8:'standard',d10:'standard',d12:'standard',d20:'standard','d%':'standard'} };
  const migrated = readSetDraft(JSON.stringify(legacy));
  assert.deepEqual(migrated.style,{material:'resin',bodyColor:'clear',numeralFont:'avqest',numeralColor:'silver',filler:'moss'});
  assert.equal(migrated.forms.d4,'crystal');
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
    assert.deepEqual(getOrderableShapes('d4').map(shape => shape.id), ['stela']);
    assert.equal(canConfigureSet(configuration), false);
    assert.deepEqual(readSetDraft(JSON.stringify(configuration)), configuration);
  } finally { choice.orderAvailability = previous; }
});

test('ready-made configurations are immutable snapshots independent of a draft', () => {
  const ready = readyMadeSets[1];
  assert.ok(Object.isFrozen(ready.config.forms));
  assert.ok(Object.isFrozen(ready.config.style));
  const draft = createSetDraft();
  draft.forms.d4 = 'crystal';
  draft.style.bodyColor = 'blue';
  assert.equal(ready.config.forms.d4, 'stela');
  assert.equal(ready.config.style.bodyColor, 'green');
});
