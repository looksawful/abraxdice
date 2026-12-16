import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PATH, PATHS, TAU, PERIOD_MS, poseAt, spinAt, morphPoseAt, createPathMorph, MORPH_MS, morphDuration, createDiceMotion } from '../src/lib/diceMotion.ts';

test('four closed paths give every die the same front-center position in turn', () => {
  assert.equal(PATHS.length, 4);
  for (const { id } of PATHS) {
    for (let i=0; i<7; i++) {
      const phase = -(i-5)*TAU/7;
      const front=poseAt(id,phase,i);
      assert.ok(Math.hypot(front.x,front.y)<1e-10);
      assert.ok(front.z>=1.35 && front.screenRadius>.30);
      const back=poseAt(id,phase+Math.PI,i);
      assert.ok(back.z<=-1.35 && back.screenRadius<.04);
      const loop=poseAt(id,phase+TAU,i);
      for(const key of ['x','y','z','radius']) assert.ok(Math.abs(loop[key]-front[key])<1e-10);
    }
  }
});

test('all seven bounding spheres stay inside the mobile composition and separate in 3D', () => {
  for(const {id} of PATHS){
    for(let n=0;n<720;n++){
      const poses=Array.from({length:7},(_,i)=>poseAt(id,n*TAU/720,i));
      for(let i=0;i<7;i++){
        const a=poses[i];
        // Conservative bound at the closest side of the sphere.
        assert.ok((Math.max(Math.abs(a.x),Math.abs(a.y))+a.radius)*3/(3-a.z-a.radius)<.5,id);
        for(let j=0;j<i;j++){
          const b=poses[j];
          assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>a.radius+b.radius,id);
        }
      }
    }
  }
});

test('seven independent spins continue through a full path cycle without resetting', () => {
  const orientations=Array.from({length:7},(_,i)=>spinAt(i,0));
  const later=Array.from({length:7},(_,i)=>spinAt(i,1000));
  const rotations=orientations.map((q,i)=>Math.abs(q.reduce((sum,v,j)=>sum+v*later[i][j],0)));
  assert.equal(new Set(rotations.map(v=>v.toFixed(5))).size,7);
  for(let i=0;i<7;i++){
    const q=spinAt(i,PERIOD_MS),next=spinAt(i,PERIOD_MS+1);
    assert.ok(Math.abs(Math.hypot(...q)-1)<1e-10);
    assert.ok(Math.abs(q.reduce((sum,v,j)=>sum+v*next[j],0))>.99999);
    assert.ok(Math.abs(q.reduce((sum,v,j)=>sum+v*orientations[i][j],0))<.99999);
  }
});


test('deeper expanded paths increase mean distance between consecutive dice', () => {
  const priorMean={eight:.601,tilted:.575,ribbon:.572,trefoil:.531};
  for(const {id} of PATHS){
    let total=0;
    for(let n=0;n<720;n++){
      const poses=Array.from({length:7},(_,i)=>poseAt(id,n*TAU/720,i));
      for(let i=0;i<7;i++){
        const a=poses[i], b=poses[(i+1)%7];
        total+=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
      }
    }
    assert.ok(total/(720*7)>priorMean[id]*1.4,id);
  }
});


test('every ordered path morph preserves the moving center, viewport and sphere separation', () => {
  for(const from of PATHS) for(const to of PATHS){
    for(let n=0;n<=40;n++){
      const progress=n/40;
      for(let f=0;f<360;f++){
        const phase=f*TAU/360;
        const poses=Array.from({length:7},(_,i)=>morphPoseAt(from.id,to.id,progress,phase,i));
        for(let i=0;i<7;i++){
          const a=poses[i];
          assert.ok((Math.max(Math.abs(a.x),Math.abs(a.y))+a.radius)*3/(3-a.z-a.radius)<.5,from.id+' '+to.id);
          for(let j=0;j<i;j++){
            const b=poses[j];
            assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>a.radius+b.radius,from.id+' '+to.id);
          }
          if(n===0 || n===40){
            const expected=poseAt(n===0?from.id:to.id,phase,i);
            for(const key of ['x','y','z','radius'])assert.ok(Math.abs(a[key]-expected[key])<1e-10);
          }
        }
      }
    }
  }
});

