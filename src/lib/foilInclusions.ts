import { Vector3 } from 'three';

export const foilClusterCount = 2;
export const foilFacetsPerCluster = 48;
const leavesPerCluster = 6;
const facetsPerLeaf = foilFacetsPerCluster / leavesPerCluster;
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
  const direction = () => {
    const z = 2 * random() - 1, angle = 2 * Math.PI * random(), r = Math.sqrt(1 - z*z);
    return new Vector3(r*Math.cos(angle), r*Math.sin(angle), z);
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
  // A dominant crumpled clump and a smaller one across the volume. Each leaf
  // is a thin, torn, folded sheet made from connected facets, not a solid nugget.
  const corners = [new Vector3(-.8,.75,1), new Vector3(.9,-.6,-1)];
  for (let cluster = 0; cluster < foilClusterCount; cluster++) {
    const center = supportVertex(envelope,corners[cluster].addScaledVector(direction(),.24)).multiplyScalar(.93);
    const size = cluster === 0 ? 1 : .80;
    const points: Vector3[] = [];
    for (let leaf = 0; leaf < leavesPerCluster; leaf++) {
      const middle = center.clone().addScaledVector(direction(), (.022 + .086*random())*size);
      const axis = direction();
      const tangent = new Vector3().crossVectors(axis, Math.abs(axis.y) < .9 ? new Vector3(0,1,0) : new Vector3(1,0,0)).normalize();
      const across = new Vector3().crossVectors(axis,tangent);
      const radius = (.125 + .075*random())*size, aspect = .57 + .4*random();
      const fold = inset(middle.clone().addScaledVector(axis,radius*(random()>.5 ? .24 : -.24)));
      const rim = Array.from({length: facetsPerLeaf},(_,i) => {
        const angle = 2*Math.PI*(i + .40*(random()-.5))/facetsPerLeaf;
        const edge = radius*(.54+.57*random());
        return inset(middle.clone()
          .addScaledVector(tangent,edge*Math.cos(angle))
          .addScaledVector(across,edge*Math.sin(angle)*aspect)
          .addScaledVector(axis,radius*(.48*(random()-.5)+(i%2===0?.12:-.12))));
      });
      for (let i = 0; i < facetsPerLeaf; i++) {
        const a = rim[i], b = rim[(i+1)%facetsPerLeaf];
        const roughness = .14 + .08*random();
        store(fold,roughness);store(a,roughness);store(b,roughness);
        points.push(fold,a,b);
      }
    }
    const bound = points.reduce((sum,p)=>sum.add(p),new Vector3()).divideScalar(points.length);
    const radius = Math.max(...points.map(p=>p.distanceTo(bound))) + .002;
    bounds.set([bound.x,bound.y,bound.z,radius],cluster*4);
  }
  return { vertices, bounds };
}
