import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { DiceDofPass } from './diceDof';

const defaults = {
  enabled: true, bloom: true, bloomStrength: .35, bloomThreshold: .9, bloomRadius: .75,
  depthOfField: true, bokehScale: 3, filmGrain: .035, vignette: .25,
  grade: true, exposure: 0, contrast: 1.06, saturation: 1, warmth: 0, shadows: 0, agx: false,
  distance: true, distanceFade: .12, distanceDim: .22, focusOffset: 0, inspectionBlur: 1.5,
  aa: true, anisotropy: 16,
  studio: true, adaptive: true, view: 'color',
};
type Settings = typeof defaults;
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

// One geometry pass supplies camera-space depth. Engraved geometry fills the
// resin silhouette; transparent ink atlas planes never become depth planes.
function createDepthBuffer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const target = new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
  const material = new THREE.ShaderMaterial({
    vertexShader: `varying float depth;
      void main(){vec4 view=modelViewMatrix*vec4(position,1.);depth=-view.z;gl_Position=projectionMatrix*view;}`,
    uniforms: { inspectionMask: { value: new THREE.Vector2(0, 1) } },
    fragmentShader: `varying float depth;uniform vec2 inspectionMask;void main(){gl_FragColor=vec4(inspectionMask,depth,1.);}`,
    blending: THREE.NoBlending, toneMapped: false,
  });
  // Reuse the depth pass's unused R/G channels, with one stable ID per die.
  // The override material reads the owning group, not the physical material.
  let inspect = false;
  material.onBeforeRender = (_renderer, _scene, _camera, _geometry, object) => {
    let owner: THREE.Object3D | null = inspect ? object : null;
    while (owner && owner.userData.inspectionMask === undefined) owner = owner.parent;
    const mask = owner?.userData.inspectionMask as readonly [number, number] | undefined;
    material.uniforms.inspectionMask.value.set(mask?.[0] ?? 0, mask?.[1] ?? 1);
    material.uniformsNeedUpdate = true;
  };
  const clear = new THREE.Color();
  return { target,
    render(inspectionActive: boolean){
      inspect = inspectionActive;
      camera.updateMatrixWorld(); scene.updateMatrixWorld();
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

// Grade in the same output pass as tone mapping, so tone mapping runs once.
function gradedOutput() {
  const pass = new OutputPass();
  Object.assign(pass.uniforms, {
    contrast:{value:1}, saturation:{value:1}, warmth:{value:0}, shadows:{value:0},
    filmGrain:{value:0}, vignette:{value:0},
    depthTexture:{value:null}, debugView:{value:0}, focus:{value:3}, focusRange:{value:.2},
    distanceFade:{value:0}, distanceDim:{value:0}, inspectionBlur:{value:0}, pixelSize:{value:new THREE.Vector2(1,1)},
  });
  pass.material.fragmentShader = pass.material.fragmentShader.replace('uniform sampler2D tDiffuse;',
    `uniform sampler2D tDiffuse, depthTexture;
      uniform float contrast, saturation, warmth, shadows, debugView, focus, focusRange, distanceFade, distanceDim, inspectionBlur;
      uniform vec2 pixelSize;
      uniform float filmGrain, vignette;
      void inspectSample(vec2 uv, float objectId, inout vec3 sum, inout float weight){
        vec4 mask=texture2D(depthTexture,uv);
        if(mask.a>.5 && abs(mask.r-objectId)<.01){
          vec4 sampleColor=texture2D(tDiffuse,uv);
          if(sampleColor.a>.95){sum+=sampleColor.rgb*.5;weight+=.5;}
        }
      }`)
    .replace('gl_FragColor = texture2D( tDiffuse, vUv );',`gl_FragColor = texture2D(tDiffuse,vUv);
      gl_FragColor.a=clamp(gl_FragColor.a,0.,1.);
      vec4 depthSample=texture2D(depthTexture,vUv);
      if(debugView>0.){
        gl_FragColor=depthSample.a>.5?vec4(vec3(clamp(depthSample.z/6.,0.,1.)),depthSample.a):vec4(0.);return;
      }
      float distanceWeight=depthSample.a>.5?smoothstep(focusRange,focusRange+1.8,depthSample.z-focus):0.;
      vec3 c=gl_FragColor.rgb;
      // Only soften the interior of the same dimmed object; alpha and the hero
      // are untouched. No separate render pass, no bleeding across silhouettes.
      if(inspectionBlur>0. && depthSample.a>.5 && depthSample.r>.5 && depthSample.g<.995 && gl_FragColor.a>.95){
        vec2 delta=pixelSize*max(1.,floor(inspectionBlur+.5));
        vec3 sum=c;float weight=1.;
        inspectSample(vUv+vec2(delta.x,0.),depthSample.r,sum,weight);
        inspectSample(vUv-vec2(delta.x,0.),depthSample.r,sum,weight);
        inspectSample(vUv+vec2(0.,delta.y),depthSample.r,sum,weight);
        inspectSample(vUv-vec2(0.,delta.y),depthSample.r,sum,weight);
        c=mix(c,sum/weight,clamp(1.-depthSample.g,0.,1.));
      }
      float luminance=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(luminance),c,saturation)*vec3(1.+warmth*.15,1.,1.-warmth*.15);
      float pivot=.18*gl_FragColor.a;
      gl_FragColor.rgb=max(vec3(0.),(c-pivot)*contrast+pivot+shadows*gl_FragColor.a*(1.-clamp(luminance,0.,1.)));`)
    .replace(/\}\s*$/,`// Fade and dim the same pixel after tone mapping. No spatial or temporal color sampling.
      float opacity=1.-distanceFade*distanceWeight;
      gl_FragColor.rgb*=opacity*(1.-distanceDim*distanceWeight);
      gl_FragColor.a*=opacity;
      vec2 edge=vUv*2.-1.;
      float falloff=smoothstep(.35,1.35,length(edge));
      float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453)-.5;
      gl_FragColor.rgb=max(vec3(0.),gl_FragColor.rgb*(1.-vignette*falloff)+grain*filmGrain*gl_FragColor.a);
    }`);
  return pass;
}

function bestSamples(renderer: THREE.WebGLRenderer, requested: number) {
  const gl=renderer.getContext() as WebGL2RenderingContext;
  return Array.from((gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES) as Int32Array|null)??[])
    .filter(sample=>sample<=requested).reduce((best,sample)=>Math.max(best,sample),0);
}