test('rapid selection retains the latest target without resetting or jumping mid-morph', () => {
  const flow=createPathMorph('ribbon', x=>x);
  flow.request('eight');
  const duration=morphDuration('ribbon','eight');
  flow.advance(duration*.35);
  const mid=flow.pose(.7,3);
  flow.request('tilted');
  flow.request('trefoil');
  assert.deepEqual(flow.pose(.7,3),mid);
  flow.advance(duration*.65);
  assert.deepEqual(flow.pose(.7,3),poseAt('eight',.7,3));
  flow.advance(MORPH_MS);
  assert.deepEqual(flow.pose(.7,3),poseAt('trefoil',.7,3));
  flow.request('ribbon',true);
  assert.deepEqual(flow.pose(.7,3),poseAt('ribbon',.7,3));
});


test('difficult morphs keep the direct centerline and only gently separate rear dice', () => {
  for (const other of ['tilted','ribbon']) {
    for(const [from,to] of [['eight',other],[other,'eight']]){
      for(let f=0;f<360;f++) for(let n=0;n<=40;n++){
        const phase=f*TAU/360,p=n/40;
        const a=poseAt(from,phase,5),b=poseAt(to,phase,5);
        const q=morphPoseAt(from,to,p,phase,5);
        const dx=q.x-(a.x+(b.x-a.x)*p);
        const dy=q.y-(a.y+(b.y-a.y)*p);
        assert.ok(Math.hypot(dx,dy)<.10);
        assert.ok(Math.abs(q.z-a.z)<1e-10);
        if(Math.cos(phase)>.9)assert.ok(Math.hypot(dx,dy)<.001);
      }
    }
  }
});

test('difficult morphs have gentle screen acceleration throughout the moving transition', () => {
  const dt=1000/120;
  for(const other of ['tilted','ribbon'])for(const [from,to] of [['eight',other],[other,'eight']]){
    const duration=morphDuration(from,to);
    assert.ok(duration>=2400);
    let peak=0;
    for(let i=0;i<72;i++){
      const phase=i*TAU/72;
      const flow=createPathMorph(from,x=>(1-Math.cos(Math.PI*x))/2);
      let older=flow.pose(phase-TAU*dt/PERIOD_MS,5);
      let previous=flow.pose(phase,5);
      flow.request(to);
      for(let k=1;k<=Math.ceil(duration/dt)+2;k++){
        flow.advance(dt);
        const q=flow.pose(phase+k*TAU*dt/PERIOD_MS,5);
        peak=Math.max(peak,Math.hypot(q.screenX-2*previous.screenX+older.screenX,q.screenY-2*previous.screenY+older.screenY)/(dt/1000)**2);
        older=previous;previous=q;
      }
    }
    assert.ok(peak<1.3,from+' '+to+' acceleration '+peak);
  }
  assert.equal(morphDuration('ribbon','trefoil'),MORPH_MS);
});

