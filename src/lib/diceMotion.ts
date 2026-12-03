// Four closed centerlines from the approved moving sketches.
export const TAU = Math.PI * 2;
export const CAMERA_DISTANCE = 3;
export const CAMERA_HALF_SPAN = .56;
export const PERIOD_MS = 28000;
/**
 * Signature mobile set motion. Coordinates use a unit-square scene at z=0;
 * phase is radians, time is milliseconds, and +z faces the camera.
 * Keep these calibrated values and preset IDs stable across consuming scenes.
 */
export type DicePathId = 'eight' | 'tilted' | 'ribbon' | 'trefoil';
export type Quaternion = [number, number, number, number];
export type Ease = (progress: number) => number;
export type DicePose = {
  x: number; y: number; z: number; radius: number; t: number;
  screenX: number; screenY: number; screenRadius: number;
};

type PathDefinition = {
  readonly id: DicePathId;
  readonly label: string;
  readonly width: number;
  readonly height: number;
  readonly depthTilt: number;
  readonly point: (t: number) => readonly [number, number];
};

export const DICE_COUNT = 7;
export const FOCUS_INDEX = 5; // D20 starts in front in the canonical set order.
export const DEFAULT_PATH: DicePathId = 'eight';
const DEPTH_AMPLITUDE = 1.4;
const FOCUS_EXPONENT = 16;
const BASE_RADIUS = .052;
const FOCUS_RADIUS_GAIN = .117;

/** The four authored centerlines; not sampled keyframes. */
export const PATHS: readonly PathDefinition[] = [
  { id: 'eight', label: 'Восьмёрка', width: .43, height: .34, depthTilt: 0,
    point: t => [.83*Math.sin(2*t), 1.18*Math.sin(t)] },
  { id: 'tilted', label: 'Наклонная', width: .46, height: .345, depthTilt: 0,
    point: t => [.8*Math.sin(t), .95*Math.sin(2*t)] },
  { id: 'ribbon', label: 'Лента', width: .48, height: .39, depthTilt: 0,
    point: t => [.84*Math.sin(t)*(1-.33*Math.cos(t)), 1.12*Math.sin(2*t)*(.75-.25*Math.cos(t))] },
  { id: 'trefoil', label: 'Три петли', width: .43, height: .34, depthTilt: .23,
    point: t => {
      const r=.94*Math.sin(1.5*t);
      return [r*Math.cos(t/2), 1.2*r*Math.sin(t/2)];
    } }
];

/** Sample a preset at a shared phase and stable die index (0–6). */
export function poseAt(id: DicePathId, phase: number, index: number): DicePose {
  const path = PATHS.find(p => p.id === id) || PATHS[2];
  const t = phase + (index-FOCUS_INDEX)*TAU/DICE_COUNT;
  const [u,v] = path.point(t);
  // A small depth tilt separates the rear crossings of the three-petal curve.
  const z = DEPTH_AMPLITUDE*Math.cos(t) + (path.depthTilt ? path.depthTilt*Math.sin(t) : 0);
  const factor = (CAMERA_DISTANCE-z)/CAMERA_DISTANCE;
  // Preserve the sketch's projection while moving through actual 3D space.
  const {width,height} = path;
  const x = width*u*factor, y = -height*v*factor;
  const focus = ((1+Math.cos(t))/2)**FOCUS_EXPONENT;
  const radius = BASE_RADIUS+FOCUS_RADIUS_GAIN*focus;
  return {x,y,z,radius,t,screenX:x/factor,screenY:-y/factor,screenRadius:radius/factor};
}



// Transition the moving centerline, rather than tweening individual dice to fixed points.
export const MORPH_MS = 1800;
const REAR_MORPH_MS = 2400;
const REAR_SEPARATION_AMPLITUDE = .08;
const needsRearSeparation = (from: DicePathId,to: DicePathId) => [from,to].includes('eight') &&
  [from,to].some(id => id==='tilted' || id==='ribbon');
export function morphDuration(from: DicePathId,to: DicePathId): number {
  return needsRearSeparation(from,to) ? REAR_MORPH_MS : MORPH_MS;
}

