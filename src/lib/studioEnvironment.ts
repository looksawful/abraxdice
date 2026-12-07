import { DataTexture, DataUtils, EquirectangularReflectionMapping, HalfFloatType, LinearFilter, RGBAFormat } from 'three';

/** Reconstruct the approved studio and add actual high-resolution softbox strips.
 * The low-res HDR stays the ambient base; no photographic background is drawn. */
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
      const key=panel(u,v,.86,.375,.052,.145)*.85;
      const rim=panel(u,v,.363,.382,.022,.155)*1.15;
      const fill=panel(u,v,.63,.385,.047,.085)*.32;
      const edge=panel(u,v,.11,.41,.009,.12)*.8;
      const flag=1-.22*panel(u,v,.51,.41,.055,.17);
      const at=(yy:number,xx:number,c:number)=>input[(yy*sw+xx)*4+c];
      for(let c=0;c<3;c++){
        const a=at(ya,xa,c)*(1-fx)+at(ya,xb,c)*fx, b=at(yb,xa,c)*(1-fx)+at(yb,xb,c)*fx;
        const radiance=(a*(1-fy)+b*fy)*flag+key+rim+fill+edge;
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
