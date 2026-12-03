import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CAMERA_HALF_SPAN, CAMERA_DISTANCE, PATHS, createDiceMotion, constructorScrollAt, constructorDiePose, shapeGalleryPose, constructorFocusProgress, numeralOrbitPose, numeralStagePose, facePreviewOrder, facePreviewAt, numeralSwapPose, fillerStagePose} from '../src/lib/diceMotion.ts';

test('vertical stages and horizontal shape selection are independent',()=>{
 assert.deepEqual(constructorScrollAt(0),{stage:'color',transition:0,numeralTransition:0,fillerTransition:0,turn:0,shape:'crystal'});
 assert.deepEqual(constructorScrollAt(1),{stage:'shape',transition:1,numeralTransition:0,fillerTransition:0,turn:0,shape:'crystal'});
 assert.equal(constructorScrollAt(2).stage,'numerals');
 assert.equal(constructorScrollAt(2).numeralTransition,1);
 assert.equal(constructorScrollAt(3).stage,'numerals');
 assert.deepEqual(constructorScrollAt(2),constructorScrollAt(2.5));
 assert.deepEqual(constructorScrollAt(2),constructorScrollAt(3));
 assert.equal(constructorScrollAt(3).fillerTransition,0);
 assert.equal(constructorScrollAt(4).stage,'filler');
 assert.equal(constructorScrollAt(4).fillerTransition,1);
 assert.deepEqual(constructorScrollAt(5),constructorScrollAt(4));
 assert.equal(constructorScrollAt(3.5).fillerTransition,.5);
 assert.deepEqual(constructorScrollAt(-1),constructorScrollAt(0));
 assert.deepEqual(constructorScrollAt(1,1),{stage:'shape',transition:1,numeralTransition:0,fillerTransition:0,turn:Math.PI,shape:'pyramid'});
 assert.equal(constructorScrollAt(1,.5).turn,Math.PI/2);
 assert.equal(constructorScrollAt(.5,1).transition,constructorScrollAt(.5,0).transition);
 assert.equal(constructorScrollAt(1,-1).shape,'crystal');
 assert.equal(constructorScrollAt(1,2).shape,'pyramid');
});

test('both D4 variants travel on opposite points of a real tilted circle',()=>{
 for(let i=0;i<=200;i++){
  const t=Math.PI*i/200,a=shapeGalleryPose(t,0),b=shapeGalleryPose(t,1);
  assert.ok(Math.abs(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)-.6)<1e-10);
  assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>a.radius+b.radius);
  for(const p of [a,b])assert.ok((Math.max(Math.abs(p.x),Math.abs(p.y))+p.radius)*3/(3-p.z-p.radius)<.5);
 }
 const a=shapeGalleryPose(0,0),b=shapeGalleryPose(0,1);
 assert.ok(a.z>b.z && a.screenRadius>b.screenRadius*3);
 assert.ok(Math.abs(b.screenY-a.screenY)>a.screenRadius+b.screenRadius,'rear form remains readable');
 assert.deepEqual(shapeGalleryPose(Math.PI,0),shapeGalleryPose(0,1));
});

test('the same D4 flows from any path into the gallery; other six park outside the frame at finite scale',()=>{
 for(const {id} of PATHS){
  const flow=createDiceMotion(id,x=>x);
  for(const dt of [0,500,4500,21000]){
   flow.advance(dt);
   const initial=flow.sample(0);
   const offset=flow.focusOffset(0);
   const focused=flow.sample(0,offset);
   assert.ok(Math.hypot(focused.pose.x,focused.pose.y)<1e-10);
   assert.deepEqual(constructorDiePose(initial.pose,0,constructorScrollAt(0)),{...initial.pose,visible:true});
   const front=constructorDiePose(focused.pose,0,constructorScrollAt(1));
   assert.deepEqual(front,{...shapeGalleryPose(0,0),visible:true});
   for(let i=1;i<7;i++){
    const parked=constructorDiePose(flow.sample(i,offset).pose,i,constructorScrollAt(1));
    assert.ok(parked.radius>=.025,'parked cube retains nonzero scale');
    assert.ok(outsideFrame(parked),'parked cube clears the entire canvas');
   }
   const q=flow.sample(0).quaternion;
   flow.advance(100,false);
   assert.deepEqual(flow.sample(0).pose,initial.pose);
   assert.notDeepEqual(flow.sample(0).quaternion,q);
  }
 }
});


