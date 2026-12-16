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
export const DEFAULT_PATH: DicePathId = 'ribbon';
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

export type OrbitDirection = 1|-1;
export function phaseArc(from:number,to:number,direction?:OrbitDirection){
 const delta=((to-from)%TAU+TAU)%TAU;
 if(delta<1e-9||TAU-delta<1e-9)return 0;
 if(direction===1)return delta;
 if(direction===-1)return delta-TAU;
 return delta>Math.PI?delta-TAU:delta;
}
type GroupFocus = {
  kind: 'color'|'filler'; index: number; from: number; to: number; velocity: number; direction?: OrbitDirection;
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
  let direction:OrbitDirection=1,velocity=ORBIT_SPEED,resumeTime=RESUME_MS,resumeFrom=0;
  let brake:{from:number;velocity:number;duration:number;elapsed:number;centered:boolean}|null=null;
  let focus: GroupFocus|null=null;
  function focusOffset(index: number,offset=0){
    const t=phase+offset+(index-FOCUS_INDEX)*TAU/DICE_COUNT;
    return phaseArc(t,0);
  }
  function directedOffset(index:number,offset=0,dir=direction){
    return phaseArc(phase+offset+(index-FOCUS_INDEX)*TAU/DICE_COUNT,0,dir);
  }
  function yawAt(index: number){
    const turn=focus?.kind==='filler'&&focus.index===index?smooth((focus.elapsed-focus.approach)/FILLER_TURN_MS):0;
    return spinYaw[index]+TAU*turn;
  }
  function preserveYaw(){
    if(focus?.kind==='filler'&&focus.elapsed<focus.approach+FILLER_TURN_MS){
      // An interrupted turn leaves the die in its actual orientation.
      spinYaw[focus.index]=yawAt(focus.index)%TAU;
    }
  }
  function releaseFocus(preserve=true){preserveYaw();focus=null;brake=null;resumeFrom=preserve?velocity:0;velocity=resumeFrom;resumeTime=0;}
  function approach(r:GroupFocus){
    const distance=r.to-phase,sign=Math.sign(distance),length=Math.abs(distance);
    const speed=Math.max(0,sign*velocity);
    r.from=phase;r.velocity=sign*speed;r.approach=700+450*length;
    r.travel=length===0?0:speed>0?Math.min(r.approach,3*length/speed):r.approach;r.elapsed=0;
  }
  function beginFocus(kind: GroupFocus['kind'],index: number,immediate=false,offset=0,dir?:OrbitDirection){
    if(!Number.isInteger(index)||index<0||index>=DICE_COUNT)return;
    let distance=dir?directedOffset(index,offset,dir):kind==='filler'?directedOffset(index,offset):focusOffset(index,offset);
    if(!dir&&kind==='color'&&Math.abs(Math.abs(distance)-Math.PI)<1e-9)distance=Math.PI*(Math.sign(velocity)||direction);
    const to=phase+distance;
    if(immediate){preserveYaw();focus=null;brake=null;phase=to;velocity=0;resumeFrom=0;resumeTime=0;return}
    if(!dir&&focus?.kind===kind&&focus.index===index){
      if(kind==='color'&&focus.elapsed>=focus.approach)focus.elapsed=focus.approach;
      return;
    }
    preserveYaw();brake=null;
    focus={kind,index,from:phase,to,velocity,direction:dir,travel:0,approach:700+450*Math.abs(distance),elapsed:0};
    if(Math.abs(velocity)>1e-12&&(distance*velocity<=0)){
      // Preserve instantaneous velocity, then turn from rest toward the same unwrapped target.
      brake={from:phase,velocity,duration:250,elapsed:0,centered:distance===0};
    }else approach(focus);
  }
  function stepGroup(dir:OrbitDirection,offset=0,immediate=false){
    const previous=direction;
    if(dir!==direction){direction=dir;cycleTime=0;}
    let index=-1;
    if(focus?.direction===dir&&previous===dir)index=(focus.index-dir+DICE_COUNT)%DICE_COUNT;
    else {
      let best=Infinity;
      for(let i=0;i<DICE_COUNT;i++){
        const d=Math.abs(directedOffset(i,offset,dir));
        if(d>1e-9&&d<best){best=d;index=i}
      }
    }
    beginFocus('color',index,immediate,offset,dir);
    return index;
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
    if(brake){
      const b=brake,step=Math.min(delta,b.duration-b.elapsed);
      advanceSpins(step,focus.kind==='filler'?focus.index:-1);b.elapsed+=step;
      const u=b.elapsed/b.duration;
      phase=b.from+b.velocity*b.duration*(u-u**3+.5*u**4);
      velocity=b.velocity*(1-smooth(u));
      if(b.elapsed<b.duration)return 0;
      brake=null;velocity=0;approach(focus);
      if(b.centered){focus.approach=focus.travel=700-b.duration;}
      return advanceFocus(delta-step);
    }
    const r=focus,end=r.approach+(r.kind==='color'?COLOR_HOLD_MS:FILLER_TURN_MS);
    const step=Math.min(delta,end-r.elapsed);
    advanceSpins(step,r.kind==='filler'?r.index:-1);
    r.elapsed+=step;
    if(r.elapsed>=r.travel){phase=r.to;velocity=0}
    else{
      const t=r.elapsed/r.travel,distance=r.to-r.from;
      const direction=Math.sign(distance);
      const lead=direction*Math.min(Math.abs(distance),Math.abs(r.velocity)*r.travel/3);
      phase=r.from+distance*smooth(t)+3*lead*t*(1-t)**2;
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
    const target=direction*ORBIT_SPEED;
    velocity=resumeFrom+(target-resumeFrom)*smooth(b);
    if(resumeFrom===0){
      // Keep the original +1 arithmetic and fingerprint exactly.
      phase=(phase+direction*travel*TAU/PERIOD_MS)%TAU;
      advancePath(travel);
    }else{
      const displacement=(u:number)=>RESUME_MS*(resumeFrom*u+(target-resumeFrom)*integral(u));
      const d=displacement(b)-displacement(a),free=(delta-step)*target;
      let length=Math.abs(d);
      const va=resumeFrom+(target-resumeFrom)*smooth(a);
      if(va*velocity<0){
        let lo=a,hi=b;
        for(let i=0;i<32;i++){const m=(lo+hi)/2;if((resumeFrom+(target-resumeFrom)*smooth(m))*va>0)lo=m;else hi=m}
        const split=displacement((lo+hi)/2);
        length=Math.abs(split-displacement(a))+Math.abs(displacement(b)-split);
      }
      phase=(phase+d+free)%TAU;
      advancePath((length+Math.abs(free))/ORBIT_SPEED);
      if(b===1)resumeFrom=0;
    }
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
    get phase(){return phase},
    get direction(){return direction},
    get velocity(){return velocity},
    stepGroup,
    get current(){return morph.current},
    get target(){return morph.target},
    get transitioning(){return morph.transitioning},
    request(id: DicePathId, immediate=false){
      cycleTime=0;morph.request(id,immediate);
    },
    /** Inspect a selected die by the shortest arc of the current path. */
    focusDie(index: number,immediate=false,offset=0){beginFocus('color',index,immediate,offset)},
    /** Select the next die to reach the front; never return to one that passed it. */
    reviewFiller(offset=0,immediate=false){
      let index=focus?.kind==='filler'?focus.index:FOCUS_INDEX;
      if(focus?.kind!=='filler'){
        let distance=Math.abs(directedOffset(index,offset));
        for(let i=0;i<DICE_COUNT;i++){
          const candidate=Math.abs(directedOffset(i,offset));
          if(candidate<distance){index=i;distance=candidate}
        }
      }
      beginFocus('filler',index,immediate,offset);
      return index;
    },
    cancelFocus(){if(focus)releaseFocus()},
    resumeOrbit(){releaseFocus(false)},
    advance(delta: number, orbit:boolean|number=true){
      const weight=typeof orbit==='boolean'?Number(orbit):clamp01(orbit);
      if(weight===1){
        const remaining=advanceFocus(delta);
        if(remaining>0)advanceFree(remaining);
      }else{
        if(focus)releaseFocus();
        // Fade orbital speed across stages, without slowing independent spins.
        if(weight>0)advanceFree(delta*weight);
        advanceSpins(delta*(1-weight));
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

// A separate clock for the 3D stage, not for the panels or the input scroll.
export const STAGE_DURATION_MS = [1750,2200,300,1100] as const;
// Timing is separate from spatial choreography. Knots describe clock time
// versus geometric progress, with extra time for the visible reentry/growth.
// A monotone C1 map preserves the same path in reverse and during retargets.
const quintic=(t:number)=>t*t*t*(10-15*t+6*t*t);
function paceProfile(knots:readonly (readonly [number,number])[]){
  const points=knots.map(([t,p])=>[quintic(t),p] as const);
  const secants=points.slice(1).map(([q,p],i)=>(p-points[i][1])/(q-points[i][0]));
  const slopes=points.map((_,i)=>i===0||i===points.length-1?1:2*secants[i-1]*secants[i]/(secants[i-1]+secants[i]));
  return {points,slopes};
}
const STAGE_PACE=[
  paceProfile([[0,0],[.20,.18],[.50,.45],[.82,.8],[1,1]]),
  paceProfile([[0,0],[.20,.44],[.35,.60],[.72,.84],[.92,.96],[1,1]]),
  null,null
] as const;
function stagePace(clock:number){
  const stage=Math.min(3,Math.max(0,Math.floor(clock))),profile=STAGE_PACE[stage];
  if(!profile)return {value:clock,rate:1,curvature:0};
  const {points,slopes}=profile,q=clock-stage;
  let i=0;while(i<points.length-2&&q>points[i+1][0])i++;
  const [a,p]=points[i],[b,r]=points[i+1],h=b-a,u=(q-a)/h;
  const c=h*slopes[i],d=3*(r-p)-2*c-h*slopes[i+1],e=2*(p-r)+c+h*slopes[i+1];
  return {value:stage+p+u*(c+u*(d+u*e)),rate:(c+u*(2*d+3*u*e))/h,curvature:(2*d+6*u*e)/(h*h)};
}
function stageClock(progress:number){
  if(Number.isInteger(progress)||progress>=2)return progress;
  let lo=Math.floor(progress),hi=lo+1;
  for(let i=0;i<48;i++){const m=(lo+hi)/2;if(stagePace(m).value<progress)lo=m;else hi=m}
  return (lo+hi)/2;
}
const stageClamp=(p:number)=>Math.max(0,Math.min(4,p));
const bezier=(points:readonly number[],t:number):number=>{
  const work=[...points];
  for(let n=work.length-1;n>0;n--)for(let i=0;i<n;i++)work[i]+=(work[i+1]-work[i])*t;
  return work[0];
};
/** Quintic from rest; retarget from the current position and velocity.
 * Bounded Bezier control points prevent overshoot beyond the stage domain. */
export function createStageMotion(initial=0){
  let progress=stageClock(stageClamp(initial)),target=progress,velocity=0,acceleration=0;
  let leg:{points:number[];elapsed:number;duration:number;from:number;to:number;sine:boolean;braking?:boolean}|null=null;
  const durations:number[]=[...STAGE_DURATION_MS];
  let easing:'quintic'|'sine'='quintic';
  function seek(value:number){
    progress=target=stageClock(stageClamp(value));velocity=acceleration=0;leg=null;
  }
  function request(value:number,immediate=false){
    value=stageClamp(value);
    if(immediate){seek(value);return}
    value=stageClock(value);
    if(value===target)return;
    target=value;plan();
  }
  function plan(){
    if(Math.abs(target-progress)<1e-9&&Math.abs(velocity)<1e-9){seek(stagePace(target).value);return}
    // A skipped stage still crosses each authored timing segment at its own pace.
    const waypoint=target>progress?Math.min(target,Math.floor(progress+1e-10)+1):Math.max(target,Math.ceil(progress-1e-10)-1);
    const lo=Math.min(progress,waypoint),hi=Math.max(progress,waypoint);
    const duration=Math.max(200,durations.reduce((sum,ms,i)=>sum+ms*Math.max(0,Math.min(hi,i+1)-Math.max(lo,i)),0));
    const lead=velocity*duration/5;
    // Brake locally before reversing or when momentum would overshoot a nearer target.
    // Never compress the duration of a long return merely to keep its control points in bounds.
    if(Math.abs(velocity)>1e-9&&((waypoint-progress)*velocity<=0||Math.abs(2*lead)>Math.abs(waypoint-progress))){
      const room=velocity>0?4-progress:progress;
      const distance=(waypoint-progress)*velocity>0?Math.min(room,Math.abs(waypoint-progress)):room;
      const brake=Math.min(300,2*distance/Math.abs(velocity));
      if(brake<=1e-6){velocity=acceleration=0;plan();return}
      const stop=stageClamp(progress+velocity*brake/2),step=velocity*brake/5;
      leg={points:[progress,progress+step,progress+2*step,stop,stop,stop],
        from:progress,to:stop,elapsed:0,duration:brake,sine:false,braking:true};
    }else{
      leg={points:[progress,progress+lead,progress+2*lead,waypoint,waypoint,waypoint],
        from:progress,to:waypoint,elapsed:0,duration,sine:easing==='sine'&&Math.abs(velocity)<1e-9};
    }
    acceleration=0;
  }
  function advance(delta:number){
    if(!leg)return stagePace(progress).value;
    const r=leg,remaining=Math.max(0,delta)-(r.duration-r.elapsed);
    r.elapsed=Math.min(r.duration,r.elapsed+Math.max(0,delta));
    if(r.elapsed===r.duration){
      if(r.braking||r.to!==target){progress=r.to;velocity=acceleration=0;leg=null;plan();if(remaining>0)return advance(remaining)}
      else seek(stagePace(r.to).value);
      return stagePace(progress).value;
    }
    const t=r.elapsed/r.duration;
    if(r.sine){
      const d=r.to-r.from;
      progress=r.from+d*(1-Math.cos(Math.PI*t))/2;
      velocity=d*Math.PI*Math.sin(Math.PI*t)/(2*r.duration);
      acceleration=d*Math.PI**2*Math.cos(Math.PI*t)/(2*r.duration**2);
    }else{
      const v=r.points.slice(1).map((p,i)=>5*(p-r.points[i])/r.duration);
      const a=v.slice(1).map((p,i)=>4*(p-v[i])/r.duration);
      progress=stageClamp(bezier(r.points,t));velocity=bezier(v,t);acceleration=bezier(a,t);
    }
    return stagePace(progress).value;
  }
  return {get progress(){return stagePace(progress).value},get target(){return stagePace(target).value},get velocity(){return stagePace(progress).rate*velocity},
    get acceleration(){const pace=stagePace(progress);return pace.rate*acceleration+pace.curvature*velocity*velocity},get moving(){return leg!==null},durations,
    get easing(){return easing},set easing(value:'quintic'|'sine'){easing=value},
    request,advance,seek};
}
/** Original center-focus profile, shared by every picker and browser. */
export function pickerFocusScale(offset:number,halfRange:number,reduced=false){
  if(reduced)return 1;
  const d=clamp01(Math.abs(offset)/Math.max(1,halfRange));
  return d<=.4?1.2-.27*d/.4:.93-.17*(d-.4)/.6;
}

export function constructorScrollAt(progress: number, horizontal=0, eased=true){
  const shapeProgress=eased?smooth:clamp01;
  const transition=shapeProgress(progress);
  const turn=Math.PI*clamp01(horizontal);
  const numeralTransition=shapeProgress(progress-1);
  const fillerTransition=shapeProgress(progress-3);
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

/** Full bounding sphere outside the square camera frustum. */
export function outsideFrame(p:DicePose){
 return (Math.max(Math.abs(p.x),Math.abs(p.y))-p.radius)*CAMERA_DISTANCE/(CAMERA_DISTANCE-p.z+p.radius)>CAMERA_HALF_SPAN;
}
const visiblePose=(p:DicePose)=>({...p,visible:!outsideFrame(p)});
// Finite-scale offscreen parking. The six-slot group keeps its identity and relative geometry.
function parkedGroup(group:DicePose){
 return projectedPose(group.x+2.6,group.y,group.z-.45,group.radius,group.t);
}
function parkedVariant(gallery:DicePose){
 return projectedPose(gallery.x,1.15,gallery.z-.25,gallery.radius,gallery.t);
}

/** Same selected D4 survives; six other objects travel out of frame. */
export function constructorDiePose(group: DicePose,index: number,state: ConstructorScroll){
 const p=state.transition,primary=state.shape==='pyramid'?DICE_COUNT:0;
 if(index===0||index===DICE_COUNT){
  const target=shapeGalleryPose(state.turn,index===0?0:1);
  if(p===1)return {...target,visible:true};
  if(index!==primary)return visiblePose(blendDicePose(parkedVariant(target),target,smooth((p-.64)/.36)));
  if(p===0)return {...group,visible:true};
  return visiblePose(blendDicePose(group,target,smooth((p-.60)/.40)));
 }
 if(p===0)return {...group,visible:true};
 const retire=smooth((p-.40)/.48),depth=smooth((p-.30)/.45);
 const parked=parkedGroup(group);
 return visiblePose(projectedPose(group.x+(parked.x-group.x)*retire,group.y,group.z+(parked.z-group.z)*depth,group.radius,group.t));
}

/** The approved numeral orbit, with one hero and six satellites. */
export function numeralOrbitPose(slot: number, elapsedMs: number): DicePose {
  if(slot===-1)return projectedPose(0,0,1.3,.215,0);
  const a=elapsedMs*TAU/32000+slot*TAU/6;
  const tilt=.12, x=.425*Math.cos(a),y=.39*Math.sin(a),z=.18*Math.sin(a);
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
 if(index===inactive)return visiblePose(blendDicePose(base,parkedVariant(base),smooth(p/.44)));
 if(p===1)return {...target,visible:true};
 if(index===0||index===DICE_COUNT){
  // Clear the gallery hero before another die enters the center.
  if(target.z>1)return visiblePose(blendDicePose(base,target,smooth(p/.75)));
  const move=smooth((p-.12)/.52),scale=smooth(p/.32);
  const a=blendDicePose(base,target,move);
  return visiblePose(projectedPose(a.x,a.y,a.z,base.radius+(target.radius-base.radius)*scale,a.t));
 }
 // Travel around the exterior before reentering along the destination's radial lane.
 const theta=Math.atan2(target.y,target.x),startAngle=Math.atan2(base.y,base.x);
 const angle=startAngle+Math.atan2(Math.sin(theta-startAngle),Math.cos(theta-startAngle))*smooth((p-.12)/.32);
 const parkRadius=1.55,parkZ=-.35;
 const lane=projectedPose(parkRadius*Math.cos(angle),parkRadius*Math.sin(angle),parkZ,.035,base.t);
 const from=blendDicePose(base,lane,smooth(p/.12));
 const hero=target.z>1;
 const arrive=smooth((p-.44)/(hero?.42:.56));
 const entry=blendDicePose(from,projectedPose(target.x,target.y,hero?parkZ:target.z,target.radius> .1?.035:target.radius,target.t),arrive);
 const finish=hero?smooth((p-.86)/.14):0;
 return visiblePose(blendDicePose(entry,target,finish));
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

export const INSPECT = {enter:900,exchange:700,exit:900,brake:500,dim:.18,idle:1200,faceTurn:700} as const;
export const GRAB = {delay:220,enter:260,exit:320,dim:.28,scale:1.16} as const;

/** Shared inspection framing; the scene supplies its own visible-area fit. */
export function inspectionPose(pose:DicePose,index:number,selected:number,grab:boolean,fit=1):DicePose {
  if(grab){
    if(index!==selected)return pose;
    const factor=1-pose.z/CAMERA_DISTANCE;
    const radius=Math.min(pose.radius*GRAB.scale,Math.max(pose.radius,(.50-Math.max(Math.abs(pose.screenX),Math.abs(pose.screenY)))*factor));
    return projectedPose(pose.x,pose.y,pose.z,radius,pose.t);
  }
  if(index===selected)return projectedPose(0,0,1.1,.255*fit,pose.t);
  const rear=numeralOrbitPose((index===7?0:index)*6/7,0),z=-.6,factor=1-z/CAMERA_DISTANCE;
  return projectedPose(rear.screenX*factor,-rear.screenY*factor,z,.045,rear.t);
}

// Double-tap is explicit and never delays the initial single-tap focus.
export function createInspectTap(){
 let last:{index:number;time:number;x:number;y:number}|null=null;
 return (index:number|null,time:number,x:number,y:number)=>{
  const slot=index===7?0:index;
  const previous=last;
  if(previous&&time>=previous.time&&time-previous.time<=320&&Math.hypot(x-previous.x,y-previous.y)<=32&&(slot===previous.index||slot===null)){
   last=null;return {kind:'inspect' as const,index:previous.index};
  }
  last=slot===null?null:{index:slot,time,x,y};
  return slot===null?null:{kind:'focus' as const,index:slot};
 };
}
export function inspectNeighbor(index:number,direction:number){
 return ((index===7?0:index)+Math.sign(direction)+DICE_COUNT)%DICE_COUNT;
}
