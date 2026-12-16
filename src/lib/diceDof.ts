import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export function circleOfConfusion(depth:number, focus:number, range:number, maxRadius:number) {
  return Math.max(0, Math.min(1, (Math.abs(depth-focus)-range)*1.8/Math.max(depth,.1)))*maxRadius;
}
export function dofQuality(step:number) {
  return {samples:[48,24,12][Math.max(0,Math.min(2,step))],scale:.5};
}

const vertex = `varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const lens = `
uniform sampler2D depthTexture;
uniform float focus, focusRange, maxRadius;
float coc(vec4 d){
  return d.a>.5?clamp((abs(d.z-focus)-focusRange)*1.8/max(d.z,.1),0.,1.)*maxRadius:0.;
}
`;

// Gather only defocused samples at half resolution, then combine with the
// untouched sharp HDR buffer. Transparent pixels count toward the average,
// so blurred silhouettes retain coverage instead of acquiring a dark fringe.
export class DiceDofPass extends Pass {
  private target = new THREE.WebGLRenderTarget(1,1,{
    type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter
  });
  private lensUniforms = {depthTexture:{value:null as THREE.Texture|null},focus:{value:3},focusRange:{value:.2},maxRadius:{value:16}};
  private gather = new THREE.ShaderMaterial({
    uniforms:{...this.lensUniforms,tDiffuse:{value:null as THREE.Texture|null},pixel:{value:new THREE.Vector2(1,1)},sampleCount:{value:48}},
    vertexShader:vertex,depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false,
    fragmentShader:lens+`
      varying vec2 vUv;uniform sampler2D tDiffuse;uniform vec2 pixel;uniform int sampleCount;
      void main(){
        vec4 center=texture2D(depthTexture,vUv);
        vec4 original=texture2D(tDiffuse,vUv);
        float radius=center.a>.5?coc(center):maxRadius;
        if(radius<.5){gl_FragColor=original;return;}
        vec4 sum=original;float count=1.;
        for(int i=0;i<48;i++){
          if(i>=sampleCount)break;
          float r=sqrt((float(i)+.5)/float(sampleCount))*radius;
          float a=float(i)*2.39996323;
          vec2 uv=vUv+vec2(cos(a),sin(a))*r*pixel;
          if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))){count+=1.;continue;}
          vec4 d=texture2D(depthTexture,uv);
          if(d.a<.5){count+=1.;continue;}
          // Do not mix sharp foreground surfaces into the blurred background.
          if(center.a>.5 && d.z<center.z-max(.08,focusRange*.5) && coc(d)<r)continue;
          if(center.a<.5 && coc(d)<r){count+=1.;continue;}
          sum+=texture2D(tDiffuse,uv);count+=1.;
        }
        gl_FragColor=sum/count;
      }
    `
  });
  private composite = new THREE.ShaderMaterial({
    uniforms:{...this.lensUniforms,tDiffuse:{value:null as THREE.Texture|null},blurred:{value:this.target.texture}},
    vertexShader:vertex,depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false,
    fragmentShader:lens+`
      varying vec2 vUv;uniform sampler2D tDiffuse,blurred;
      void main(){
        vec4 original=texture2D(tDiffuse,vUv),d=texture2D(depthTexture,vUv);
        vec4 soft=texture2D(blurred,vUv);
        float weight=d.a>.5?smoothstep(.5,2.,coc(d)):1.;
        gl_FragColor=mix(original,soft,weight);
      }
    `
  });
  private quad=new FullScreenQuad(this.gather);
  private size=new THREE.Vector2(1,1);
  setSize(width:number,height:number){
    this.size.set(width,height);
    this.target.setSize(Math.max(1,Math.ceil(width*.5)),Math.max(1,Math.ceil(height*.5)));
    this.gather.uniforms.pixel.value.set(1/width,1/height);
  }
  configure(depth:THREE.Texture,focus:number,range:number,bokeh:number,step:number){
    this.lensUniforms.depthTexture.value=depth;
    this.lensUniforms.focus.value=focus;
    this.lensUniforms.focusRange.value=range;
    this.lensUniforms.maxRadius.value=bokeh*8*Math.max(.5,Math.min(2,this.size.y/720));
    this.gather.uniforms.sampleCount.value=dofQuality(step).samples;
  }
  render(renderer:THREE.WebGLRenderer,write:THREE.WebGLRenderTarget,read:THREE.WebGLRenderTarget){
    this.gather.uniforms.tDiffuse.value=read.texture;
    this.quad.material=this.gather;
    renderer.setRenderTarget(this.target);this.quad.render(renderer);
    this.composite.uniforms.tDiffuse.value=read.texture;
    this.quad.material=this.composite;
    renderer.setRenderTarget(this.renderToScreen?null:write);this.quad.render(renderer);
  }
  dispose(){this.target.dispose();this.gather.dispose();this.composite.dispose();this.quad.dispose();}
}