test('group-to-gallery transition retains finite radii and separates visible spheres',()=>{
 for(const {id} of PATHS){
  const flow=createDiceMotion(id,x=>x);
  for(let n=0;n<72;n++){
   flow.advance(28000/72);
   for(let j=0;j<=100;j++){
    const state=constructorScrollAt(j/100);
    const offset=flow.focusOffset(0)*constructorFocusProgress(state);
    const poses=Array.from({length:8},(_,i)=>constructorDiePose(flow.sample(i===7?0:i,offset).pose,i,state)).filter(p=>p.visible);
    for(const a of poses)assert.ok(a.radius>=.025);
    for(let i=0;i<poses.length;i++)for(let j=0;j<i;j++){
     const a=poses[i],b=poses[j];
     if(!outsideFrame(a)&&!outsideFrame(b))assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>a.radius+b.radius,JSON.stringify({path:id,step:j,a,b}));
    }
   }
  }
 }
});


test('the chosen Pyramid survives the return to Color and stays selected on reentry',()=>{
 const flow=createDiceMotion('ribbon',x=>x);
 const pose=flow.sample(0).pose;
 assert.equal(constructorDiePose(pose,0,constructorScrollAt(0,1)).visible,false);
 assert.deepEqual(constructorDiePose(pose,7,constructorScrollAt(0,1)),{...pose,visible:true});
 assert.deepEqual(constructorDiePose(pose,7,constructorScrollAt(1,1)),{...shapeGalleryPose(Math.PI,1),visible:true});
 for(let j=0;j<=100;j++){
  const state=constructorScrollAt(j/100,1);
  const offset=flow.focusOffset(0)*constructorFocusProgress(state);
  const poses=Array.from({length:8},(_,i)=>constructorDiePose(flow.sample(i===7?0:i,offset).pose,i,state)).filter(p=>p.visible);
  for(let i=0;i<poses.length;i++)for(let k=0;k<i;k++){
   const a=poses[i],b=poses[k];
   if(!outsideFrame(a)&&!outsideFrame(b))assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>a.radius+b.radius);
  }
 }
});


test('the numeral orbit keeps the focus and six satellites inside the scene',()=>{
 {
  for(let t=0;t<120000;t+=137){
   const poses=Array.from({length:7},(_,i)=>numeralOrbitPose(i-1,t));
   assert.ok(poses[0].screenRadius>.35);
   for(const a of poses)assert.ok((Math.max(Math.abs(a.x),Math.abs(a.y))+a.radius)*3/(3-a.z-a.radius)<.5);
   for(let i=1;i<7;i++){
    const a=poses[i];assert.ok(a.z<poses[0].z && a.radius<.05);
    for(let j=0;j<i;j++){
     const b=poses[j];assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>a.radius+b.radius);
    }
   }
  }
 }
});

test('face preview visits every real face, then pauses before turning again',()=>{
 const normals=[[1,0,0],[0,1,0],[-1,0,0],[0,-1,0],[0,0,1],[0,0,-1]];
 const order=facePreviewOrder(normals);
 assert.equal(new Set(order).size,normals.length);
 assert.deepEqual(facePreviewAt(0,order),{from:order[0],to:order[0],mix:0});
 assert.deepEqual(facePreviewAt(1000,order),{from:order[0],to:order[0],mix:0});
 const turning=facePreviewAt(1550,order);
 assert.equal(turning.from,order[0]);assert.equal(turning.to,order[1]);
 assert.ok(turning.mix>0&&turning.mix<1);
 assert.deepEqual(facePreviewAt(1900,order),{from:order[1],to:order[1],mix:0});
});

test('numeral stage retains the chosen D4, restores all seven and keeps the other D4 hidden',()=>{
 for(const horizontal of [0,1]){
  const state=constructorScrollAt(2,horizontal),flow=createDiceMotion('ribbon',x=>x);
  const a=Array.from({length:8},(_,i)=>numeralStagePose(constructorDiePose(flow.sample(i===7?0:i).pose,i,state),i,state,numeralOrbitPose(i===5?-1:i===6?5:i===7?0:i,0)));
  assert.equal(a.filter(p=>p.visible).length,7);
  assert.equal(a[horizontal?0:7].visible,false);
  assert.ok(a[5].screenRadius>.35);
 }
});


test('focus exchange travels around the other die rather than through it',()=>{
 for(let slot=0;slot<6;slot++)for(let time=0;time<32000;time+=1600){
  const hero=numeralOrbitPose(-1,time),satellite=numeralOrbitPose(slot,time);
  for(let i=0;i<=100;i++){
   const p=i/100,a=numeralSwapPose(hero,satellite,p),b=numeralSwapPose(satellite,hero,p);
   assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>a.radius+b.radius);
   for(const q of [a,b])assert.ok((Math.max(Math.abs(q.x),Math.abs(q.y))+q.radius)*3/(3-q.z-q.radius)<.5);
  }
 }
});


