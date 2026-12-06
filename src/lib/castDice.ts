// Cast optics adapted from AwfulShading (MIT, Ivan Krushinsky).
// See public/models/cast/awfulshading-code-license.txt.
import {
  Color, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry,
  ShaderChunk, SRGBColorSpace, TextureLoader, Vector3, type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ConvexHull } from 'three/addons/math/ConvexHull.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import type { DiceConfig } from './catalog';
import { bodyColors, availableBodyColors, numeralColors, type CastShell, type NumeralColor } from './setPrototype.ts';
import { rimFilters } from './rimLight';

import { numeralDissolve, numeralHighlight, numeralUniforms, pigmentRefraction, pigmentUniforms } from './diceTransitionShaders';

const opaqueShell = availableBodyColors.find(color=>color.id==='clear')!.shell;
const castTints = Object.fromEntries(bodyColors.map(color => [color.shell,color.tint])) as Record<CastShell,string>;

const redTint = new Color(castTints['#A62D35']);
const maxPlanes = 36;

// One cell per value, in row-major order. Ten and twenty are shared with D%.
const labels = [
  ...Array.from({ length: 21 }, (_, index) => String(index)),
  '00', '30', '40', '50', '60', '70', '80', '90',
];
type Point = [number, number, number];
type Marking = { normal: Point; center: Point; up: Point; size: number; label: string };

export async function loadNumerals(font: DiceConfig['font'] | 'gothica', basePath: string) {
  const map = await new TextureLoader().loadAsync(`${basePath}/numerals/${font}.webp`);
  map.colorSpace = SRGBColorSpace;
  return map;
}

function setDye(dye: Vector3, tint: Color) {
  dye.set(
    0.72 * Math.log(tint.r) / Math.log(redTint.r),
    1.65 * Math.log(tint.g) / Math.log(redTint.g),
    1.26 * Math.log(tint.b) / Math.log(redTint.b),
  );
}

/** Reference body for each D4 form, also used without engraving for the atlas fallback. */
export type CastShapeModel = 'd4-1' | 'd4-3';

function authoredCastPlanes(body: Mesh): number[][] {
  const positions=body.geometry.getAttribute('position');
  const points=Array.from({length:positions.count},(_,i)=>new Vector3().fromBufferAttribute(positions,i));
  const hull=new ConvexHull().setFromPoints(points);
  const planes: number[][]=[];
  for(const face of hull.faces){
    const n=face.normal;
    if (face.area < 1e-6 || face.constant <= 1e-6) continue;
    if(planes.some(p=>p[0]*n.x+p[1]*n.y+p[2]*n.z>.99999 && Math.abs(p[3]-face.constant)<1e-4))continue;
    planes.push([n.x,n.y,n.z,face.constant]);
  }
  if(!planes.length||planes.length>maxPlanes||planes.some(p=>p[3]<=0))throw Error('Unsupported authored convex envelope: '+planes.length+'; min '+Math.min(...planes.map(p=>p[3])));
  return planes;
}

// Actual engraved numbers, read from the four planar engraved sides of each authored GLB.
function authoredMarkings(model: CastShapeModel, planes: number[][], engravings: Set<Mesh>): Marking[] {
  const points: Vector3[]=[];
  for(const mesh of engravings){
    const positions=mesh.geometry.getAttribute('position');
    for(let i=0;i<positions.count;i++)points.push(new Vector3().fromBufferAttribute(positions,i));
  }
  return planes.filter(p=>Math.max(Math.abs(p[0]),Math.abs(p[2]))>.94 &&
    (model==='d4-1'?Math.abs(p[1])<.01:p[1]<-.2&&p[1]>-.4)).map(p=>{
    const n=new Vector3(p[0],p[1],p[2]).normalize();
    const up=new Vector3(0,1,0).addScaledVector(n,-n.y).normalize();
    const right=new Vector3().crossVectors(up,n);
    const side=Math.abs(n.x)>Math.abs(n.z)?(n.x>0?0:1):(n.z>0?2:3);
    const label=(model==='d4-1'?['4','1','2','3']:['1','4','3','2'])[side];
    const vertices=points.filter(v=>Math.abs(n.dot(v)-p[3])<.04);
    if(!vertices.length)throw Error('Missing D4 engraving');
    const xs=vertices.map(v=>v.dot(right)),ys=vertices.map(v=>v.dot(up));
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    const center=n.clone().multiplyScalar(p[3]+.0025).addScaledVector(right,(x0+x1)/2).addScaledVector(up,(y0+y1)/2);
    return {normal:n.toArray(),up:up.toArray(),center:center.toArray(),size:Math.max(x1-x0,y1-y0)*1.23,label};
  }).sort((a,b)=>Number(a.label)-Number(b.label));
}

// Rank the actual numbered faces by the area of their engraving floors. The
// beveled faces also bound the resin, but should not be targets for face review.
function engravedFaceFrames(planes: number[][], engravings: Set<Mesh>, count: number) {
  const scores = planes.map(() => 0);
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), center = new Vector3();
  const cross = new Vector3(), edge = new Vector3(), normal = new Vector3();
  for (const mesh of engravings) {
    const positions = mesh.geometry.getAttribute('position'), indices = mesh.geometry.index;
    for (let i = 0; i < (indices?.count ?? positions.count); i += 3) {
      a.fromBufferAttribute(positions, indices?.getX(i) ?? i);
      b.fromBufferAttribute(positions, indices?.getX(i + 1) ?? i + 1);
      c.fromBufferAttribute(positions, indices?.getX(i + 2) ?? i + 2);
      center.copy(a).add(b).add(c).multiplyScalar(1 / 3);
      cross.subVectors(b, a).cross(edge.subVectors(c, a));
      const area = cross.length();
      if (area < 1e-8) continue;
      planes.forEach((plane, index) => {
        normal.set(plane[0], plane[1], plane[2]);
        const depth = plane[3] - normal.dot(center);
        const facing = normal.dot(cross);
        if (depth > -.01 && depth < .18 && facing > area * .985) scores[index] += facing;
      });
    }
  }