import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PATHS, TAU, PERIOD_MS, poseAt, spinAt, morphPoseAt, createPathMorph, MORPH_MS } from '../prototypes/color/paths.js';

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
  flow.advance(MORPH_MS*.35);
  const mid=flow.pose(.7,3);
  flow.request('tilted');
  flow.request('trefoil');
  assert.deepEqual(flow.pose(.7,3),mid);
  flow.advance(MORPH_MS*.65);
  assert.deepEqual(flow.pose(.7,3),poseAt('eight',.7,3));
  flow.advance(MORPH_MS);
  assert.deepEqual(flow.pose(.7,3),poseAt('trefoil',.7,3));
  flow.request('ribbon',true);
  assert.deepEqual(flow.pose(.7,3),poseAt('ribbon',.7,3));
});
