'use client';
import type { DiceType } from '@/lib/catalog';
import { stages, constructorCopy, sceneCopy, inspectDetails } from '@/content/constructor';
import { useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CubeIcon } from '@heroicons/react/24/outline';
import { useRouter, useSearchParams } from 'next/navigation';
import { SET_ACCENT_KEY, SET_DRAFT_KEY, availableBodyColors, twoToneSecondary, canConfigureSet, cloneSet, createRandomSet, createSetDraft, formatSetPrice, priceForSet, readSetDraft, readyMadeSets, getOrderableShapes, materials, numeralColors, numeralFonts, availableFillers, type SetConfiguration, type SetStyle } from '@/lib/setPrototype';
import { heroInspectionDraft } from '@/lib/heroInspection';
import { useCart } from './CartState';
import { ConstructorSidebarAction } from './SiteNavigation';
import ConstructorScene from './ConstructorScene';
import InspectorMedia, { InspectorStaticMedia } from './InspectorMedia';
import { mountConstructor } from './constructor-scene';

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
const oldSteps = [0, 0, 1, 2, 4];
function initialStage(params: URLSearchParams) {
  const stage = Number(params.get('stage'));
  if (Number.isInteger(stage) && stage >= 1 && stage <= 5) return stage - 1;
  return oldSteps[Number(params.get('step'))] ?? 0;
}
export default function DiceSetConstructor() {
  const params = useSearchParams();
  const editId = params.get('edit'), presetId = params.get('preset');
  const heroDraft = !editId && !presetId ? heroInspectionDraft(params.get('heroAccent')) : null;
  const draftKey = editId ? 'edit:'+editId : presetId ? 'preset:'+presetId : heroDraft ? 'hero:'+heroDraft.style.bodyColor+':'+heroDraft.style.numeralColor : params.get('random') === '1' ? 'random' : 'create';
  return <ConstructorExperience key={draftKey} editId={editId} presetId={presetId} draftKey={draftKey} startStage={initialStage(new URLSearchParams(params.toString()))} heroDraft={heroDraft} />;
}