// Approved baseline b3570da: representative positions, all directed blends, and all spins.
test('approved motion fingerprint remains unchanged', () => {
  const expected = [[0.2232157,0.4358323,-0.4030119,0.052,0.1967807,-0.3842175,0.0458418],[-0.3997664,-0.2049845,-0.4030119,0.052,-0.3524229,0.1807086,0.0458418],[-0.4796135,-0.224551,-0.4030119,0.052,-0.4228138,0.1979579,0.0458418],[-0.0991754,-0.1265464,-0.6232762,0.052,-0.0821152,0.1047779,0.043055],[0.0194695,0.1719729,-0.4030119,0.052,0.0171638,-0.1516065,0.0458418],[-0.0100739,0.1647333,-0.4030119,0.052,-0.0088809,-0.1452242,0.0458418],[0.103931,0.2277522,-0.4845097,0.052,0.0894798,-0.196084,0.0447696],[-0.1425058,0.0053605,-0.4030119,0.052,-0.1256291,-0.0047257,0.0458418],[-0.4293098,-0.2122241,-0.4030119,0.052,-0.3784675,0.1870908,0.0458418],[-0.2885477,-0.1759624,-0.4845097,0.052,-0.2484261,0.1514954,0.0447696],[-0.1928095,-0.0069664,-0.4030119,0.052,-0.1699754,0.0061414,0.0458418],[-0.4500701,-0.2173114,-0.4030119,0.052,-0.3967692,0.1915756,0.0458418],[-0.3388514,-0.1882893,-0.4845097,0.052,-0.2917352,0.1621083,0.0447696],[0.0201093,0.0815337,-0.5417784,0.052,0.0170333,-0.0690617,0.0440457],[-0.210394,-0.1555685,-0.5417784,0.052,-0.1782105,0.1317715,0.0440457],[-0.2399375,-0.1628081,-0.5417784,0.052,-0.2032347,0.1379037,0.0440457],[-0.2238705,0.6396301,0.1790964,0.7132179],[0.2061148,0.3584606,-0.1120189,0.9035898],[-0.5114373,0.708144,0.1573653,0.4606518],[0.2379574,0.5354041,0.3866808,0.7121774],[0.5288451,0.755493,-0.2870873,0.2591025],[-0.2025198,0.5329468,0.0639536,0.8190625],[0.3194707,0.7454316,0.5324511,0.242417]];
  const pose = q => [q.x,q.y,q.z,q.radius,q.screenX,q.screenY,q.screenRadius];
  const actual = [];
  for(const {id} of PATHS)actual.push(pose(poseAt(id,.83,2)));
  for(const {id:from} of PATHS)for(const {id:to} of PATHS)if(from!==to)actual.push(pose(morphPoseAt(from,to,.37,.83,2)));
  for(let i=0;i<7;i++)actual.push(spinAt(i,1379));
  assert.equal(actual.length,expected.length);
  actual.forEach((row,i)=>row.forEach((value,j)=>assert.ok(Math.abs(value-expected[i][j])<1e-7)));
});


test('shared motion controller composes orbit, blend and independent spin on one clock', () => {
  const ease=x=>(1-Math.cos(Math.PI*x))/2;
  const motion=createDiceMotion('ribbon',ease);
  const oldFlow=createPathMorph('ribbon',ease);
  let phase=0,elapsed=0;
  const tick=(delta)=>{
    phase=(phase+delta*TAU/PERIOD_MS)%TAU;
    elapsed+=delta;
    oldFlow.advance(delta);
    motion.advance(delta);
    for(let i=0;i<7;i++){
      assert.deepEqual(motion.sample(i),{pose:oldFlow.pose(phase,i),quaternion:spinAt(i,elapsed)});
    }
    assert.equal(motion.current,oldFlow.current);
    assert.equal(motion.transitioning,oldFlow.transitioning);
  };
  tick(0);
  for(const name of ['eight','tilted','ribbon','trefoil','eight']){
    motion.request(name);oldFlow.request(name);
    for(let j=0;j<90;j++)tick(33);
  }
  motion.request('ribbon',true);oldFlow.request('ribbon',true);
  tick(0);
  for(let i=0;i<1000;i++)tick(33);
});

test('the constructor completes each closed path before morphing to the next in author order', () => {
  const flow=createDiceMotion(DEFAULT_PATH,x=>x,{cyclePaths:true});
  const order=['ribbon','trefoil','eight','tilted','ribbon'];
  for(let i=0;i<order.length-1;i++){
    const from=order[i],to=order[i+1];
    flow.advance(PERIOD_MS-1);
    assert.equal(flow.current,from);
    assert.equal(flow.transitioning,false);
    flow.advance(4000,false); // other constructor stages do not spend orbit time
    assert.equal(flow.transitioning,false);
    flow.advance(1);
    assert.equal(flow.transitioning,true);
    assert.equal(flow.target,to);
    flow.advance(morphDuration(from,to));
    assert.equal(flow.current,to);
    assert.equal(flow.transitioning,false);
  }
  flow.advance(PERIOD_MS-100);
  flow.request('eight');
  flow.advance(morphDuration('ribbon','eight'));
  flow.advance(1000);
  assert.equal(flow.current,'eight');
  assert.equal(flow.transitioning,false,'manual request starts a fresh cycle');
});