/** Safe pairwise blend at an already-eased progress in [0,1]. */
export function morphPoseAt(from: DicePathId, to: DicePathId, progress: number, phase: number, index: number): DicePose {
  if (from === to || progress <= 0) return poseAt(from,phase,index);
  if (progress >= 1) return poseAt(to,phase,index);
  const a=poseAt(from,phase,index), b=poseAt(to,phase,index);
  // The two conflicting rear branches need only a small transverse separation.
  // Keep the original depth and front focus; no third trajectory or waypoint.
  const rear=(1-Math.cos(a.t))/2;
  const offset=needsRearSeparation(from,to)
    ? REAR_SEPARATION_AMPLITUDE*Math.sin(Math.PI*progress)**2*Math.sin(a.t)*rear**2 : 0;
  const blend=(key: 'x' | 'y' | 'z') => a[key]+(b[key]-a[key])*progress;
  const x=blend('x')-offset, y=blend('y')+offset, z=blend('z'), radius=a.radius;
  const factor=(CAMERA_DISTANCE-z)/CAMERA_DISTANCE;
  return {x,y,z,radius,t:a.t,screenX:x/factor,screenY:-y/factor,screenRadius:radius/factor};
}

// Finish a safe moving morph before beginning the latest requested one.
// This avoids velocity discontinuities and unsafe arbitrary multi-path mixtures.
type MorphLeg = {from: DicePathId; to: DicePathId; elapsed: number; duration: number};

/** Low-level morph controller, independent of orbit time and rotation. */
export function createPathMorph(initial: DicePathId, ease: Ease) {
  let current=initial, desired=initial;
  let leg: MorphLeg | null=null;
  function start() {
    if(current!==desired) leg={from:current,to:desired,elapsed:0,duration:morphDuration(current,desired)};
  }
  return {
    get transitioning(){return leg!==null},
    get current(){return current},
    get target(){return desired},
    request(id: DicePathId, immediate=false){
      if(!PATHS.some(path=>path.id===id))return;
      desired=id;
      if(immediate){current=id;leg=null;return}
      if(!leg)start();
    },
    /** Advance queued morphs; return the time left on a stable path. */
    advance(delta: number){
      let remaining=Math.max(0,delta);
      while(leg&&remaining>0){
        const step=Math.min(remaining,leg.duration-leg.elapsed);
        leg.elapsed+=step;remaining-=step;
        if(leg.elapsed>=leg.duration-1e-8){
          current=leg.to;leg=null;start();
        }
      }
      return remaining;
    },
    pose(phase: number,index: number){
      if(!leg)return poseAt(current,phase,index);
      const t=leg.elapsed/leg.duration;
      // Quintic smootherstep: zero morph velocity and acceleration at both ends.
      const progress=needsRearSeparation(leg.from,leg.to) ? t**3*(10+t*(-15+6*t)) : ease(t);
      return morphPoseAt(leg.from,leg.to,progress,phase,index);
    }
  };
}

// Local rotation is independent of the shared orbital phase and path selection.
// Canonical slot order: D4, D6, D8, D12, D10, D20, D%.
// Columns: axis x/y/z, full-turn milliseconds, initial angle in radians.
const SPINS = [
  [-.35,1,.28,11500,.8],    // D4
  [.46,.8,-.25,14800,.3],   // D6
  [-.65,.9,.2,9800,1.3],    // D8
  [.4,.9,.65,13200,.9],     // D12
  [.7,1,-.38,10600,1.8],    // D10
  [-.38,1,.12,12000,.5],    // D20
  [.3,.7,.5,15700,2.1]     // D%
].map(([x,y,z,period,initial]) => {
  const length=Math.hypot(x,y,z);
  return {x:x/length,y:y/length,z:z/length,period,initial};
});

/** Independent local spin. Never tied to the wrapped path phase. */
export function spinAt(index: number, elapsedMs: number): Quaternion {
  const {x,y,z,period,initial}=SPINS[index];
  const half=(initial+TAU*(elapsedMs%period)/period)/2;
  const sin=Math.sin(half);
  return [x*sin,y*sin,z*sin,Math.cos(half)];
}


const ORBIT_SPEED=TAU/PERIOD_MS;
const COLOR_HOLD_MS=2800;
const FILLER_TURN_MS=2200;
const RESUME_MS=750;
const SPIN_RAMP_MS=320;

type GroupFocus = {
  kind: 'color'|'filler'; index: number; from: number; to: number; velocity: number;
  travel: number; approach: number; elapsed: number;
};