test('the actual D20 cycles through all twenty neighboring faces, including the seam',()=>{
 const b=readFileSync(new URL('../public/models/cast/d20.glb',import.meta.url));
 const markings=JSON.parse(b.subarray(20,20+b.readUInt32LE(12))).nodes[0].extras.markings;
 const normals=markings.map(m=>m.normal),order=facePreviewOrder(normals);
 assert.equal(new Set(order.map(i=>markings[i].label)).size,20);
 for(let i=0;i<20;i++){
  const a=normals[order[i]],b=normals[order[(i+1)%20]];
  assert.ok(a.reduce((sum,v,j)=>sum+v*b[j],0)>.74);
 }
});


test('filler restores the original group and selected D4 from the numeral orbit',()=>{
 for(const {id:path} of PATHS)for(const horizontal of [0,1]){
  const flow=createDiceMotion(path,x=>x);
  for(let n=0;n<12;n++){
   flow.advance(28000/12);
   for(let focus=0;focus<7;focus++){
    const slotIds=[0,1,2,3,4,5,6].filter(i=>i!==focus);
    const group=Array.from({length:8},(_,i)=>flow.sample(i===7?0:i,flow.focusOffset(focus)).pose);
    for(let j=0;j<=20;j++){
     const state=constructorScrollAt(3+j/20,horizontal);
     const poses=group.map((g,i)=>{
      const slot=i===7?0:i;
      const base=constructorDiePose(g,i,state);
      const review=numeralStagePose(base,i,state,numeralOrbitPose(slot===focus?-1:slotIds.indexOf(slot),n*2100));
      const pose=fillerStagePose(review,g,i,state);
      if(j===0)assert.deepEqual(pose,review);
      if(j===20)assert.deepEqual(pose,{...g,visible:i!==(horizontal?0:7)});
      return pose;
     });
     assert.equal(poses.filter(p=>p.visible).length,7);
     for(const a of poses.filter(p=>p.visible))
      assert.ok((Math.max(Math.abs(a.x),Math.abs(a.y))+a.radius)*3/(3-a.z-a.radius)<.5,path);
    }
   }
  }
 }
});

// Conservative frustum test including the nearest/farthest points of the bounding sphere.
function outsideFrame(p){
 return (Math.max(Math.abs(p.x),Math.abs(p.y))-p.radius)*CAMERA_DISTANCE/(CAMERA_DISTANCE-p.z+p.radius)>CAMERA_HALF_SPAN;
}
test('both D4 variants remain visible in Shape; all other slots park, then return continuously',()=>{
 for(const {id} of PATHS)for(const h of [0,1]){
  const flow=createDiceMotion(id,x=>x);flow.advance(500);
  const at=(p,turn=h)=>{const s=constructorScrollAt(p,turn,false),offset=flow.focusOffset(0)*constructorFocusProgress(s);return Array.from({length:8},(_,i)=>numeralStagePose(constructorDiePose(flow.sample(i===7?0:i,offset).pose,i,s),i,s,numeralOrbitPose(i===5?-1:i===6?5:i===7?0:i,0)))};
  const shape=at(1);
  for(const i of [0,7])assert.ok(shape[i].visible&&!outsideFrame(shape[i]));
  for(let i=1;i<7;i++)assert.ok(shape[i].radius>=.025&&outsideFrame(shape[i]));
  for(const edge of [1,2]){
   const a=at(edge-.00001),b=at(edge),c=at(edge+.00001);
   for(let i=0;i<8;i++)for(const [x,y] of [[a[i],b[i]],[b[i],c[i]]]){
    assert.ok(Math.hypot(x.x-y.x,x.y-y.y,x.z-y.z)<.001,'no teleport at stage boundary');
    assert.ok(Math.abs(x.radius-y.radius)<.001,'no radius jump');
   }
  }
  assert.equal(at(2).filter(p=>p.visible&&!outsideFrame(p)).length,7);
  for(let i=0;i<=100;i++){const poses=at(1+i/100);for(let a=0;a<8;a++)for(let b=0;b<a;b++){
   const x=poses[a],y=poses[b];if(!x.visible||!y.visible||outsideFrame(x)||outsideFrame(y))continue;
   assert.ok(Math.hypot(x.x-y.x,x.y-y.y,x.z-y.z)>x.radius+y.radius,JSON.stringify({id,h,p:1+i/100,a,b,x,y}));
  }}
 }
});

