import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

const defaults = {
  enabled: true, bloom: true, bloomStrength: .32, bloomThreshold: .65, bloomRadius: .30,
  grade: true, exposure: 0, contrast: 1.06, saturation: 1, warmth: 0, shadows: 0, agx: false,
  motion: true, shutter: 270, motionGain: 4, motionLimit: 18,
  aa: true, anisotropy: 8, dof: true, aperture: 40, dofLimit: 24, focusOffset: 0,
  studio: true, adaptive: true, view: 'color',
};
type Settings = typeof defaults;
const vertex = `varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const sampleHeader = `varying vec2 vUv;
uniform sampler2D tDiffuse, attributes;
uniform vec2 pixel;`;

function postPass(fragmentShader: string, uniforms: Record<string, THREE.IUniform>) {
  return new ShaderPass(new THREE.ShaderMaterial({
    vertexShader: vertex, fragmentShader: sampleHeader + fragmentShader,
    uniforms: { tDiffuse: {value: null}, attributes: {value: null}, pixel: {value: new THREE.Vector2()}, ...uniforms },
    depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
  }));
}

// RGB is HDR radiance and alpha is coverage. Do not invent coverage in dark areas
// (the r181 stock bloom blend writes alpha=1 even over the HTML background).
function alphaBloom() {
  const pass = new UnrealBloomPass(new THREE.Vector2(32,32), defaults.bloomStrength, defaults.bloomRadius, defaults.bloomThreshold);
  const material = pass.blendMaterial;
  material.blending = THREE.CustomBlending;
  material.blendSrc = material.blendDst = material.blendSrcAlpha = material.blendDstAlpha = THREE.OneFactor;
  material.fragmentShader = `varying vec2 vUv; uniform sampler2D tDiffuse;
    void main(){vec3 glow=max(texture2D(tDiffuse,vUv).rgb,vec3(0.));
      gl_FragColor=vec4(glow,clamp(max(max(glow.r,glow.g),glow.b),0.,1.));}`;
  pass.materialHighPassFilter.uniforms.smoothWidth.value = .15;
  return pass;
}

// A single geometry pass supplies signed screen-space motion and camera-space
// depth. Engraved geometry fills the resin silhouette; transparent ink atlas
// planes never become depth planes.
function createAttributes(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const target = new THREE.WebGLRenderTarget(1,1,{type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter});
  const projection = new THREE.Matrix4(), current = new THREE.Matrix4();
  let previous = new WeakMap<THREE.Object3D, THREE.Matrix4>();
  const material = new THREE.ShaderMaterial({
    uniforms: { previousMvp: { value: new THREE.Matrix4() } },
    vertexShader: `uniform mat4 previousMvp; varying vec4 oldClip,newClip; varying float depth;
      void main(){vec4 local=vec4(position,1.);vec4 view=modelViewMatrix*local;
        depth=-view.z;newClip=projectionMatrix*view;oldClip=previousMvp*local;gl_Position=newClip;}`,
    fragmentShader: `varying vec4 oldClip,newClip; varying float depth;
      void main(){vec2 velocity=(newClip.xy/max(newClip.w,.001)-oldClip.xy/max(oldClip.w,.001))*.5;
        gl_FragColor=vec4(clamp(velocity,vec2(-1.),vec2(1.)),depth,1.);}`,
    blending: THREE.NoBlending, toneMapped: false,
  });
  material.onBeforeRender = (_renderer, _scene, _camera, _geometry, object) => {
    current.multiplyMatrices(projection,object.matrixWorld);
    const old = previous.get(object);
    material.uniforms.previousMvp.value.copy(old ?? current);
    material.uniformsNeedUpdate = true;
    if(old) old.copy(current); else previous.set(object,current.clone());
  };
  const clear = new THREE.Color();
  return { target,
    reset(){previous=new WeakMap()},
    render(){
      camera.updateMatrixWorld(); scene.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      const hidden: THREE.Object3D[] = [];
      scene.traverseVisible(object=>{
        if(object instanceof THREE.Mesh && !(object.material instanceof THREE.MeshPhysicalMaterial) &&
          !(object.material instanceof THREE.MeshStandardMaterial && object.material.transparent && !object.material.map)){
          hidden.push(object);object.visible=false;
        }
      });
      const original=scene.overrideMaterial, currentTarget=renderer.getRenderTarget(), alpha=renderer.getClearAlpha();
      renderer.getClearColor(clear);
      try{
        scene.overrideMaterial=material;
        renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();renderer.render(scene,camera);
      }finally{
        scene.overrideMaterial=original;hidden.forEach(object=>{object.visible=true});
        renderer.setRenderTarget(currentTarget);renderer.setClearColor(clear,alpha);
      }
    },
    dispose(){target.dispose();material.dispose()},
  };
}

const motionFragment = `
uniform float exposureFactor, limit;
void main(){
  vec4 center=texture2D(tDiffuse,vUv), a=texture2D(attributes,vUv);
  if(a.a<.5){gl_FragColor=center;return;}
  vec2 trail=a.xy*exposureFactor;float pixels=length(trail/pixel);
  trail*=min(1.,limit/max(pixels,.001));
  if(pixels<.45){gl_FragColor=center;return;}
  vec4 sum=center;float weight=1.;
  for(int i=-3;i<=3;i++){
    if(i==0)continue;
    float f=float(i)/3.;vec2 uv=clamp(vUv+trail*f*.5,vec2(0.),vec2(1.));
    vec4 b=texture2D(attributes,uv);
    if(b.a>.5 && abs(b.z-a.z)>.24)continue;
    float w=1.-abs(f)*.55;sum+=texture2D(tDiffuse,uv)*w;weight+=w;
  }
  gl_FragColor=sum/weight;
}`;
const dofFragment = `
uniform float focus, focusRange, aperture, limit;
float radius(vec4 a){return a.a<.5?0.:min(limit,aperture*max(0.,abs(a.z-focus)-focusRange)/max(.3,a.z));}
void main(){
  vec4 center=texture2D(tDiffuse,vUv), a=texture2D(attributes,vUv);
  float r=radius(a);if(a.a>.5&&r<.45){gl_FragColor=center;return;}
  float spread=a.a>.5?r:limit;vec4 sum=center;float weight=1.;
  for(int i=0;i<12;i++){
    float j=float(i)+.5;float distance=spread*sqrt(j/12.);float angle=j*2.3999632;
    vec2 uv=clamp(vUv+vec2(cos(angle),sin(angle))*distance*pixel,vec2(0.),vec2(1.));
    vec4 b=texture2D(attributes,uv);
    if(a.a<.5&&(b.a<.5||radius(b)<distance))continue;
    if(a.a>.5&&b.a>.5&&b.z<a.z-.2&&radius(b)<distance)continue;
    float w=1.-sqrt(j/12.)*.45;sum+=texture2D(tDiffuse,uv)*w;weight+=w;
  }
  // Background has no geometry: out-of-focus coverage falls off towards its edge.
  gl_FragColor=a.a<.5?center+(sum-center)/12.*(1.-center.a):sum/weight;
}`;

// Grade in the same output pass as tone mapping, so tone mapping runs once.
function gradedOutput() {
  const pass = new OutputPass();
  Object.assign(pass.uniforms, {
    contrast:{value:1}, saturation:{value:1}, warmth:{value:0}, shadows:{value:0},
    attributes:{value:null}, debugView:{value:0}, focus:{value:3},
  });
  pass.material.fragmentShader = pass.material.fragmentShader.replace('uniform sampler2D tDiffuse;',
    'uniform sampler2D tDiffuse, attributes; uniform float contrast, saturation, warmth, shadows, debugView, focus;')
    .replace('gl_FragColor = texture2D( tDiffuse, vUv );',`gl_FragColor = texture2D(tDiffuse,vUv);
      gl_FragColor.a=clamp(gl_FragColor.a,0.,1.);
      if(debugView>0.){
        vec4 a=texture2D(attributes,vUv);gl_FragColor=vec4(debugView<1.5?vec3(clamp(a.z/6.,0.,1.)):vec3(.5+a.xy*16.,.5),a.a);
        if(a.a<.5)gl_FragColor=vec4(0.);return;
      }
      vec3 c=gl_FragColor.rgb;
      float luminance=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(luminance),c,saturation)*vec3(1.+warmth*.15,1.,1.-warmth*.15);
      float pivot=.18*gl_FragColor.a;
      gl_FragColor.rgb=max(vec3(0.),(c-pivot)*contrast+pivot+shadows*gl_FragColor.a*(1.-clamp(luminance,0.,1.)));`);
  return pass;
}

function bestSamples(renderer: THREE.WebGLRenderer, requested: number) {
  const gl=renderer.getContext() as WebGL2RenderingContext;
  return Array.from((gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES) as Int32Array|null)??[])
    .filter(sample=>sample<=requested).reduce((best,sample)=>Math.max(best,sample),0);
}

export function createDicePostprocessing(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, baseExposure: number) {
  const settings: Settings = {...defaults};
  const canPost=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  const composer=canPost?new EffectComposer(renderer,new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType})):null;
  const attributes=canPost?createAttributes(renderer,scene,camera):null;
  const bloom=canPost?alphaBloom():null;
  const motion=canPost?postPass(motionFragment,{exposureFactor:{value:0},limit:{value:0}}):null;
  const dof=canPost?postPass(dofFragment,{focus:{value:3},focusRange:{value:.2},aperture:{value:6},limit:{value:8}}):null;
  const smaa=canPost?new SMAAPass():null, output=canPost?gradedOutput():null;
  if(composer&&motion&&dof&&bloom&&smaa&&output){
    composer.addPass(new RenderPass(scene,camera));
    [motion,dof,bloom,smaa,output].forEach(pass=>composer.addPass(pass));
  }
  const textures = new Set<THREE.Texture>();
  const small=()=>innerWidth<=700;
  let width=1,height=1,step=0,avg=16.7,frames=0,slow=0,fast=0,pixelRatio=0,samples=-1,focus=NaN,disposed=false;
  const drawingSize=new THREE.Vector2();
  const active=()=>canPost&&settings.enabled&&!disposed;
  function applyQuality(force=false){
    const nextRatio=Math.min(devicePixelRatio||1,active()?[1.5,1.25,1][step]:1.5);
    const nextSamples=active()&&settings.aa?bestSamples(renderer,small()||step>0?2:4):0;
    renderer.transmissionResolutionScale=active()?[1,.85,.65][step]:1;
    if(!force&&nextRatio===pixelRatio&&nextSamples===samples)return;
    pixelRatio=nextRatio;renderer.setPixelRatio(pixelRatio);renderer.setSize(width,height,false);
    if(composer){
      if(samples!==nextSamples){for(const target of [composer.renderTarget1,composer.renderTarget2]){target.dispose();target.samples=nextSamples;}samples=nextSamples;}
      composer.setPixelRatio(pixelRatio);composer.setSize(width,height);
    }
    renderer.getDrawingBufferSize(drawingSize);
    attributes?.target.setSize(Math.max(1,Math.floor(drawingSize.x)),Math.max(1,Math.floor(drawingSize.y)));
    for(const pass of [motion,dof])if(pass)pass.uniforms.pixel.value.set(1/drawingSize.x,1/drawingSize.y);
    attributes?.reset();
  }
  function updateTextures(){
    const value=active()&&settings.aa?Math.max(1,Math.min(renderer.capabilities.getMaxAnisotropy(),settings.anisotropy)):1;
    for(const texture of textures)if(texture.anisotropy!==value){texture.anisotropy=value;texture.needsUpdate=true;}
  }
  const update=()=>{if(!settings.adaptive)step=0;applyQuality();updateTextures();};
  return { settings, supported: canPost,
    get studio(){return active()&&settings.studio},
    get stats(){return {fps:1000/avg,frameMs:avg,scale:pixelRatio,samples,quality:step,supported:canPost}},
    resize(w:number,h:number){width=Math.max(1,Math.round(w));height=Math.max(1,Math.round(h));applyQuality(true)},
    trackTexture(texture: THREE.Texture|null){if(texture){textures.add(texture);updateTextures()}},
    forgetTexture(texture: THREE.Texture|null){if(texture)textures.delete(texture)},
    update,
    reset(){attributes?.reset();focus=NaN;frames=slow=fast=0;avg=16.7},
    render(targetFocus: number, focusRange: number, reduced: boolean, dt=0){
      if(disposed)return;
      if(!active()||!composer||!attributes||!motion||!dof||!bloom||!smaa||!output){
        renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=baseExposure;
        renderer.render(scene,camera);return;
      }
      if(dt>0&&dt<250){avg+=(dt-avg)*.045;frames++;slow=avg>23?slow+1:0;fast=avg<17.3?fast+1:0;}
      if(settings.adaptive&&frames>90&&((slow>70&&step<2)||(fast>180&&step>0))){step+=slow>70?1:-1;frames=slow=fast=0;applyQuality();}
      const lensFocus=Math.max(camera.near+.01,(Number.isFinite(targetFocus)?targetFocus:3)+settings.focusOffset);
      focus=!Number.isFinite(focus)||reduced||dt<=0?lensFocus:THREE.MathUtils.damp(focus,lensFocus,6,dt/1000);
      const moving=settings.motion&&!reduced&&dt>0&&dt<100;
      const view=settings.view;
      if(moving||settings.dof||view!=='color')attributes.render();else attributes.reset();
      motion.enabled=moving&&view==='color';dof.enabled=settings.dof&&view==='color';
      motion.uniforms.attributes.value=attributes.target.texture;
      // Artistic gain makes the deliberately slow orbit readable without speeding it up.
      motion.uniforms.exposureFactor.value=(settings.shutter/360)*settings.motionGain*16.667/Math.max(1,dt);
      motion.uniforms.limit.value=settings.motionLimit*pixelRatio;
      dof.uniforms.attributes.value=attributes.target.texture;dof.uniforms.focus.value=focus;dof.uniforms.focusRange.value=focusRange;
      dof.uniforms.aperture.value=settings.aperture*pixelRatio;dof.uniforms.limit.value=settings.dofLimit*pixelRatio;
      bloom.enabled=settings.bloom&&view==='color';bloom.strength=settings.bloomStrength;bloom.threshold=settings.bloomThreshold;bloom.radius=settings.bloomRadius;
      smaa.enabled=settings.aa&&samples===0&&view==='color';
      const u=output.material.uniforms;
      for(const key of ['contrast','saturation','warmth','shadows'] as const)u[key].value=settings.grade?settings[key]:key==='contrast'||key==='saturation'?1:0;
      u.attributes.value=attributes.target.texture;u.debugView.value=view==='depth'?1:view==='motion'?2:0;u.focus.value=focus;
      renderer.toneMapping=settings.grade&&settings.agx?THREE.AgXToneMapping:THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure=baseExposure*2**(settings.grade?settings.exposure:0);
      composer.render(Math.max(0,dt)/1000);
    },
    dispose(){disposed=true;[attributes,motion,dof,bloom,smaa,output,composer].forEach(resource=>resource?.dispose());textures.clear()},
  };
}

// The panel is developer-only, inside the same scene. No new route or dependency.
export function mountRenderControls(post: ReturnType<typeof createDicePostprocessing>, render: ()=>void) {
  if(!new URLSearchParams(location.search).has('renderDebug'))return ()=>{};
  const settings=post.settings, key='abraxdice:render-debug';
  const ranges = [
    ['bloomStrength','Bloom intensity',0,1,.01],['bloomThreshold','Bloom threshold',0,3,.05],['bloomRadius','Bloom radius',0,1,.02],
    ['exposure','Exposure EV',-2,2,.05],['contrast','Contrast',.7,1.5,.01],['saturation','Saturation',0,1.5,.02],['warmth','Warmth',-1,1,.05],['shadows','Shadow lift',-.08,.08,.005],
    ['shutter','Shutter angle',0,360,5],['motionGain','Motion blur gain',1,6,.25],['motionLimit','Motion blur px',0,32,.5],['anisotropy','Anisotropy',1,16,1],['aperture','Defocus strength',0,80,.5],['dofLimit','DOF limit px',0,40,.5],['focusOffset','Focus offset',-1,1,.02],
  ] as const;
  const toggles=['enabled','bloom','grade','agx','motion','aa','dof','studio','adaptive'] as const;
  try{
    const saved=JSON.parse(localStorage.getItem(key)||'{}');
    for(const name of toggles)if(typeof saved[name]==='boolean')settings[name]=saved[name];
    for(const [name,,min,max] of ranges)if(Number.isFinite(saved[name]))settings[name]=THREE.MathUtils.clamp(saved[name],min,max);
  }catch{}
  const panel=document.createElement('details');panel.open=true;panel.dataset.renderControls='';
  panel.style.cssText='position:fixed;right:12px;top:60px;z-index:99999;width:min(285px,calc(100vw - 24px));max-height:78vh;overflow:auto;background:#111e;color:#eee;padding:12px;border:1px solid #777;border-radius:8px;font:12px/1.4 system-ui;';
  panel.innerHTML='<summary>Render controls · A/B</summary><div style="padding-top:8px">'+toggles.map(name=>`<label style="display:inline-flex;align-items:center;margin:0 8px 5px 0"><input type="checkbox" data-setting="${name}">${name}</label>`).join('')+ranges.map(([name,label,min,max,step])=>`<label style="display:grid;grid-template-columns:1fr 96px 34px;align-items:center;gap:4px">${label}<input type="range" data-setting="${name}" min="${min}" max="${max}" step="${step}"><span data-value="${name}"></span></label>`).join('')+'<label>Buffer <select data-setting="view"><option value="color">Color</option><option value="depth">Depth</option><option value="motion">Motion</option></select></label> <button type="button">Reset</button><div data-render-stats></div></div>';
  const sync=()=>{
    for(const element of panel.querySelectorAll<HTMLInputElement|HTMLSelectElement>('[data-setting]')){
      const name=element.dataset.setting as keyof Settings, value=settings[name];
      if(element instanceof HTMLInputElement&&element.type==='checkbox')element.checked=Boolean(value);
      else element.value=String(value);
      const label=panel.querySelector(`[data-value="${name}"]`);if(label)label.textContent=String(value);
    }
  };
  const refresh=()=>{sync();post.update();post.reset();try{localStorage.setItem(key,JSON.stringify(settings))}catch{}render()};
  panel.addEventListener('input',event=>{
    event.stopPropagation();const element=event.target as HTMLInputElement;
    const name=element.dataset.setting as keyof Settings;
    if(name==='view')settings.view=element.value;
    else if(element.type==='checkbox')(settings as unknown as Record<string,unknown>)[name]=element.checked;
    else if(element.type==='range')(settings as unknown as Record<string,unknown>)[name]=Number(element.value);
    else return;refresh();
  });
  panel.querySelector('button')?.addEventListener('click',()=>{Object.assign(settings,defaults);refresh()});
  for(const type of ['pointerdown','touchstart','wheel','keydown'])panel.addEventListener(type,event=>event.stopPropagation());
  document.body.append(panel);sync();post.update();
  const timer=window.setInterval(()=>{const s=post.stats;panel.querySelector('[data-render-stats]')!.textContent=s.supported?`${s.fps.toFixed(0)} FPS · ${s.frameMs.toFixed(1)} ms · DPR ${s.scale.toFixed(2)} · MSAA ${Math.max(0,s.samples)}×`:'HDR postprocessing unavailable';},400);
  return ()=>{clearInterval(timer);panel.remove()};
}