test('color focus rephases the same orbit, holds the chosen die and resumes without a jump', () => {
  const flow=createDiceMotion('ribbon',x=>x,{cyclePaths:true});
  flow.advance(1800);
  const before=Array.from({length:7},(_,i)=>flow.sample(i));
  flow.focusDie(2);
  assert.deepEqual(Array.from({length:7},(_,i)=>flow.sample(i)),before);
  flow.advance(2200);
  const center=flow.sample(2).pose;
  assert.ok(Math.hypot(center.screenX,center.screenY)<1e-9 && center.screenRadius>.30);
  const held=Array.from({length:7},(_,i)=>flow.sample(i));
  flow.advance(700);
  for(let i=0;i<7;i++){
    assert.deepEqual(flow.sample(i).pose,held[i].pose);
    assert.notDeepEqual(flow.sample(i).quaternion,held[i].quaternion);
  }
  flow.advance(3000);
  assert.notDeepEqual(flow.sample(2).pose,held[2].pose);
  assert.equal(flow.current,'ribbon');
});

test('another color tap retargets from the current pose; stage exit cancels the hold', () => {
  const flow=createDiceMotion('eight',x=>x);
  flow.focusDie(1);
  flow.advance(500);
  const mid=Array.from({length:7},(_,i)=>flow.sample(i));
  flow.focusDie(4);
  assert.deepEqual(Array.from({length:7},(_,i)=>flow.sample(i)),mid);
  flow.advance(2200);
  assert.ok(Math.hypot(flow.sample(4).pose.screenX,flow.sample(4).pose.screenY)<1e-9);
  flow.advance(200,false);
  const frozen=flow.sample(4).pose;
  flow.advance(1000);
  assert.notDeepEqual(flow.sample(4).pose,frozen);
  flow.focusDie(0,true);
  assert.ok(Math.hypot(flow.sample(0).pose.screenX,flow.sample(0).pose.screenY)<1e-9);
});

test('filler review holds the current front die for one horizontal turn despite rapid changes', () => {
  const flow=createDiceMotion('tilted',x=>x);
  flow.advance(1700);
  const offset=flow.focusOffset(3); // returning from Numerals with D12 focused
  assert.equal(flow.reviewFiller(offset),3);
  flow.advance(300);
  assert.equal(flow.reviewFiller(offset),3);
  flow.advance(400);
  const center=flow.sample(3,offset);
  assert.ok(Math.hypot(center.pose.screenX,center.pose.screenY)<1e-9);
  const poses=Array.from({length:7},(_,i)=>flow.sample(i,offset).pose);
  const dot=(a,b)=>Math.abs(a.reduce((s,v,i)=>s+v*b[i],0));
  flow.advance(1100);
  const half=flow.sample(3,offset).quaternion;
  const [x,y,z,w]=center.quaternion,[a,b,c,d]=half;
  assert.ok(dot(half,center.quaternion)<1e-8,'half turn is 180 degrees');
  assert.ok(Math.abs(-d*x+a*w-b*z+c*y)<1e-8 && Math.abs(-d*z-a*y+b*x+c*w)<1e-8,'world Y axis only');
  assert.equal(flow.reviewFiller(offset),3);
  assert.deepEqual(Array.from({length:7},(_,i)=>flow.sample(i,offset).pose),poses);
  flow.advance(1100);
  assert.ok(dot(flow.sample(3,offset).quaternion,center.quaternion)>.999999,'360 degrees restores orientation');
  assert.deepEqual(Array.from({length:7},(_,i)=>flow.sample(i,offset).pose),poses);
  flow.advance(750);
  assert.notDeepEqual(flow.sample(3,offset).pose,center.pose);
});

test('filler selects the next approaching die after the previous die has passed; cancel preserves orientation', () => {
  const flow=createDiceMotion('trefoil',x=>x);
  flow.advance(1000);
  const baseline=Array.from({length:7},(_,i)=>flow.sample(i));
  // D20 is still largest, but has already passed the center. D10 is next.
  assert.ok(baseline[5].pose.screenRadius>baseline[4].pose.screenRadius);
  const next=4;
  assert.equal(flow.reviewFiller(),next);
  assert.deepEqual(Array.from({length:7},(_,i)=>flow.sample(i)),baseline);
  flow.advance(1500);
  const during=flow.sample(next);
  flow.cancelFocus();
  const released=flow.sample(next);
  assert.deepEqual(released.pose,during.pose);
  assert.ok(Math.abs(released.quaternion.reduce((sum,v,i)=>sum+v*during.quaternion[i],0))>.999999);
  flow.advance(750);
  assert.notDeepEqual(flow.sample(next).pose,during.pose);
  const reduced=flow.reviewFiller(0,true);
  assert.ok(Math.hypot(flow.sample(reduced).pose.screenX,flow.sample(reduced).pose.screenY)<1e-9);
});