export function createDicePostprocessing(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, baseExposure: number, targetFrameMs=16.7) {
  const settings: Settings = {...defaults};
  const canPost=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  const composer=canPost?new EffectComposer(renderer,new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType})):null;
  const depthBuffer=canPost?createDepthBuffer(renderer,scene,camera):null;
  const bloom=canPost?alphaBloom():null;
  const dof=canPost?new DiceDofPass():null;
  const smaa=canPost?new SMAAPass():null, output=canPost?gradedOutput():null;
  if(composer&&bloom&&smaa&&output&&dof){
    composer.addPass(new RenderPass(scene,camera));
    [dof,bloom,smaa,output].forEach(pass=>composer.addPass(pass));
  }
  const textures = new Set<THREE.Texture>();
  const small=()=>innerWidth<=767||matchMedia('(pointer: coarse)').matches;
  let width=1,height=1,step=small()?1:0,avg=targetFrameMs,frames=0,slow=0,fast=0,pixelRatio=0,samples=-1,focus=NaN,disposed=false;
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
    depthBuffer?.target.setSize(Math.max(1,Math.floor(drawingSize.x)),Math.max(1,Math.floor(drawingSize.y)));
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
    reset(){focus=NaN;frames=slow=fast=0;avg=targetFrameMs},
    render(targetFocus: number, focusRange: number, reduced: boolean, dt=0, inspectionActive=false){
      if(disposed)return;
      if(!active()||!composer||!depthBuffer||!bloom||!smaa||!output){
        renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=baseExposure;
        renderer.render(scene,camera);return;
      }
      if(dt>0&&dt<250){avg+=(dt-avg)*.045;frames++;slow=avg>targetFrameMs*1.38?slow+1:0;fast=avg<targetFrameMs*1.04?fast+1:0;}
      if(settings.adaptive&&frames>90&&((slow>70&&step<2)||(fast>180&&step>0))){step+=slow>70?1:-1;frames=slow=fast=0;applyQuality();}
      const lensFocus=Math.max(camera.near+.01,(Number.isFinite(targetFocus)?targetFocus:3)+settings.focusOffset);
      focus=!Number.isFinite(focus)||reduced||dt<=0?lensFocus:THREE.MathUtils.damp(focus,lensFocus,6,dt/1000);
      const view=settings.view;
      const soften = inspectionActive && settings.inspectionBlur > 0 && step < 2 && view === 'color';
      const opticalBlur=!!dof&&settings.depthOfField&&settings.bokehScale>0&&view==='color';
      if(settings.distance||view==='depth'||soften||opticalBlur)depthBuffer.render(soften);
      if(dof){dof.enabled=opticalBlur;dof.configure(depthBuffer.target.texture,focus,focusRange,settings.bokehScale,step);}
      bloom.enabled=settings.bloom&&view==='color';bloom.strength=settings.bloomStrength;bloom.threshold=settings.bloomThreshold;bloom.radius=settings.bloomRadius;
      smaa.enabled=settings.aa&&samples===0&&view==='color';
      const u=output.material.uniforms;
      for(const key of ['contrast','saturation','warmth','shadows'] as const)u[key].value=settings.grade?settings[key]:key==='contrast'||key==='saturation'?1:0;
      u.depthTexture.value=depthBuffer.target.texture;u.debugView.value=view==='depth'?1:0;u.focus.value=focus;u.focusRange.value=focusRange;
      u.distanceFade.value=settings.distance?settings.distanceFade:0;u.distanceDim.value=settings.distance?settings.distanceDim:0;
      u.inspectionBlur.value=soften?settings.inspectionBlur*pixelRatio:0;
      u.filmGrain.value=settings.grade?settings.filmGrain:0;u.vignette.value=settings.grade?settings.vignette:0;
      u.pixelSize.value.set(1/drawingSize.x,1/drawingSize.y);
      renderer.toneMapping=settings.grade&&settings.agx?THREE.AgXToneMapping:THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure=baseExposure*2**(settings.grade?settings.exposure:0);
      composer.render(Math.max(0,dt)/1000);
    },
    dispose(){disposed=true;[depthBuffer,dof,bloom,smaa,output,composer].forEach(resource=>resource?.dispose());textures.clear()},
  };
}

