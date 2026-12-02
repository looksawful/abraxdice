// Four closed centerlines from the approved moving sketches.
export const TAU = Math.PI * 2;
export const CAMERA_DISTANCE = 3;
export const CAMERA_HALF_SPAN = .56;
export const PERIOD_MS = 28000;
export const PATHS = [
  { id: 'eight', label: 'Восьмёрка', point: t => [.83*Math.sin(2*t), 1.18*Math.sin(t)] },
  { id: 'tilted', label: 'Наклонная', point: t => [.8*Math.sin(t), .95*Math.sin(2*t)] },
  { id: 'ribbon', label: 'Лента', point: t => [.84*Math.sin(t)*(1-.33*Math.cos(t)), 1.12*Math.sin(2*t)*(.75-.25*Math.cos(t))] },
  { id: 'trefoil', label: 'Три петли', point: t => {
    const r=.94*Math.sin(1.5*t);
    return [r*Math.cos(t/2), 1.2*r*Math.sin(t/2)];
  } }
];

export function poseAt(id, phase, index) {
  const path = PATHS.find(p => p.id === id) || PATHS[2];
  const t = phase + (index-5)*TAU/7;
  const [u,v] = path.point(t);
  // A small depth tilt separates the rear crossings of the three-petal curve.
  const z = 1.4*Math.cos(t) + (path.id === 'trefoil' ? .23*Math.sin(t) : 0);
  const factor = (CAMERA_DISTANCE-z)/CAMERA_DISTANCE;
  // Preserve the sketch's projection while moving through actual 3D space.
  const [width,height] = {eight:[.43,.34],tilted:[.46,.345],ribbon:[.48,.39],trefoil:[.43,.34]}[path.id];
  const x = width*u*factor, y = -height*v*factor;
  const focus = ((1+Math.cos(t))/2)**16;
  const radius = .052+.117*focus;
  return {x,y,z,radius,t,screenX:x/factor,screenY:-y/factor,screenRadius:radius/factor};
}


// Local rotation is independent of the shared orbital phase and path selection.
const SPINS = [
  [-.35,1,.28,11500,.8],
  [.46,.8,-.25,14800,.3],
  [-.65,.9,.2,9800,1.3],
  [.4,.9,.65,13200,.9],
  [.7,1,-.38,10600,1.8],
  [-.38,1,.12,12000,.5],
  [.3,.7,.5,15700,2.1]
].map(([x,y,z,period,initial]) => {
  const length=Math.hypot(x,y,z);
  return {x:x/length,y:y/length,z:z/length,period,initial};
});

export function spinAt(index, elapsedMs) {
  const {x,y,z,period,initial}=SPINS[index];
  const half=(initial+TAU*(elapsedMs%period)/period)/2;
  const sin=Math.sin(half);
  return [x*sin,y*sin,z*sin,Math.cos(half)];
}
