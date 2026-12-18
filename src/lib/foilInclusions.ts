import { Vector3 } from 'three';

export const foilClusterCount = 1;
export const foilFacetsPerCluster = 48;


type EnvelopePlane = { normal: Vector3; distance: number };

// Use the actual convex cast envelope, rather than cube coordinates. All
// vertices are inset from it; an entire triangular facet is then inside too.
function supportVertex(planes: EnvelopePlane[], direction: Vector3) {
  let vertex = new Vector3(), best = -Infinity;
  for (let i = 0; i < planes.length; i++) for (let j = i + 1; j < planes.length; j++) {
    const a = planes[i], b = planes[j];
    const ab = new Vector3().crossVectors(a.normal, b.normal);
    for (let k = j + 1; k < planes.length; k++) {
      const c = planes[k], bc = new Vector3().crossVectors(b.normal, c.normal);
      const determinant = a.normal.dot(bc);
      if (Math.abs(determinant) < 1e-6) continue;
      const candidate = bc.multiplyScalar(a.distance)
        .addScaledVector(new Vector3().crossVectors(c.normal, a.normal), b.distance)
        .addScaledVector(ab, c.distance).divideScalar(determinant);
      const score = candidate.dot(direction);
      if (score <= best || planes.some(p => p.normal.dot(candidate) > p.distance + 1e-4)) continue;
      vertex = candidate; best = score;
    }
  }
  if (!Number.isFinite(best)) throw Error('Foil requires a closed convex cast');
  return vertex;
}

export function buildFoilInclusions(planes: number[][], castScale: number, shapeSeed: string) {
  const envelope = planes.map(([x,y,z,distance]) => ({ normal: new Vector3(x,y,z), distance: distance / castScale }));
  let seed = 2166136261;
  for (const char of shapeSeed) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const inset = (p: Vector3) => {
    let factor = 1;
    for (const plane of envelope) {
      const projection = plane.normal.dot(p);
      if (projection > 0) factor = Math.min(factor, (plane.distance - .045) / projection);
    }
    return p.multiplyScalar(factor);
  };
  const vertices = new Float32Array(foilClusterCount * foilFacetsPerCluster * 3 * 4);
  const bounds = new Float32Array(foilClusterCount * 4);
  let cursor = 0;
  const store = (v: Vector3, roughness: number) => {
    vertices.set([v.x,v.y,v.z,roughness],cursor);
    cursor += 4;
  };
  // A torn sheet folded along a jagged spine, with two nearby offcuts.
  // Three rails keep the silhouette independent of the fold; there is no radial fan.
  const corner = supportVertex(envelope,new Vector3(-.8,.75,1));
  const neighbour = supportVertex(envelope,new Vector3(-.8,-.25,1));
  const center = corner.clone().lerp(neighbour,.08+.04*random()).multiplyScalar(.92);
  const inward = center.clone().normalize().negate();
  const along = new Vector3().crossVectors(inward,new Vector3(.3,1,.15)).normalize();
  const across = new Vector3().crossVectors(inward,along);
  const points: Vector3[] = [];
  const triangle = (a: Vector3,b: Vector3,c: Vector3) => {
    const roughness = .14 + .08*random();
    store(a,roughness);store(b,roughness);store(c,roughness);
    points.push(a,b,c);
  };
  function sheet(stations: number,offsetX: number,offsetY: number,length: number,width: number,angle: number) {
    const u = along.clone().multiplyScalar(Math.cos(angle)).addScaledVector(across,Math.sin(angle));
    const v = across.clone().multiplyScalar(Math.cos(angle)).addScaledVector(along,-Math.sin(angle));
    const base = center.clone().addScaledVector(along,offsetX).addScaledVector(across,offsetY);
    const rails: Vector3[][] = [];
    for(let i=0;i<stations;i++){
      const t=i/(stations-1);
      const taper=.22+.78*Math.sin(Math.PI*t)**.65;
      const station=base.clone().addScaledVector(u,length*(t-.5)).addScaledVector(v,width*.28*(random()-.5));
      const crease=width*(.23*Math.sin(t*11+angle)+.17*(random()-.5));
      rails.push([-1,0,1].map(side=>inset(station.clone()
        .addScaledVector(u,(side===0?0:random()-.5)*length/(stations-1)*.52)
        .addScaledVector(v,side*width*taper*(.48+.65*random()))
        .addScaledVector(inward,crease+(side===0?-.44:.29+.37*random())*width))));
      if(i===0)continue;
      const previous=rails[i-1], current=rails[i];
      for(let j=0;j<2;j++){
        triangle(previous[j],current[j],previous[j+1]);
        triangle(previous[j+1],current[j],current[j+1]);
      }
    }
  }
  sheet(9,0,0,.49,.135,-.25+.5*random());
  sheet(3,.255,.143,.137,.051,.96);
  sheet(3,-.239,-.121,.093,.037,-.88);
  const bound = points.reduce((sum,p)=>sum.add(p),new Vector3()).divideScalar(points.length);
  const radius = Math.max(...points.map(p=>p.distanceTo(bound))) + .002;
  bounds.set([bound.x,bound.y,bound.z,radius]);
  return { vertices, bounds };
}
