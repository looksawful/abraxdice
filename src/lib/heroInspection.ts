import type { DiceType } from './catalog.ts';
import { canConfigureSet, createSetDraft, getReadyMadeSetAvailability, readSetAccent, readyMadeSets, type ReadyMadeSet, type SetConfiguration } from './setPrototype.ts';

/** Seed a new constructor draft without replacing an existing custom or cart draft. */
export function heroInspectionDraft(accent: string | null): SetConfiguration | null {
  const draft = createSetDraft();
  const style = readSetAccent(accent, draft);
  if (!style) return null;
  const seeded = { ...draft, style: { ...draft.style, ...style } };
  return canConfigureSet(seeded) ? seeded : null;
}

export function heroInspectionActions(configuration: SetConfiguration, die: DiceType, sets: readonly ReadyMadeSet[] = readyMadeSets) {
  const accent = configuration.style.bodyColor + ':' + configuration.style.numeralColor;
  const matching = sets.filter(set => set.dice.includes(die) && set.config.forms[die] === configuration.forms[die]
    && getReadyMadeSetAvailability(set) !== 'unavailable');
  const readySet = matching.find(set => set.config.style.bodyColor === configuration.style.bodyColor) ?? matching[0];
  return { build: '/constructor?heroAccent=' + encodeURIComponent(accent), readySet };
}