// The panel is developer-only, inside the same scene. No new route or dependency.
export function mountRenderControls(post: ReturnType<typeof createDicePostprocessing>, render: ()=>void) {
  if(!new URLSearchParams(location.search).has('renderDebug'))return ()=>{};
  const settings=post.settings, key='abraxdice:render-debug';
  const ranges = [
    ['bokehScale','Bokeh scale',0,6,.1],['filmGrain','Film grain',0,.1,.005],['vignette','Vignette',0,.5,.01],
    ['bloomStrength','Bloom intensity',0,1,.01],['bloomThreshold','Bloom threshold',0,3,.05],['bloomRadius','Bloom radius',0,1,.02],
    ['exposure','Exposure EV',-2,2,.05],['contrast','Contrast',.7,1.5,.01],['saturation','Saturation',0,1.5,.02],['warmth','Warmth',-1,1,.05],['shadows','Shadow lift',-.08,.08,.005],
    ['distanceFade','Distance fade',0,.4,.01],['distanceDim','Distance dim',0,.5,.01],['focusOffset','Focus offset',-1,1,.02],['inspectionBlur','Inspection softness',0,3,.25],['anisotropy','Anisotropy',1,16,1],
  ] as const;
  const toggles=['enabled','depthOfField','bloom','grade','agx','distance','aa','studio','adaptive'] as const;
  try{
    const saved=JSON.parse(localStorage.getItem(key)||'{}');
    for(const name of toggles)if(typeof saved[name]==='boolean')settings[name]=saved[name];
    for(const [name,,min,max] of ranges)if(Number.isFinite(saved[name]))settings[name]=THREE.MathUtils.clamp(saved[name],min,max);
  }catch{}
  const panel=document.createElement('details');panel.open=true;panel.dataset.renderControls='';
  panel.style.cssText='position:fixed;right:12px;top:60px;z-index:99999;width:min(285px,calc(100vw - 24px));max-height:78vh;overflow:auto;background:#111e;color:#eee;padding:12px;border:1px solid #777;border-radius:8px;font:12px/1.4 system-ui;';
  panel.innerHTML='<summary>Render controls · A/B</summary><div style="padding-top:8px">'+toggles.map(name=>`<label style="display:inline-flex;align-items:center;margin:0 8px 5px 0"><input type="checkbox" data-setting="${name}">${name}</label>`).join('')+ranges.map(([name,label,min,max,step])=>`<label style="display:grid;grid-template-columns:1fr 96px 34px;align-items:center;gap:4px">${label}<input type="range" data-setting="${name}" min="${min}" max="${max}" step="${step}"><span data-value="${name}"></span></label>`).join('')+'<label>Buffer <select data-setting="view"><option value="color">Color</option><option value="depth">Depth</option></select></label> <button type="button">Reset</button><div data-render-stats></div></div>';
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
