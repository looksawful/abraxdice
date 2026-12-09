// Produce the static constructor document from the same source used by :4178.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import ts from 'typescript';
import renderConstructorHtml from './render-constructor-html.cjs';

const output=resolve('public/constructor-runtime');
const write=(relative,contents)=>{
  const path=join(output,relative);
  mkdirSync(dirname(path),{recursive:true});
  writeFileSync(path,contents);
};
const copy=(source,relative)=>write(relative,readFileSync(source));
let html=renderConstructorHtml(readFileSync('prototypes/color/index.html','utf8'));
html=html.replace(/(["'])(\/(?:source\/|three\/|gsap\.js|tokens\.css|dice-loader\.css|topbar\.css))/g,'$1.$2');
html=html.replace('<script src="./gsap.js"></script>','<script>window.constructorAssetBase=new URL("../",location.href).pathname.slice(0,-1)</script>\n<script src="./gsap.js"></script>');
write('index.html',html);
for(const file of ['tokens.css','dice-loader.css','topbar.css'])copy('src/styles/'+file,file);
copy('src/styles/fonts/geologica-variable.ttf','fonts/geologica-variable.ttf');
copy('node_modules/gsap/dist/gsap.min.js','gsap.js');
for(const name of ['castDice','foilInclusions','rimLight','diceTransitionShaders','setPreview','diceMotion','setPrototype','catalog','cubeOutline','constructor','common','dicePostprocessing','studioEnvironment']){
  const code=ts.transpileModule(readFileSync('src/'+(['constructor','common'].includes(name)?'content':'lib')+'/'+name+'.ts','utf8'),{
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,rewriteRelativeImportExtensions:true}
  }).outputText.replace(/(from\s+['"])(\.\/[\w-]+)(['"])/g,'$1$2.js$3');
  write('source/'+name+'.js',code);
}
const threeRoot=resolve('node_modules/three');
const copied=new Set();
function copyModule(relative){
  if(copied.has(relative))return;
  copied.add(relative);
  const code=readFileSync(resolve(threeRoot,relative),'utf8');
  write('three/'+relative,code);
  for(const match of code.matchAll(/(?:from\s*|import\s*)(['"])(\.{1,2}\/[^'"]+\.js)\1/g)){
    const absolute=resolve(threeRoot,dirname(relative),match[2]);
    copyModule(absolute.slice(threeRoot.length+1).replace(/\\/g,'/'));
  }
}
for(const relative of ['build/three.module.js','examples/jsm/loaders/HDRLoader.js','examples/jsm/loaders/GLTFLoader.js','examples/jsm/math/ConvexHull.js','examples/jsm/geometries/ConvexGeometry.js'])copyModule(relative);
for(const name of ['EffectComposer','RenderPass','UnrealBloomPass','ShaderPass','OutputPass','SMAAPass'])copyModule('examples/jsm/postprocessing/'+name+'.js');
console.log('Constructor runtime generated from prototypes/color/index.html');