/**
 * One motion instance per scene. The caller owns rendering, frame cadence and
 * reduced-motion policy. Advance once per visible frame with finite delta >= 0;
 * sample each die without advancing time again. The optional cycle follows PATHS.
 * Focus pauses only the group orbit/morph; reviewFiller also turns the focused die.
 * Immediate requests snap the path or phase without starting a new animation.
 */
export function createDiceMotion(initial: DicePathId, ease: Ease, {cyclePaths=false}={}) {
  const morph=createPathMorph(initial,ease);
  let phase=0,cycleTime=0;
  const spinTimes=Array<number>(DICE_COUNT).fill(0),spinRates=Array<number>(DICE_COUNT).fill(1);
  const spinYaw=Array<number>(DICE_COUNT).fill(0);
  let velocity=ORBIT_SPEED,resumeTime=RESUME_MS;
  let focus: GroupFocus|null=null;
  function focusOffset(index: number,offset=0){
    const t=phase+offset+(index-FOCUS_INDEX)*TAU/DICE_COUNT;
    return ((-t+Math.PI)%TAU+TAU)%TAU-Math.PI;
  }
  // An autonomous review never rewinds the orbit; signed offsets remain
  // available for the reversible, scroll-driven scene transitions.
  function forwardFocusOffset(index: number,offset=0){
    const distance=focusOffset(index,offset);
    return Math.abs(distance)<1e-9?0:distance<0?distance+TAU:distance;
  }
  function yawAt(index: number){
    const turn=focus?.kind==='filler'&&focus.index===index?smooth((focus.elapsed-focus.approach)/FILLER_TURN_MS):0;
    return spinYaw[index]+TAU*turn;
  }
  function releaseFocus(){
    if(focus?.kind==='filler'&&focus.elapsed<focus.approach+FILLER_TURN_MS){
      // An interrupted turn leaves the die in its actual orientation.
      spinYaw[focus.index]=yawAt(focus.index)%TAU;
    }
    focus=null;velocity=0;resumeTime=0;
  }
  function beginFocus(kind: GroupFocus['kind'],index: number,immediate=false,offset=0){
    if(!Number.isInteger(index)||index<0||index>=DICE_COUNT)return;
    const distance=forwardFocusOffset(index,offset),to=phase+distance;
    if(immediate){phase=to;releaseFocus();return}
    if(focus?.kind===kind&&focus.index===index){
      if(kind==='color'&&focus.elapsed>=focus.approach)focus.elapsed=focus.approach;
      return;
    }
    if(focus?.kind==='filler')releaseFocus();
    // Keep the incoming velocity, but shorten travel if the next front point
    // is too close to brake within the usual approach. For a monotone cubic,
    // the first control point must remain between the start and the target.
    const approach=700+450*distance;
    const travel=distance===0?0:velocity>0?Math.min(approach,3*distance/velocity):approach;
    focus={kind,index,from:phase,to,velocity,travel,approach,elapsed:0};
  }
  /** The filler hero brakes its own spin; the other six keep their rhythm. */
  function advanceSpins(delta: number,frozen=-1){
    for(let i=0;i<DICE_COUNT;i++){
      const target=i===frozen?0:1,rate=spinRates[i];
      const ramp=Math.min(delta,Math.abs(target-rate)*SPIN_RAMP_MS);
      const next=rate+Math.sign(target-rate)*ramp/SPIN_RAMP_MS;
      spinTimes[i]+=ramp*(rate+next)/2+(delta-ramp)*target;
      spinRates[i]=next;
    }
  }
  function advanceFocus(delta: number){
    if(!focus)return delta;
    const r=focus,end=r.approach+(r.kind==='color'?COLOR_HOLD_MS:FILLER_TURN_MS);
    const step=Math.min(delta,end-r.elapsed);
    advanceSpins(step,r.kind==='filler'?r.index:-1);
    r.elapsed+=step;
    if(r.elapsed>=r.travel){phase=r.to;velocity=0}
    else{
      const t=r.elapsed/r.travel,distance=r.to-r.from;
      const lead=Math.min(distance,r.velocity*r.travel/3);
      phase=Math.min(r.to,Math.max(phase,r.from+distance*smooth(t)+3*lead*t*(1-t)**2));
      velocity=3*(lead*(1-t)**2+2*(distance-lead)*t*(1-t))/r.travel;
    }
    if(r.elapsed>=end)releaseFocus();
    return delta-step;
  }
  function advanceFree(delta: number){
    // Integrate the ease-in velocity exactly instead of easing a wrapped phase.
    const integral=(t:number)=>t**3-.5*t**4;
    const step=Math.min(delta,RESUME_MS-resumeTime),a=resumeTime/RESUME_MS;
    resumeTime+=step;
    const b=resumeTime/RESUME_MS;
    const travel=delta-step+RESUME_MS*(integral(b)-integral(a));
    velocity=ORBIT_SPEED*smooth(b);
    phase=(phase+travel*TAU/PERIOD_MS)%TAU;
    advancePath(travel);
    advanceSpins(delta);
  }
  function advancePath(delta: number) {
    let remaining=morph.advance(delta);
    if(!cyclePaths)return;
    // Only time on a completed centerline counts toward its full revolution.
    while(remaining>0){
      const step=Math.min(remaining,PERIOD_MS-cycleTime);
      cycleTime+=step;remaining-=step;
      if(cycleTime>=PERIOD_MS){
        cycleTime=0;
        const index=PATHS.findIndex(path=>path.id===morph.current);
        morph.request(PATHS[(index+1)%PATHS.length].id);
        remaining=morph.advance(remaining);
      }
    }
  }
  return {
    get current(){return morph.current},
    get target(){return morph.target},
    get transitioning(){return morph.transitioning},
    request(id: DicePathId, immediate=false){
      cycleTime=0;morph.request(id,immediate);
    },
    /** Click-to-inspect without changing the current path or slot order. */
    focusDie(index: number,immediate=false){beginFocus('color',index,immediate)},
    /** Select the next die to reach the front; never return to one that passed it. */
    reviewFiller(offset=0,immediate=false){
      let index=focus?.kind==='filler'?focus.index:FOCUS_INDEX;
      if(focus?.kind!=='filler'){
        let distance=forwardFocusOffset(index,offset);
        for(let i=0;i<DICE_COUNT;i++){
          const candidate=forwardFocusOffset(i,offset);
          if(candidate<distance){index=i;distance=candidate}
        }
      }
      beginFocus('filler',index,immediate,offset);
      return index;
    },
    cancelFocus(){if(focus)releaseFocus()},
    advance(delta: number, orbit=true){
      if(orbit){
        const remaining=advanceFocus(delta);
        if(remaining>0)advanceFree(remaining);
      }else{
        if(focus)releaseFocus();
        advanceSpins(delta);
      }
    },
    /** Signed offset for reversible scroll choreography, not autonomous focus. */
    focusOffset,
    sample(index: number, phaseOffset=0){
      let quaternion=spinAt(index,spinTimes[index]);
      const yaw=yawAt(index);
      if(yaw!==0){
        // A horizontal turn is world-Y rotation, not a slerp between equal end points.
        const [x,y,z,w]=quaternion,s=Math.sin(yaw/2),c=Math.cos(yaw/2);
        quaternion=[c*x+s*z,c*y+s*w,c*z-s*x,c*w-s*y];
      }
      return {pose:morph.pose(phase+phaseOffset,index),quaternion};
    }
  };
}


