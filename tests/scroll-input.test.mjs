import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as motion from '../src/lib/diceMotion.ts';

test('fractional Windows scroll offsets resolve to exact stage endpoints',()=>{
 const stops=[0,843.2,1686.4,2529.6];
 for(let i=0;i<stops.length;i++)for(const error of [-1,-.4,0,.4,1]){
  assert.equal(motion.scrollProgressAt(stops[i]+error,stops),i);
 }
 assert.equal(motion.scrollProgressAt(389.2,[0,390]),1);
 assert.equal(motion.scrollProgressAt(.8,[0,390]),0);
 assert.equal(motion.scrollProgressAt(421.6,stops),.5);
 assert.equal(motion.scrollProgressAt(1264.8,stops),1.5);
});

test('actual snap geometry, not total document height, determines stage progress',()=>{
 const stops=[0,844,1688,2500];
 assert.equal(motion.scrollProgressAt(844,stops),1);
 assert.equal(motion.scrollProgressAt(1688,stops),2);
 assert.equal(motion.scrollProgressAt(2094,stops),2.5);
 assert.equal(motion.scrollProgressAt(9999,stops),3);
});

test('mouse wheel axis routing preserves vertical steps and horizontal selection',()=>{
 assert.equal(motion.horizontalWheelDelta(0,120,0,false,false,390),0);
 assert.equal(motion.horizontalWheelDelta(0,120,0,true,false,390),120);
 assert.equal(motion.horizontalWheelDelta(120,1,0,false,false,390),120);
 assert.equal(motion.horizontalWheelDelta(0,3,1,true,false,390),48);
 assert.equal(motion.horizontalWheelDelta(0,1,2,true,false,390),390);
 assert.equal(motion.horizontalWheelDelta(120,0,0,false,true,390),0);
});
