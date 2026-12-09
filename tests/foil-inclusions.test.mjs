import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {buildFoilInclusions,foilClusterCount,foilFacetsPerCluster} from '../src/lib/foilInclusions.ts';

const planesFor = shape => {
  const glb = fs.readFileSync(new URL('../public/models/cast/'+shape+'.glb',import.meta.url));
  const length = glb.readUInt32LE(12);
  const json = JSON.parse(glb.toString('utf8',20,20+length));
  return json.nodes.find(node=>node.extras?.castPlanes).extras.castPlanes;
};
for (const shape of ['d4','d6','d8','d10','d12','d20','d00']) {
  test('folded foil is deterministic and entirely inside '+shape,()=>{
    const planes = planesFor(shape);
    const scale = Math.min(...planes.map(plane=>plane[3]))/1.335319;
    const {vertices,bounds} = buildFoilInclusions(planes,scale,shape);
    assert.equal(vertices.length,foilClusterCount*foilFacetsPerCluster*3*4);
    assert.deepEqual(buildFoilInclusions(planes,scale,shape),{vertices,bounds});
    assert.notDeepEqual(buildFoilInclusions(planes,scale,shape+'-other').vertices,vertices);
    assert.ok([...vertices,...bounds].every(Number.isFinite));
    for(let i=0;i<vertices.length;i+=4){
      const [x,y,z,roughness]=vertices.subarray(i,i+4);
      for (const [nx,ny,nz,w] of planes) assert.ok(nx*x+ny*y+nz*z <= w/scale-.0449,shape+' escaped envelope');
      assert.ok(roughness>=.1399&&roughness<=.2201);
      const [cx,cy,cz,r]=bounds.subarray(Math.floor(i/(foilFacetsPerCluster*3*4))*4,Math.floor(i/(foilFacetsPerCluster*3*4))*4+4);
      assert.ok(Math.hypot(x-cx,y-cy,z-cz)<=r);
    }
    for(let i=0;i<vertices.length;i+=12){
      const [ax,ay,az,,bx,by,bz,,cx,cy,cz]=vertices.subarray(i,i+12);
      assert.ok(Math.hypot((by-ay)*(cz-az)-(bz-az)*(cy-ay),(bz-az)*(cx-ax)-(bx-ax)*(cz-az),(bx-ax)*(cy-ay)-(by-ay)*(cx-ax))>1e-6);
    }
  });
}
