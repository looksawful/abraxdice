'use client';
import type { Ref, ReactNode } from 'react';
import GrainientAtmosphere from './GrainientAtmosphere';
import DiceLoader from './DiceLoader';
import type { DiceType } from '@/lib/catalog';
import { getDiceShapes, type SetConfiguration } from '@/lib/setPrototype';
import { inspectDetails } from '@/content/constructor';
import { stages, sceneCopy, constructorCopy } from '@/content/constructor';

const copy = { ...sceneCopy, screen: constructorCopy.legacyTitle,
  colorLabel: stages[0].label, colorQuestion: stages[0].question,
  shapeLabel: stages[1].label, shapeQuestion: stages[1].question,
  fontLabel: stages[2].label, fontQuestion: stages[2].question,
  inkLabel: stages[3].label, inkQuestion: stages[3].question,
  fillerLabel: stages[4].label, fillerQuestion: stages[4].question,
};
export default function ConstructorScene({ rootRef, inspectedDie, configuration, inspectorContent, inspectorPreview, loading = false }: {loading?: boolean; rootRef?: Ref<HTMLDivElement>; inspectedDie: DiceType | null; configuration: SetConfiguration; inspectorContent?: ReactNode; inspectorPreview?: ReactNode}) {
 const details = inspectedDie ? inspectDetails[inspectedDie] : null;
 const title = inspectedDie === 'd4' ? copy.d4TitlePrefix + getDiceShapes('d4').find(form => form.id === configuration.forms.d4)?.name : details?.title;
  return <div ref={rootRef} className="constructor-scene">
<div className="constructor-scroll"><div className="scroll-track">
<div className="scroll-stop" aria-hidden="true"></div><div className="scroll-stop" aria-hidden="true"></div><div className="scroll-stop" id="numerals" aria-hidden="true"></div><div className="scroll-stop" id="ink" aria-hidden="true"></div><div className="scroll-stop" id="filler" aria-hidden="true"></div>
<div className="screen constructor-atmosphere" data-body="red" data-stage="color" aria-label={copy.screen}>
<GrainientAtmosphere />
<svg width="0" height="0" aria-hidden="true" style={{"position":"absolute"}}><defs>
<filter id="source-opacity" x="-150%" y="-150%" width="400%" height="400%" colorInterpolationFilters="sRGB"><feComponentTransfer><feFuncA type="linear" slope="4.3" /></feComponentTransfer></filter>

</defs></svg>
<div className="star-stack upper" aria-hidden="true" hidden></div>
<div className="star-stack lower" aria-hidden="true" hidden></div>
<h2 className="question" id="question"><span className="color-question">{copy.colorQuestion}</span><span className="shape-question" aria-hidden="true">{copy.shapeQuestion}</span><span className="font-question" aria-hidden="true">{copy.fontQuestion}</span><span className="ink-question" aria-hidden="true">{copy.inkQuestion}</span><span className="filler-question" aria-hidden="true">{copy.fillerQuestion}</span><span className="inspect-heading" hidden><b data-inspect-title="">{title}</b><button type="button" aria-label={copy.inspectClose} data-inspect-close="">×</button></span></h2>
<nav className="desktop-steps" aria-label={copy.steps}>
 <button type="button" data-stage-target="0" aria-current="step">{copy.colorLabel}</button>
 <button type="button" data-stage-target="1">{copy.shapeLabel}</button>
 <button type="button" data-stage-target="2">{copy.fontLabel}</button>
 <button type="button" data-stage-target="3">{copy.inkLabel}</button>
 <button type="button" data-stage-target="4">{copy.fillerLabel}</button>
</nav>
<nav className="trajectory-controls" aria-label="Варианты траектории (отладка)" hidden inert aria-hidden="true"></nav>
<div className="scene-viewport">
<section className="scene" aria-busy="true" aria-label={copy.sceneGroup}>
{loading && <DiceLoader active scope="page" label={constructorCopy.loading} />}
<svg className="dice-lines" viewBox="60.8976 91.2563 214 214" aria-hidden="true" style={{"display":"none"}}>
<ellipse cx="132.119" cy="184.01" rx="88.8333" ry="0.42" transform="rotate(-68.2874 132.119 184.01)" fill="#D9D9D9" />
<ellipse cx="156.729" cy="161.402" rx="88.8332" ry="0.42" transform="rotate(-16.8588 156.729 161.402)" fill="#D9D9D9" />
<ellipse cx="189.749" cy="166.545" rx="88.8333" ry="0.42" transform="rotate(34.5697 189.749 166.545)" fill="#D9D9D9" />
<ellipse cx="206.314" cy="195.568" rx="88.8333" ry="0.42" transform="rotate(85.9983 206.314 195.568)" fill="#D9D9D9" />
<ellipse cx="193.951" cy="226.615" rx="88.8333" ry="0.42" transform="rotate(137.427 193.951 226.615)" fill="#D9D9D9" />
<ellipse cx="161.969" cy="236.308" rx="88.8333" ry="0.42" transform="rotate(-171.145 161.969 236.308)" fill="#D9D9D9" />
<ellipse cx="134.452" cy="217.346" rx="88.8333" ry="0.42" transform="rotate(-119.716 134.452 217.346)" fill="#D9D9D9" />
</svg>
<div className="shape-scroll" role="group" aria-label={copy.shapeGallery} inert aria-hidden="true" tabIndex={0}><span aria-hidden="true"></span><span aria-hidden="true"></span></div>
<div className="shape-scroll font-scroll" role="group" aria-label={copy.fontGallery} inert aria-hidden="true" tabIndex={0}></div>
<div className="numeral-hero-drag" hidden aria-hidden="true"></div><div className="grab-hit" hidden aria-hidden="true"></div>
</section>
{inspectorPreview}
<div className="shape-pagination" role="group" aria-label="D4" hidden>
 <button type="button" aria-label={copy.crystalLabel} aria-pressed="true" data-form-index="0"></button>
 <button type="button" aria-label={copy.pyramidLabel} aria-pressed="false" data-form-index="1"></button>
</div>
</div>
<div className="picker-viewport">
<section className="color-panel" aria-labelledby="question"><div className="colors picker-track" role="listbox" aria-label={copy.colorPicker} aria-orientation="horizontal" tabIndex={0}></div></section>
<section className="color-panel shape-panel" aria-labelledby="question" inert aria-hidden="true"><div className="shape-options picker-track" role="listbox" aria-label={copy.shapePicker} aria-orientation="horizontal" tabIndex={0}></div></section>
<section className="color-panel font-panel" aria-labelledby="question" inert aria-hidden="true">
<div className="font-options picker-track" role="listbox" aria-label={copy.fontPicker} aria-orientation="horizontal" tabIndex={0}></div>
</section>
<section className="color-panel ink-panel" aria-labelledby="question" inert aria-hidden="true">
<div className="ink-options picker-track" role="listbox" aria-label={copy.inkLabel} aria-orientation="horizontal" tabIndex={0}></div>
</section>
<section className="color-panel filler-panel" aria-labelledby="question" inert aria-hidden="true">
<div className="filler-options picker-track" data-layout="carousel" role="listbox" aria-label={copy.fillerPicker} aria-orientation="horizontal" tabIndex={0}></div>
</section>
<div className="inspect-info" hidden aria-live="polite">
 <div><p data-inspect-description="">{details?.description}</p>{inspectorContent}</div>
</div>
</div>
<dialog className="font-inspect" aria-labelledby="font-inspect-title">
 <header><h2 id="font-inspect-title"></h2><button type="button" aria-label={copy.fontClose} data-font-inspect-close="" autoFocus>×</button></header>
 <img alt={copy.fontDigits} draggable="false" />
</dialog>
<details className="motion-debug" hidden>
 <summary>Motion diagnostics</summary>
 <label>Color ↔ Shape (ms)<input type="number" min="200" max="5000" step="50" data-motion-duration="0" /></label>
 <label>Shape ↔ Font (ms)<input type="number" min="200" max="5000" step="50" data-motion-duration="1" /></label>
 <label>Ink ↔ Filler (ms)<input type="number" min="200" max="5000" step="50" data-motion-duration="3" /></label>
 <label>Curve<select data-motion-ease=""><option value="quintic">Quintic</option><option value="sine">Sine</option></select></label>
 <label>Playback rate<input type="range" min=".25" max="2" step=".25" defaultValue="1" data-motion-rate="" /></label>
 <button type="button" data-motion-pause="">Pause</button> <button type="button" data-motion-step="">+1 frame</button>
 <label>Canvas progress<input type="range" min="0" max="4" step=".001" defaultValue="0" data-motion-seek="" /></label>
 <output data-motion-stats=""></output>
 <svg viewBox="0 0 300 48" aria-label="Velocity and acceleration over time"><path d="M0 24H300" stroke="currentColor" opacity=".3" /><polyline data-motion-velocity="" fill="none" stroke="#77b8ef" /><polyline data-motion-acceleration="" fill="none" stroke="#c79b61" /></svg>
 <small>Blue: velocity · Gold: acceleration</small>
</details>
</div>
</div></div>
  </div>;
}
