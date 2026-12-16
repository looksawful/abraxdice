import { DataTexture, DataUtils, EquirectangularReflectionMapping, HalfFloatType, LinearFilter, RGBAFormat } from 'three';

/** A dark studio with two vertical softboxes, asymmetric key/rim and weak fill.
 * Positions are in equirectangular UV coordinates; the rear strip matches rimLight.ts.
 * Reflections are baked into an HDR environment once, not rendered as geometry each frame. */
export const TWIN_STRIPS = {
  strips: [
    { u: .57, v: .46, rx: .020, ry: .20, intensity: 3.2 },
    { u: .095, v: .43, rx: .017, ry: .18, intensity: 2.8 },
  ],
  ambient: .40,
  fill: .42,
  environmentIntensity: 1,
} as const;
export function createStudioEnvironment(source: DataTexture, width=1024) {
  const height=width/2, sw=source.image.width, sh=source.image.height;
  const input=Float32Array.from(source.image.data as Uint16Array,v=>DataUtils.fromHalfFloat(v));
  const pixels=new Uint16Array(width*height*4);
  const soft=(d:number,outer:number,inner:number)=>{const t=Math.max(0,Math.min(1,(outer-d)/(outer-inner)));return t*t*(3-2*t)};
  const panel=(u:number,v:number,cx:number,cy:number,rx:number,ry:number)=>{
    const dx=Math.abs(u-cx),x=Math.min(dx,1-dx);
    return soft(x,rx,rx*.78)*soft(Math.abs(v-cy),ry,ry*.84);
  };
  for(let y=0;y<height;y++){
    const v=(y+.5)/height, sy=Math.max(0,Math.min(sh-1,v*sh-.5)), ya=Math.floor(sy), yb=Math.min(sh-1,ya+1), fy=sy-ya;
    for(let x=0;x<width;x++){
      const u=(x+.5)/width, sx=u*sw-.5, ix=Math.floor(sx), xa=(ix+sw)%sw, xb=(xa+1)%sw, fx=sx-ix;
      const strips=TWIN_STRIPS.strips.reduce((sum,s)=>sum+panel(u,v,s.u,s.v,s.rx,s.ry)*s.intensity,0);
      // The former broad front fill remains, but below either strip's radiance.
      const fill=panel(u,v,.75,.49,.12,.17)*1.25 + panel(u,v,.68,.385,.047,.085)*.65;
      const at=(yy:number,xx:number,c:number)=>input[(yy*sw+xx)*4+c];
      for(let c=0;c<3;c++){
        const a=at(ya,xa,c)*(1-fx)+at(ya,xb,c)*fx, b=at(yb,xa,c)*(1-fx)+at(yb,xb,c)*fx;
        const radiance=Math.min(a*(1-fy)+b*fy,.8)*TWIN_STRIPS.ambient+strips+fill;
        pixels[(y*width+x)*4+c]=DataUtils.toHalfFloat(radiance);
      }
      pixels[(y*width+x)*4+3]=DataUtils.toHalfFloat(1);
    }
  }
  const map=new DataTexture(pixels,width,height,RGBAFormat,HalfFloatType);
  map.colorSpace=source.colorSpace;map.flipY=source.flipY;map.mapping=EquirectangularReflectionMapping;
  map.minFilter=map.magFilter=LinearFilter;map.needsUpdate=true;
  return map;
}