// Constructor choreography: the vertical scroll is the only timeline for stages.
// The existing group motion remains autonomous until the first scroll.
const clamp01=(n: number)=>Math.max(0,Math.min(1,n));
const smooth=(n: number)=>{const t=clamp01(n);return t*t*(3-2*t)};
/** Map physical scroll coordinates to the existing choreography, including fractional snap offsets. */
export function scrollProgressAt(offset:number,stops:readonly number[],tolerance=2):number{
  if(stops.length<2||offset<=stops[0])return 0;
  const last=stops.length-1;
  if(offset>=stops[last])return last;
  for(let i=0;i<stops.length;i++)if(Math.abs(offset-stops[i])<=tolerance)return i;
  for(let i=1;i<stops.length;i++)if(offset<stops[i]){
    return i-1+(offset-stops[i-1])/(stops[i]-stops[i-1]);
  }
  return last;
}

/** Ctrl+wheel stays browser zoom; plain vertical wheel stays stage navigation. */
export function horizontalWheelDelta(dx:number,dy:number,mode:number,shift:boolean,ctrl:boolean,pageWidth:number):number{
  if(ctrl)return 0;
  const horizontal=Math.abs(dx)>Math.abs(dy)?dx:shift?dy:0;
  return horizontal*(mode===1?16:mode===2?pageWidth:1);
}

