import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PATHS, createDiceMotion, constructorScrollAt, constructorDiePose, shapeGalleryPose, constructorFocusProgress} from '../src/lib/diceMotion.ts';

test('scroll selects two stages and the two D4 forms at stable stops',()=>{
 assert.deepEqual(constructorScrollAt(0),{stage:'color',transition:0,turn:0,shape:'crystal'});
 assert.deepEqual(constructorScrollAt(1),{stage:'shape',transition:1,turn:0,shape:'crystal'});
 assert.deepEqual(constructorScrollAt(2),{stage:'shape',transition:1,turn:Math.PI,shape:'pyramid'});
 assert.deepEqual(constructorScrollAt(-1),constructorScrollAt(0));
 assert.deepEqual(constructorScrollAt(3),constructorScrollAt(2));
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

test('the same D4 flows from any path into the gallery; other six disappear and scroll is reversible',()=>{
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
   for(let i=1;i<7;i++)assert.equal(constructorDiePose(flow.sample(i,offset).pose,i,constructorScrollAt(1)).visible,false);
   const q=flow.sample(0).quaternion;
   flow.advance(100,false);
   assert.deepEqual(flow.sample(0).pose,initial.pose);
   assert.notDeepEqual(flow.sample(0).quaternion,q);
  }
 }
});


test('group-to-gallery transition keeps all visible spheres in the scene',()=>{
 for(const {id} of PATHS){
  const flow=createDiceMotion(id,x=>x);
  for(let n=0;n<72;n++){
   flow.advance(28000/72);
   for(let j=0;j<=100;j++){
    const state=constructorScrollAt(j/100);
    const offset=flow.focusOffset(0)*constructorFocusProgress(state);
    const poses=Array.from({length:8},(_,i)=>constructorDiePose(flow.sample(i===7?0:i,offset).pose,i,state)).filter(p=>p.visible);
    for(const a of poses)assert.ok((Math.max(Math.abs(a.x),Math.abs(a.y))+a.radius)*3/(3-a.z-a.radius)<.5,id);
    for(let i=0;i<poses.length;i++)for(let j=0;j<i;j++){
     const a=poses[i],b=poses[j];
     assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>a.radius+b.radius,id);
    }
   }
  }
 }
});