// Track the actual orbit parameter, unwrapping the 2π seam between frames.
// A closed curve naturally changes screen direction; its timeline may not reverse.
function advanceForward(flow,delta,offset=0){
  const before=flow.sample(5,offset).pose.t;
  flow.advance(delta);
  const after=flow.sample(5,offset).pose.t;
  const step=((after-before+Math.PI)%TAU+TAU)%TAU-Math.PI;
  assert.ok(step>=-1e-10,'orbit moved backward by '+step);
}

function advanceUntilFront(flow,index){
  for(let ms=0;ms<4000;ms+=5){
    advanceForward(flow,5);
    const {screenX,screenY,screenRadius}=flow.sample(index).pose;
    if(Math.hypot(screenX,screenY)<1e-9&&screenRadius>.30)return;
  }
  assert.fail('die '+index+' did not reach the front');
}

test('Filler always reviews the next die, even just before the center and at the loop seam', () => {
  for(const {id} of PATHS)for(const [elapsed,next] of [[1,4],[1000,4],[PERIOD_MS/7-5,4],[PERIOD_MS/7+1,3],[PERIOD_MS-5,5]]){
    const flow=createDiceMotion(id,x=>x);
    flow.advance(elapsed);
    assert.equal(flow.reviewFiller(),next,id+' at '+elapsed);
    advanceUntilFront(flow,next);
    assert.equal(flow.reviewFiller(),next,'another filler change retains the active review');
    for(let ms=0;ms<3300;ms+=11)advanceForward(flow,11);
  }
});

test('Color takes the shorter arc and retargets from the current pose on every path', () => {
  for(const {id} of PATHS){
    const flow=createDiceMotion(id,x=>x);
    flow.advance(1000);
    flow.focusDie(5);
    const v=flow.velocity;assert.ok(v>0);
    flow.advance(5);assert.ok(flow.velocity>0&&flow.velocity<v,'brake from actual velocity');
    flow.advance(245);assert.ok(Math.abs(flow.velocity)<1e-10);
    for(let ms=0;ms<150;ms+=5){
      const before=flow.focusOffset(5);flow.advance(5);
      assert.ok(flow.focusOffset(5)>before&&flow.focusOffset(5)<=0);
    }
    const beforeRetarget=flow.sample(5);
    flow.focusDie(4);
    assert.deepEqual(flow.sample(5),beforeRetarget);
    flow.advance(250);
    advanceUntilFront(flow,4);
    for(let ms=0;ms<3300;ms+=11)advanceForward(flow,11);
  }
});

test('Color brings D20 back to the center within 1.2 seconds including physical braking', () => {
  for(const {id} of PATHS){
    const flow=createDiceMotion(id,x=>x);
    flow.advance(1000);
    flow.focusDie(5);
    flow.advance(1200);
    assert.ok(Math.abs(flow.focusOffset(5))<1e-9,id);
  }
});

import { createStageMotion, pickerFocusScale, STAGE_DURATION_MS } from '../src/lib/diceMotion.ts';