export function constructorScrollAt(progress: number, horizontal=0){
  const transition=smooth(progress);
  const turn=Math.PI*clamp01(horizontal);
  const numeralTransition=smooth(progress-1);
  const fillerTransition=smooth(progress-2);
  return {
    stage: fillerTransition>=.5 ? 'filler' : numeralTransition>=.5 ? 'numerals' : transition<.5 ? 'color' : 'shape',
    transition, numeralTransition, fillerTransition, turn,
    shape: turn<Math.PI/2 ? 'crystal' : 'pyramid',
  } as const;
}
export type ConstructorScroll = ReturnType<typeof constructorScrollAt>;

/** Rephase the moving group before morphing the focused die into the gallery. */
export function constructorFocusProgress(state: ConstructorScroll){
  return smooth(state.transition/.6);
}

function projectedPose(x: number,y: number,z: number,radius: number,t: number): DicePose {
  const factor=(CAMERA_DISTANCE-z)/CAMERA_DISTANCE;
  return {x,y,z,radius,t,screenX:x/factor,screenY:-y/factor,screenRadius:radius/factor};
}

/** Two antipodal points on a true circle, tilted 35 degrees toward the viewer. */
export function shapeGalleryPose(turn: number, variant: 0|1): DicePose {
  const t=turn+variant*Math.PI;
  const c=Math.cos(t), r=.30, tilt=35*Math.PI/180;
  return projectedPose(r*Math.sin(t),r*Math.sin(tilt)*(1-c),
    .7+r*Math.cos(tilt)*c,.052+.161*((1+c)/2)**8,t);
}

/** Same D4 object survives both scenes. Other group objects retire into depth. */
export function constructorDiePose(group: DicePose,index: number,state: ConstructorScroll){
  const p=state.transition;
  // The chosen physical form survives when returning to the group.
  // Both variants use their own fixed identities on the gallery circle.
  const primary=state.shape==='pyramid'?DICE_COUNT:0;
  if(index===0||index===DICE_COUNT){
    const target=shapeGalleryPose(state.turn,index===0?0:1);
    if(p===1)return {...target,visible:true};
    if(index!==primary){
      const appear=smooth((p-.64)/.36);
      return {...projectedPose(target.x,target.y,target.z,target.radius*appear,target.t),visible:appear>0};
    }
  }
  if(p===0)return {...group,visible:true};
  if(index!==primary){
    const retire=smooth(p/.76);
    return {...projectedPose(group.x,group.y,group.z-.45*retire,group.radius*(1-retire),group.t),
      visible:retire<1};
  }
  const target=shapeGalleryPose(state.turn,index===0?0:1);
  const mix=smooth((p-.60)/.40);
  if(mix===0)return {...group,visible:true};
  const lerp=(a: number,b: number)=>a+(b-a)*mix;
  return {...projectedPose(lerp(group.x,target.x),lerp(group.y,target.y),lerp(group.z,target.z),
    lerp(group.radius,target.radius),group.t),visible:true};
}


/** Numeral review compositions: the hero is invariant, the six satellite orbits differ. */
export const NUMERAL_ORBITS = [
  {id:'orbit',label:'Орбита'},
  {id:'double',label:'Две орбиты'},
  {id:'asteroids',label:'Астероиды'},
] as const;
export type NumeralOrbitId=typeof NUMERAL_ORBITS[number]['id'];

export function numeralOrbitPose(mode: NumeralOrbitId, slot: number, elapsedMs: number): DicePose {
  if(slot===-1)return projectedPose(0,0,1.3,.215,0);
  const a=elapsedMs*TAU/32000*(mode==='asteroids'?.76+slot*.081:1)+slot*TAU/6;
  const tilt=mode==='orbit'?.12:mode==='double'?(slot%2?.6:-.6):[-.3,.52,-.65,.18,.7,-.15][slot];
  const rx=mode==='asteroids'?.407+slot%3*.009:.425;
  const ry=mode==='double'?.335:mode==='asteroids'?.34+slot%3*.025:.39;
  const x=rx*Math.cos(a),y=ry*Math.sin(a);
  const z=mode==='asteroids'?-.75+slot*.25+.07*Math.sin(a):mode==='double'?(slot%2?.24:-.3)+.12*Math.sin(a):.18*Math.sin(a);
  const factor=(CAMERA_DISTANCE-z)/CAMERA_DISTANCE;
  return projectedPose((x*Math.cos(tilt)-y*Math.sin(tilt))*factor,(x*Math.sin(tilt)+y*Math.cos(tilt))*factor,z,.035+.005*(z+1)/2,a);
}

