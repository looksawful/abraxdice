import { createSetDraft, setForm, type SetDraft } from '../src/lib/setPrototype';
const set = createSetDraft();
setForm(set, 'd4', 'crystal');
// @ts-expect-error A D4 form is not a D6 form.
setForm(set, 'd6', 'stela');
// @ts-expect-error All seven die types must be present.
const missing: SetDraft['forms'] = { d4: 'stela' };
// @ts-expect-error Per-die colors are not part of a set configuration.
const mixed: SetDraft = { ...set, colors: { d4: 'red', d6: 'blue' } };
void missing; void mixed;
