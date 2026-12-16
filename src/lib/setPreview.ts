import { Box3, Group, Mesh, Vector3, Quaternion, Matrix4, type Object3D } from 'three';

/** A centered unit sphere gives every die the same safe frame at every rotation. */
export function frameSetModel(model: Object3D): Group {
  model.updateMatrixWorld(true);
  const center = new Box3().setFromObject(model).getCenter(new Vector3());
  const point = new Vector3();
  let radius = 0;
  model.traverse(node => {
    if (!(node instanceof Mesh)) return;
    const positions = node.geometry.getAttribute('position');
    for (let index = 0; index < positions.count; index++) {
      point.fromBufferAttribute(positions, index).applyMatrix4(node.matrixWorld);
      radius = Math.max(radius, point.distanceTo(center));
    }
  });
  if (!Number.isFinite(radius) || radius <= 0) throw new Error('Empty die geometry');
  model.position.sub(center);
  const pivot = new Group();
  pivot.add(model);
  pivot.scale.setScalar(1 / radius);
  return pivot;
}

export function fitSetCamera(aspect: number, fov = 32) {
  const halfFov = Math.atan(Math.tan(fov * Math.PI / 360) * Math.min(Math.max(aspect, 0.1), 1));
  const distanceAt = (occupancy: number) => Math.sqrt(1 + 1 / (occupancy * Math.tan(halfFov)) ** 2);
  return { distance: distanceAt(0.76), minDistance: distanceAt(0.88), maxDistance: distanceAt(0.56) };
}

export const numeralPaint = {
  gold: { standard: '#dfb572', clear: '#b57b35' },
  silver: { standard: '#c4c8ce', clear: '#687686' },
  white: { standard: '#f1f0eb', clear: '#f1f0eb' },
  black: { standard: '#161616', clear: '#161616' },
};


export function frameQuaternion(frame:{normal:readonly number[];up:readonly number[]}){
  const n=new Vector3().fromArray(frame.normal).normalize(),u=new Vector3().fromArray(frame.up);
  u.addScaledVector(n,-u.dot(n)).normalize();
  const r=new Vector3().crossVectors(u,n);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(r,u,n)).invert();
}

const yawAxis=new Vector3(0,1,0),pitchAxis=new Vector3(1,0,0);
export function rotateLocal(q:Quaternion,dx:number,dy:number){
  q.premultiply(new Quaternion().setFromAxisAngle(yawAxis,dx*.012))
   .premultiply(new Quaternion().setFromAxisAngle(pitchAxis,dy*.012)).normalize();
}
