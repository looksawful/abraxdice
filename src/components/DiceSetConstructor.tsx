'use client';
import Link from 'next/link';
import { stages, constructorCopy } from '@/content/constructor';
import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { SET_ACCENT_KEY, SET_DRAFT_KEY, availableBodyColors, canConfigureSet, cloneSet, createSetDraft, formatSetPrice, priceForSet, readSetDraft, readyMadeSets, getDiceShapes, numeralColors, numeralFonts, availableFillers, type SetConfiguration } from '@/lib/setPrototype';
import { useCart } from './CartState';
import ConstructorScene from './ConstructorScene';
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
  const draftKey = editId ? 'edit:'+editId : presetId ? 'preset:'+presetId : 'create';
  return <ConstructorExperience key={draftKey} editId={editId} presetId={presetId} draftKey={draftKey} startStage={initialStage(new URLSearchParams(params.toString()))} />;
}

function ConstructorExperience({ editId, presetId, draftKey, startStage }: {editId: string|null; presetId: string|null; draftKey: string; startStage: number}) {
  const cart = useCart(), router = useRouter();
  const storageKey = SET_DRAFT_KEY+':'+draftKey;
  const sceneHost = useRef<HTMLDivElement>(null);
  const controller = useRef<ReturnType<typeof mountConstructor> | null>(null);
  const current = useRef(createSetDraft()), currentStage = useRef(startStage);
  const [draft,setDraft] = useState(current.current), [stage,setStage] = useState(startStage);
  const [loaded,setLoaded] = useState(false), [ready,setReady] = useState(false), [error,setError] = useState('');
  useEffect(()=>{
    if(!cart.ready || loaded)return;
    const item = editId ? cart.items.find(item=>item.id===editId) : undefined;
    const product = presetId ? readyMadeSets.find(item=>item.id===presetId) : undefined;
    let saved = null;
    try{saved=readSetDraft(sessionStorage.getItem(storageKey))}catch{}
    current.current=cloneSet(saved??item?.config??product?.config??createSetDraft());
    setDraft(current.current);
    setError(editId&&!item?constructorCopy.missingCartSet:presetId&&!product?constructorCopy.missingProduct:'');
    setLoaded(true);
  },[cart.ready,cart.items,loaded,editId,presetId,storageKey]);
  useEffect(()=>{
    if(!loaded||!sceneHost.current)return;
    const scene=mountConstructor(sceneHost.current,basePath,()=>current.current,currentStage.current,(next,nextStage)=>{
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
    });
    controller.current=scene;
    return()=>{controller.current=null;scene.dispose()};
  },[loaded,error,storageKey]);
  const navigate=(index:number)=>controller.current?.goToStage(index);
  const randomize=()=>{
    const pick=<T,>(choices: readonly T[]): T=>choices[Math.floor(Math.random()*choices.length)];
    const config=createSetDraft();
    config.forms.d4=pick(getDiceShapes("d4")).id;
    config.style.bodyColor=pick(availableBodyColors.filter(color=>color.id!==draft.style.bodyColor)).id;
    config.style.numeralFont=pick(numeralFonts).id;
    config.style.numeralColor=pick(numeralColors).id;
    config.style.filler=pick(availableFillers).id;
    controller.current?.applyConfiguration(config,4);
  };
  const finish=()=>{
    if(!ready||!cart.ready||error||!canConfigureSet(current.current))return;
    if(editId&&!cart.edit(editId,current.current)){setError(constructorCopy.editError);return}
    if(!editId)cart.add(current.current);
    try{sessionStorage.removeItem(storageKey)}catch{}
    router.push('/cart');
  };
  return <section className="constructor-experience" data-dice-set-constructor data-step={stage+1} data-ready={ready} data-color={draft.style.bodyColor}>
    <h1 className="constructor-sr-only">{constructorCopy.title}</h1>
    <ConstructorScene rootRef={sceneHost} />
    <div className="constructor-purchase">
      <span className="constructor-stage-label">{stage+1} / 5 · {stages[stage].label}</span>
      <details className="constructor-help"><summary aria-label={constructorCopy.helpLabel}>?</summary><div><strong>{constructorCopy.helpTitle}</strong><p>{constructorCopy.helpText}</p><Link href="/contacts">{constructorCopy.contact}</Link></div></details>
      <strong className="constructor-price" aria-live="polite">{formatSetPrice(priceForSet(draft))}</strong>
      <button className="constructor-back" type="button" onClick={()=>navigate(stage-1)} disabled={!ready||stage===0} aria-hidden={stage===0} aria-label={constructorCopy.previousStage}>{constructorCopy.back}</button>
      {stage===4&&!editId&&<button type="button" className="button button-secondary constructor-random" disabled={!ready||Boolean(error)} onClick={randomize}>{constructorCopy.randomSet}</button>}
      <button type="button" className="button button-fill" disabled={!ready||Boolean(error)||!canConfigureSet(draft)} onClick={()=>stage===4?finish():navigate(stage+1)}>{stage===4?(editId?constructorCopy.save:constructorCopy.buy):constructorCopy.next}</button>
      {!availableBodyColors.some(color=>color.id===draft.style.bodyColor)&&<p role="status">{constructorCopy.unavailableColor}</p>}
      {error&&<p role="alert">{error}</p>}
    </div>
  </section>;
}