test('stage motion has authored timing, smooth endpoints and no overshoot',()=>{
 const motion=createStageMotion(0);
 motion.request(1);
 assert.equal(motion.progress,0);
 motion.advance(STAGE_DURATION_MS[0]/4);
 assert.ok(motion.progress>0&&motion.progress<.3);
 motion.advance(STAGE_DURATION_MS[0]/4);assert.ok(Math.abs(motion.progress-.45)<1e-8);
 motion.advance(STAGE_DURATION_MS[0]/2);assert.equal(motion.progress,1);assert.equal(motion.velocity,0);
 motion.request(2);motion.advance(STAGE_DURATION_MS[1]);assert.equal(motion.progress,2);
});
test('retargeting a stage preserves position and velocity, then reverses without overshoot',()=>{
 const motion=createStageMotion(0);motion.request(1);motion.advance(400);
 const p=motion.progress,v=motion.velocity;
 motion.request(0);assert.equal(motion.progress,p);assert.equal(motion.velocity,v);
 motion.advance(16);assert.ok(motion.progress>p,'brakes before reversing');
 for(let i=0;i<150;i++){motion.advance(16);assert.ok(motion.progress>=0&&motion.progress<=4);}
 assert.equal(motion.progress,0);assert.equal(motion.velocity,0);
 motion.request(4,true);assert.equal(motion.progress,4);assert.equal(motion.velocity,0);
});
test('picker focus preserves the original center and edge scale profile',()=>{
 assert.equal(pickerFocusScale(0,200),1.2);
 assert.ok(Math.abs(pickerFocusScale(80,200)-.93)<1e-9);
 assert.equal(pickerFocusScale(200,200),.76);
 assert.equal(pickerFocusScale(-200,200),.76);
 assert.equal(pickerFocusScale(0,200,true),1);
});

test('partial stage orbit weight decelerates group while independent spin keeps real time',()=>{
 const flow=createDiceMotion('ribbon',x=>x),half=createDiceMotion('ribbon',x=>x);
 flow.advance(1000,.5);half.advance(500);
 assert.ok(Math.abs(flow.sample(0).pose.t-half.sample(0).pose.t)<1e-9);
 const q=flow.sample(0).quaternion,expected=spinAt(0,1000);
 assert.ok(Math.abs(q.reduce((sum,v,i)=>sum+v*expected[i],0))>.999999);
});

test('near-edge reversal brakes locally instead of compressing a multi-stage return',()=>{
 const motion=createStageMotion(3);
 motion.request(4);motion.advance(1050);
 const start=motion.progress,v=motion.velocity;
 motion.request(0);assert.equal(motion.progress,start);assert.equal(motion.velocity,v);
 for(let i=0;i<440;i++){
  const p=motion.progress;motion.advance(16);
  // Font/Ink is the same spatial scene; its short UI-only leg has no geometry change.
  const geometry=p=>Math.min(p,2)+Math.max(0,p-3);
  assert.ok(Math.abs(geometry(motion.progress)-geometry(p))<.06,'no fast multi-stage spatial jump at boundary');
  assert.ok(motion.progress>=0&&motion.progress<=4);
 }
 assert.equal(motion.progress,0);
});

import { createInspectTap, inspectNeighbor, inspectionPose, GRAB } from '../src/lib/diceMotion.ts';

test('both scenes share inspection framing and temporary grab',()=>{
 const source=poseAt('ribbon',0,5);
 const front=inspectionPose(source,5,5,false);
 assert.equal(front.x,0);assert.equal(front.y,0);assert.equal(front.z,1.1);
 assert.ok(front.screenRadius>source.screenRadius);
 const grab=inspectionPose(source,5,5,true);
 assert.equal(grab.x,source.x);assert.equal(grab.y,source.y);
 assert.ok(grab.radius>=source.radius&&grab.radius<=source.radius*GRAB.scale);
 assert.deepEqual(inspectionPose(source,4,5,true),source);
 assert.equal(inspectionPose(source,4,5,false).z,-.6);
});

test('inspection requires two nearby taps on the same moving target within the interval',()=>{
 const tap=createInspectTap();
 assert.deepEqual(tap(2,100,50,50),{kind:'focus',index:2});
 assert.deepEqual(tap(2,300,65,56),{kind:'inspect',index:2});
 assert.deepEqual(tap(4,500,40,40),{kind:'focus',index:4});
 assert.deepEqual(tap(1,580,120,40),{kind:'focus',index:1});
 assert.deepEqual(tap(null,680,122,40),{kind:'inspect',index:1});
 assert.deepEqual(tap(3,1000,40,40),{kind:'focus',index:3});
 assert.deepEqual(tap(3,1400,40,40),{kind:'focus',index:3});
});
test('inspection navigation wraps seven logical dice, never exposing the inactive D4',()=>{
 assert.equal(inspectNeighbor(6,1),0);
 assert.equal(inspectNeighbor(0,-1),6);
 assert.equal(inspectNeighbor(7,1),1);
});