function ConstructorExperience({ editId, presetId, draftKey, startStage, heroDraft }: {editId: string|null; presetId: string|null; draftKey: string; startStage: number; heroDraft: SetConfiguration | null}) {
  const cart = useCart(), router = useRouter();
  const sidebarAction = useContext(ConstructorSidebarAction);
  const storageKey = SET_DRAFT_KEY+':'+draftKey;
  const sceneHost = useRef<HTMLDivElement>(null);
  const controller = useRef<ReturnType<typeof mountConstructor> | null>(null);
  const current = useRef(createSetDraft()), currentStage = useRef(startStage);
  const [draft,setDraft] = useState(current.current), [stage,setStage] = useState(startStage);
  const [inspection,setInspection] = useState<{ die: DiceType | null; mediaFirst: boolean }>({die:null,mediaFirst:false});
  const inspectedDie=inspection.die;
  const [loaded,setLoaded] = useState(false), [ready,setReady] = useState(false), [error,setError] = useState('');
  useEffect(()=>{
    if(!cart.ready || loaded)return;
    const item = editId ? cart.items.find(item=>item.id===editId) : undefined;
    const product = presetId ? readyMadeSets.find(item=>item.id===presetId) : undefined;
    let saved = null;
    try{saved=readSetDraft(sessionStorage.getItem(storageKey))}catch{}
    current.current=cloneSet(saved??item?.config??(product?.config??heroDraft??(draftKey==='random'?createRandomSet():createSetDraft())));
    setDraft(current.current);
    setError(editId&&!item?constructorCopy.missingCartSet:presetId&&!product?constructorCopy.missingProduct:'');
    setLoaded(true);
  },[cart.ready,cart.items,loaded,editId,presetId,storageKey,heroDraft]);
  useEffect(()=>{
    if(!loaded||!sceneHost.current)return;
    const scene=mountConstructor(sceneHost.current,basePath,()=>current.current,currentStage.current,(next: SetConfiguration,nextStage: number)=>{
      current.current=next;
      setDraft(next);setStage(nextStage);setReady(true);
      if(!error){
        try{sessionStorage.setItem(storageKey,JSON.stringify(next))}catch{}
        document.documentElement.dataset.setColor=next.style.bodyColor;
        document.documentElement.dataset.setInk=next.style.numeralColor;
        try{localStorage.setItem(SET_ACCENT_KEY,next.style.bodyColor+':'+next.style.numeralColor)}catch{}
      }
      if(nextStage!==currentStage.current){
        currentStage.current=nextStage;
        const url=new URL(location.href);
        url.searchParams.set('stage',String(nextStage+1));
        if(url.searchParams.has('step'))url.searchParams.set('step',String([1,2,3,3,4][nextStage]));
        window.history.replaceState(window.history.state,'',url);
      }
    }, (die: DiceType | null,mediaFirst: boolean)=>setInspection(previous=>previous.die===die&&previous.mediaFirst===mediaFirst?previous:{die,mediaFirst}));
    controller.current=scene;
    return()=>{controller.current=null;scene.dispose()};
  },[loaded,error,storageKey]);
  const navigate=(index:number)=>controller.current?.goToStage(index);
  const randomize=()=>controller.current?.applyConfiguration(createRandomSet(draft.style.bodyColor),currentStage.current);
  const changeStyle=<K extends keyof SetStyle,>(key: K, value: SetStyle[K])=>{
    const config=current.current;
    controller.current?.applyConfiguration({...config,style:{...config.style,[key]:value}});
  };
  const changeD4=(shape: SetConfiguration['forms']['d4'])=>{
    const config=current.current;
    controller.current?.applyConfiguration({...config,forms:{...config.forms,d4:shape}});
  };
  const finishing=useRef(false);
  const [submitted,setSubmitted]=useState(false);
  const canFinish=ready&&cart.ready&&!error&&canConfigureSet(draft)&&!submitted;
  const finish=()=>{
    if(finishing.current||!ready||!cart.ready||error||!canConfigureSet(current.current))return;
    finishing.current=true;
    if(editId&&!cart.edit(editId,current.current)){finishing.current=false;setError(constructorCopy.editError);return}
    if(!editId)cart.add(current.current);
    setSubmitted(true);
    try{sessionStorage.removeItem(storageKey)}catch{}
    router.push('/cart');
  };
  return <section className="constructor-experience" data-dice-set-constructor data-inspecting={inspectedDie || undefined} data-step={stage+1} data-ready={ready} data-color={draft.style.bodyColor}>
    <h1 className="constructor-sr-only">{constructorCopy.title}</h1>
    {!editId && sidebarAction && createPortal(
      <button type="button" className="sidebar-random constructor-random" aria-label={constructorCopy.randomSet}
        title={constructorCopy.randomSet} disabled={!ready || Boolean(error)} onClick={randomize}>
        <CubeIcon className="icon" aria-hidden="true" /><span>{constructorCopy.randomSet}</span>
      </button>, sidebarAction)}
    <ConstructorScene rootRef={sceneHost} inspectedDie={inspectedDie}
      inspectorPreview={inspectedDie&&inspection.mediaFirst&&<InspectorStaticMedia key={inspectedDie+':'+draft.forms[inspectedDie]} configuration={draft} diceType={inspectedDie} />}
      inspectorContent={inspectedDie && <>
        <InspectorMedia layout="photo-reel" key={inspectedDie+':'+draft.forms[inspectedDie]} configuration={draft} diceType={inspectedDie} description={inspectDetails[inspectedDie].description} />
        <div className="inspect-controls">
        <div className="inspect-interactive inspect-purchase cluster">
          <strong aria-live="polite">{formatSetPrice(priceForSet(draft), true)} / набор</strong>
          <button type="button" className="button button-black" disabled={!canFinish} onClick={finish}>{editId?constructorCopy.save:constructorCopy.buy}</button>
        </div>
        <details className="inspect-interactive inspect-settings">
          <summary>{constructorCopy.inspectorSettings}</summary>
          <div className="grid inspect-settings-grid">
            <InspectorSelect name="bodyColor" label={stages[0].label} value={draft.style.bodyColor} options={availableBodyColors} onChange={value=>changeStyle('bodyColor',value)} />
            {inspectedDie==='d4'&&<InspectorSelect name="shape" label={stages[1].label} value={draft.forms.d4} options={getOrderableShapes('d4')} onChange={changeD4} />}
            <InspectorSelect name="numeralFont" label={stages[2].label} value={draft.style.numeralFont} options={numeralFonts} onChange={value=>changeStyle('numeralFont',value)} />
            <InspectorSelect name="numeralColor" label={stages[3].label} value={draft.style.numeralColor} options={numeralColors} onChange={value=>changeStyle('numeralColor',value)} />
            <InspectorSelect name="filler" label={stages[4].label} value={draft.style.filler} options={availableFillers} onChange={value=>changeStyle('filler',value)} />
          </div>
          <small>{constructorCopy.inspectorSetStyle} · {materials[0].name}</small>
          {twoToneSecondary[draft.style.bodyColor] && <small className="constructor-color-note">{constructorCopy.twoToneNote}</small>}
        </details>
        </div>
      </>} />
    <div className="constructor-purchase" hidden={Boolean(inspectedDie)}>
      <button className="constructor-back" type="button" onClick={()=>navigate(stage-1)} disabled={!ready||stage===0} aria-label={constructorCopy.previousStage}>{constructorCopy.back}</button>
      <div className="constructor-stage-summary">
        <p>{stages[stage].question}</p>
      </div>
      <button type="button" className="button button-fill" data-edit-action={editId && stage===4 ? "" : undefined} disabled={stage===4?!canFinish:!ready||Boolean(error)} onClick={()=>stage===4?finish():navigate(stage+1)}>{stage===4?(editId?constructorCopy.save:constructorCopy.buy):constructorCopy.next}</button>
      <div className="constructor-step-progress" role="progressbar" aria-label={sceneCopy.steps}
        aria-valuemin={1} aria-valuemax={stages.length} aria-valuenow={stage+1} aria-valuetext={stages[stage].label}>
        {stages.map(({id},index)=><span key={id} aria-hidden="true" data-current={stage===index}/>)}
      </div>
      <strong className="constructor-sr-only" aria-live="polite">{formatSetPrice(priceForSet(draft), true)}</strong>
      {twoToneSecondary[draft.style.bodyColor] && (stage===0 || stage===4) && <small className="constructor-color-note" role="status">{constructorCopy.twoToneNote}</small>}
      {!availableBodyColors.some(color=>color.id===draft.style.bodyColor)&&<p role="status">{constructorCopy.unavailableColor}</p>}
      {!availableFillers.some(filler=>filler.id===draft.style.filler)&&<p role="status">{constructorCopy.unavailableFiller}</p>}
      {error&&<p role="alert">{error}</p>}
    </div>
  </section>;
}

function InspectorSelect<T extends string>({name,label,value,options,onChange}: {
  name: string; label: string; value: T; options: readonly {id:T; name:string}[]; onChange: (value:T)=>void;
}) {
  return <label className="inspect-setting">
    <span>{label}</span>
    <select name={name} value={value} onChange={event=>{
      const option=options.find(option=>option.id===event.currentTarget.value);
      if(option)onChange(option.id);
    }}>
      {!options.some(option=>option.id===value)&&<option value={value} disabled>{constructorCopy.inspectorUnavailable}</option>}
      {options.map(option=><option key={option.id} value={option.id}>{option.name}</option>)}
    </select>
  </label>;
}
