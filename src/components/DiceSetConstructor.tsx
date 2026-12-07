'use client';
import Link from 'next/link';
import { stages, constructorCopy } from '@/content/constructor';
import { topbarCopy } from '@/content/common';
import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { SET_ACCENT_KEY, SET_DRAFT_KEY, availableBodyColors, canConfigureSet, cloneSet, createSetDraft, formatSetPrice, priceForSet, readSetDraft, readyMadeSets, getDiceShapes, numeralColors, numeralFonts, availableFillers, type SetConfiguration } from '@/lib/setPrototype';
import { useCart } from './CartState';
import TopbarBrand from './TopbarBrand';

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
  const frame = useRef<HTMLIFrameElement>(null);
  const initialized = useRef(false), current = useRef(createSetDraft()), currentStage = useRef(startStage);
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
  const send = (message: object) => frame.current?.contentWindow?.postMessage(message,window.location.origin);
  const initialize=()=>{
    if(!loaded||initialized.current)return;
    initialized.current=true;
    send({type:'abraxdice:constructor-init',config:current.current,stage:currentStage.current});
  };
  useEffect(()=>{
    const onMessage=(event: MessageEvent)=>{
      if(event.origin!==window.location.origin||event.source!==frame.current?.contentWindow||!event.data)return;
      if(event.data.type==='abraxdice:constructor-ready'){initialize();return}
      if(event.data.type==='abraxdice:constructor-route'){
        if(event.data.route==='/'||event.data.route==='/cart')router.push(event.data.route);
        return;
      }
      if(event.data.type!=='abraxdice:constructor-state'||!initialized.current)return;
      const next=readSetDraft(JSON.stringify(event.data.config));
      const nextStage=event.data.stage;
      if(!next||!Number.isInteger(nextStage)||nextStage<0||nextStage>4)return;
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
    };
    window.addEventListener('message',onMessage);
    return()=>window.removeEventListener('message',onMessage);
  },[loaded,error,storageKey,router]);
  const navigate=(index:number)=>send({type:'abraxdice:constructor-stage',stage:index});
  const randomize=()=>{
    const pick=<T,>(choices: readonly T[]): T=>choices[Math.floor(Math.random()*choices.length)];
    const config=createSetDraft();
    config.forms.d4=pick(getDiceShapes("d4")).id;
    config.style.bodyColor=pick(availableBodyColors.filter(color=>color.id!==draft.style.bodyColor)).id;
    config.style.numeralFont=pick(numeralFonts).id;
    config.style.numeralColor=pick(numeralColors).id;
    config.style.filler=pick(availableFillers).id;
    send({type:"abraxdice:constructor-init",config,stage:4});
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
    {loaded?<iframe ref={frame} data-constructor-scene title={constructorCopy.frameTitle} src={basePath+'/constructor-runtime/index.html'} onLoad={()=>{if(!initialized.current)send({type:'abraxdice:constructor-ping'})}}/>:<div role="status">{constructorCopy.loading}</div>}
    <div className="constructor-purchase">
      <TopbarBrand className="constructor-compact-link" />
      <Link href="/cart" className="constructor-compact-link" aria-label={topbarCopy.cartCountPrefix+cart.count}>{topbarCopy.cart}{cart.count>0?' · '+cart.count:''}</Link>
      <span className="constructor-stage-label">{stage+1} / 5 · {stages[stage].label}</span>
      <details className="constructor-help"><summary aria-label={constructorCopy.helpLabel}>?</summary><div><strong>{constructorCopy.helpTitle}</strong><p>{constructorCopy.helpText}</p><Link href="/contacts">{constructorCopy.contact}</Link></div></details>
      <strong className="constructor-price" aria-live="polite">{formatSetPrice(priceForSet(draft))}</strong>
      {stage>0&&<button type="button" onClick={()=>navigate(stage-1)} disabled={!ready} aria-label={constructorCopy.previousStage}>{constructorCopy.back}</button>}
      {stage===4&&!editId&&<button type="button" className="button button-secondary constructor-random" disabled={!ready||Boolean(error)} onClick={randomize}>{constructorCopy.randomSet}</button>}
      <button type="button" className="button button-fill" disabled={!ready||Boolean(error)||!canConfigureSet(draft)} onClick={()=>stage===4?finish():navigate(stage+1)}>{stage===4?(editId?constructorCopy.save:constructorCopy.buy):constructorCopy.next}</button>
      {!availableBodyColors.some(color=>color.id===draft.style.bodyColor)&&<p role="status">{constructorCopy.unavailableColor}</p>}
      {error&&<p role="alert">{error}</p>}
    </div>
  </section>;
}