test('explicit group steps reverse velocity continuously, preserve local spin and keep direction after hold',()=>{
 for(const {id} of PATHS){
  const flow=createDiceMotion(id,x=>x),control=createDiceMotion(id,x=>x);
  flow.advance(1000);control.advance(1000);
  const before=flow.sample(5),v=flow.velocity;
  assert.equal(flow.stepGroup(-1),5);
  assert.equal(flow.direction,-1);assert.equal(flow.velocity,v);
  assert.deepEqual(flow.sample(5),before);
  flow.advance(10);control.advance(10);
  assert.ok(flow.velocity>0,'reverse first brakes actual forward velocity');
  assert.deepEqual(flow.sample(5).quaternion,control.sample(5).quaternion);
  flow.advance(1600);assert.ok(Math.abs(flow.focusOffset(5))<1e-8);
  flow.advance(4000);assert.ok(flow.velocity<0);
  const phase=flow.sample(5).pose.t;flow.advance(100);
  assert.ok(flow.sample(5).pose.t<phase);
 }
});
test('directed group navigation follows phase order and wraps logical slots, preserving filler offset',()=>{
 const flow=createDiceMotion('ribbon',x=>x);
 flow.focusDie(0,true);
 assert.equal(flow.stepGroup(1,0,true),6);
 assert.equal(flow.stepGroup(-1,0,true),0);
 const offset=flow.focusOffset(3);
 assert.equal(flow.stepGroup(-1,offset,true),4);
 assert.ok(Math.abs(flow.focusOffset(4,offset))<1e-8);
 assert.equal(flow.direction,-1);
 flow.advance(1000);
 const expected=Array.from({length:7},(_,i)=>({i,d:(( -flow.focusOffset(i,offset)%TAU)+TAU)%TAU})).sort((a,b)=>a.d-b.d)[0].i;
 assert.equal(flow.reviewFiller(offset,true),expected);
});
test('reverse orbit does not reverse morph clocks or the signed direction of local face spin',()=>{
 const a=createDiceMotion('ribbon',x=>x),b=createDiceMotion('ribbon',x=>x);
 a.stepGroup(-1,0,true);a.request('eight');b.request('eight');
 for(let n=0;n<200;n++){a.advance(33);b.advance(33);assert.deepEqual(a.sample(2).quaternion,b.sample(2).quaternion)}
 assert.equal(a.current,'eight');assert.equal(a.direction,-1);assert.ok(a.velocity<0);
});

test('cancelled focus retains actual velocity instead of snapping on a stage handoff',()=>{
 const flow=createDiceMotion('ribbon',x=>x);
 flow.advance(1000);flow.focusDie(5);flow.advance(400);
 const v=flow.velocity,p=flow.sample(5).pose;
 assert.ok(v<0);flow.cancelFocus();
 assert.equal(flow.velocity,v);assert.deepEqual(flow.sample(5).pose,p);
 flow.advance(5);assert.ok(flow.velocity<0);
 flow.advance(1000);assert.ok(flow.velocity>0);assert.equal(flow.direction,1);
});
test('reversal resets only the partial stable path budget, not an active morph',()=>{
 const flow=createDiceMotion('ribbon',x=>x,{cyclePaths:true});
 flow.advance(PERIOD_MS-100);
 flow.stepGroup(-1,0,true);flow.advance(1000);
 assert.equal(flow.transitioning,false);
 flow.request('eight');flow.advance(500);
 flow.stepGroup(1,0,true);
 assert.equal(flow.transitioning,true);assert.equal(flow.target,'eight');
 flow.advance(3000);assert.equal(flow.current,'eight');
});

test('explicit navigation is based on actual phase after a tap, and pending slot during a same-direction gesture burst',()=>{
 const flow=createDiceMotion('ribbon',x=>x);
 flow.focusDie(6);
 assert.equal(flow.stepGroup(1),4,'a tap must not enqueue a full lap or reselect the centered cube');
 assert.equal(flow.stepGroup(1),3);
 assert.equal(flow.stepGroup(1),2);
 assert.equal(flow.stepGroup(-1),6,'reversal finds the first actual upcoming cube');
});
