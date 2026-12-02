import { createSetDraft, setForm, type SetConfiguration } from '../src/lib/setPrototype';
const set = createSetDraft();
setForm(set, 'd4', 'crystal');
setForm(set, 'd4', 'pyramid');
// @ts-expect-error Legacy D4 identifiers are not selectable.
setForm(set, 'd4', 'stela');
// @ts-expect-error A D4 form is not a D6 form.
setForm(set, 'd6', 'stela');
// @ts-expect-error All seven die types must be present.
const missing: SetConfiguration['forms'] = { d4: 'stela' };
// @ts-expect-error Per-die colors are not part of a set configuration.
const mixed: SetConfiguration = { ...set, colors: { d4: 'red', d6: 'blue' } };
void missing; void mixed;

import type { Dice, DiceShape } from '../src/lib/setPrototype';
const d20Shape: DiceShape<'d20'> = 'icosahedron';
// @ts-expect-error D20 has no alternative geometry.
const impossible: Dice = { diceType: 'd20', shape: 'crystal' };
// @ts-expect-error An icosahedron is not a D4 shape.
setForm(set, 'd4', 'icosahedron');
// @ts-expect-error Transparency is not a separate set style parameter.
const withTransparency: SetConfiguration['style'] = { ...set.style, transparency: true };
void d20Shape; void impossible; void withTransparency;