test('parked slots reenter without visible sphere intersections for every possible numeral focus',()=>{
 for(const {id} of PATHS)for(const h of [0,1])for(let n=0;n<12;n++)for(let focus=0;focus<7;focus++){
  const flow=createDiceMotion(id,x=>x);flow.advance(28000*n/12);
  const slots=[0,1,2,3,4,5,6].filter(i=>i!==focus);
  for(let j=0;j<=100;j++){
   const state=constructorScrollAt(1+j/100,h,false);
   const poses=Array.from({length:8},(_,i)=>{const slot=i===7?0:i;return numeralStagePose(constructorDiePose(flow.sample(slot,flow.focusOffset(0)).pose,i,state),i,state,numeralOrbitPose(slot===focus?-1:slots.indexOf(slot),n*2300));});
   for(let a=0;a<8;a++)for(let b=0;b<a;b++){
    const x=poses[a],y=poses[b];if(!x.visible||!y.visible||outsideFrame(x)||outsideFrame(y))continue;
    assert.ok(Math.hypot(x.x-y.x,x.y-y.y,x.z-y.z)>x.radius+y.radius,JSON.stringify({id,h,n,focus,j,a,b}));
   }
  }
 }
});

import {createStageMotion, STAGE_DURATION_MS} from '../src/lib/diceMotion.ts';

test('stage timing budgets the visible travel after offscreen parking, not just total duration',()=>{
 const size=390,dt=4,visible=p=>p.visible&&Math.abs(p.screenX)<=.5+p.screenRadius&&Math.abs(p.screenY)<=.5+p.screenRadius;
 for(const start of [0,1]){
  let maxSpeed=0,minHeroTime=Infinity;
  for(const {id} of PATHS)for(const phase of [0,.45,1.1,2.7,4.4,5.9])for(const h of [0,1]){
   const f=createDiceMotion(id,x=>x);f.advance(phase*28000/(2*Math.PI));
   const off=f.focusOffset(0),motion=createStageMotion(start);motion.request(start+1);
   let last=null,heroTime=0;
   for(let t=0;t<=STAGE_DURATION_MS[start];t+=dt){
    const s=constructorScrollAt(motion.progress,h,false);
    const poses=Array.from({length:8},(_,i)=>{const slot=i===7?0:i;const b=constructorDiePose(f.sample(slot,off*constructorFocusProgress(s)).pose,i,s);return numeralStagePose(b,i,s,numeralOrbitPose(slot===5?-1:[0,1,2,3,4,6].indexOf(slot),0))});
    if(last)for(let i=0;i<8;i++){
     const a=last[i],b=poses[i];if(!visible(a)||!visible(b))continue;
     const speed=Math.hypot(a.screenX-b.screenX,a.screenY-b.screenY)*size*1000/dt;
     maxSpeed=Math.max(maxSpeed,speed);if(i===5&&speed>50)heroTime+=dt;
    }
    last=poses;motion.advance(dt);
   }
   minHeroTime=Math.min(minHeroTime,heroTime);
  }
  assert.ok(maxSpeed<=(start===0?2650:1600),JSON.stringify({start,maxSpeed}));
  if(start===1)assert.ok(minHeroTime>=450,JSON.stringify({minHeroTime}));
 }
});
test('paced stage clock is reversible and preserves physical velocity on interruption',()=>{
 for(const start of [0,1]){
  const T=STAGE_DURATION_MS[start],a=createStageMotion(start),b=createStageMotion(start+1);
  a.request(start+1);b.request(start);
  for(let n=0;n<=100;n++){
   const ref=createStageMotion(start);ref.request(start+1);ref.advance(T*(1-n/100));
   assert.ok(Math.abs(b.progress-ref.progress)<1e-8);
   assert.ok(a.progress>=start&&a.progress<=start+1);
   a.advance(T/100);b.advance(T/100);
  }
  const motion=createStageMotion(start);motion.request(start+1);motion.advance(T*.55);
  const p=motion.progress,v=motion.velocity;motion.request(start);
  assert.equal(motion.progress,p);assert.equal(motion.velocity,v);
  motion.advance(1);assert.ok(Math.abs((motion.progress-p)-v)<.0001);
  motion.advance(T+500);assert.equal(motion.progress,start);assert.equal(motion.velocity,0);
  motion.seek(start+.72);assert.ok(Math.abs(motion.progress-start-.72)<1e-9);
 }
});