/** Interpolate positions and size in world space, then project just once. */
export function blendDicePose(a: DicePose,b: DicePose,p: number): DicePose {
  const mix=(x:number,y:number)=>x+(y-x)*p;
  return projectedPose(mix(a.x,b.x),mix(a.y,b.y),mix(a.z,b.z),mix(a.radius,b.radius),b.t);
}

export function numeralStagePose(base: DicePose & {visible:boolean},index:number,state:ConstructorScroll,target:DicePose){
  const p=state.numeralTransition;
  if(p===0)return base;
  const inactive=state.shape==='pyramid'?0:DICE_COUNT;
  if(index===inactive)return {...projectedPose(base.x,base.y,base.z-.3*p,base.radius*(1-p),base.t),visible:p<1&&base.visible};
  if(p===1)return {...target,visible:true};
  const source=base.visible?base:projectedPose(target.x,target.y,target.z-.35,0,target.t);
  return {...blendDicePose(source,target,p),visible:true};
}

/** Visit every face along neighboring normals, including the loop seam.
 * Widen the adjacency threshold only when the shape is not a regular solid. */
export function facePreviewOrder(normals: readonly (readonly number[])[]): number[]{
  if(normals.length<2)return normals.map((_,i)=>i);
  const similarities=normals.map(a=>normals.map(b=>a.reduce((s,v,j)=>s+v*b[j],0)));
  const neighbors=similarities.map((row,i)=>row.map((dot,j)=>({dot,j})).filter(x=>x.j!==i).sort((a,b)=>b.dot-a.dot));
  for(const tolerance of [.005,.15,.4,2]){
    const graph=neighbors.map(row=>row.filter(x=>x.dot>=row[0].dot-tolerance).map(x=>x.j));
    const path=[0],seen=new Set(path);
    let budget=25000;
    function walk(): boolean {
      if(--budget<0)return false;
      const last=path[path.length-1];
      if(path.length===normals.length)return graph[last].includes(0);
      for(const j of graph[last]){
        if(seen.has(j))continue;
        seen.add(j);path.push(j);
        if(walk())return true;
        path.pop();seen.delete(j);
        if(budget<0)return false;
      }
      return false;
    }
    if(walk())return path;
  }
  return normals.map((_,i)=>i);
}

export const FACE_HOLD_MS=1200;
export const FACE_TURN_MS=700;
export function facePreviewAt(elapsedMs:number,order:readonly number[]){
  const period=FACE_HOLD_MS+FACE_TURN_MS;
  const index=Math.floor(elapsedMs/period)%order.length;
  const from=order[index],phase=elapsedMs%period;
  if(phase<=FACE_HOLD_MS)return {from,to:from,mix:0};
  return {from,to:order[(index+1)%order.length],mix:smooth((phase-FACE_HOLD_MS)/FACE_TURN_MS)};
}


/** Focus exchange: shrink the outgoing die first and grow the incoming one last.
 * Opposite transverse curves preserve separation without intermediate waypoints. */
export function numeralSwapPose(a:DicePose,b:DicePose,p:number):DicePose {
  if(p<=0)return a;
  if(p>=1)return b;
  const q=blendDicePose(a,b,p);
  const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy)||1;
  const bend=.10*Math.sin(Math.PI*p)**2;
  const radius=a.radius+(b.radius-a.radius)*(a.radius>b.radius?smooth(p/.65):smooth((p-.35)/.65));
  return projectedPose(q.x-dy/length*bend,q.y+dx/length*bend,q.z,radius,q.t);
}


/** Restore the original group orbit without changing the model or material. */
export function fillerStagePose(review: DicePose & {visible:boolean}, group: DicePose, index:number, state:ConstructorScroll) {
  const p=state.fillerTransition;
  if(p===0)return review;
  const visible=index!==(state.shape==='pyramid'?0:DICE_COUNT);
  if(p===1)return {...group,visible};
  if(!visible)return {...review,visible:false};
  const mixed=blendDicePose(review,group,p);
  // Retire the oversized face preview early; grow the returning group focus late.
  const scaleProgress=review.radius>group.radius?smooth(p/.65):smooth((p-.35)/.65);
  return {...projectedPose(mixed.x,mixed.y,mixed.z,review.radius+(group.radius-review.radius)*scaleProgress,mixed.t),visible:true};
}
