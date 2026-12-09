const {createServer}=require('node:http');
const {createReadStream,readFileSync,statSync}=require('node:fs');
const {join,resolve,extname,sep}=require('node:path');
const repo=resolve(__dirname,'../..');
const ts=require(join(repo,'node_modules/typescript'));
const renderConstructorHtml=require(join(repo,'scripts/render-constructor-html.cjs'));
const port=Number(process.env.PORT || 4178);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid PORT');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.glb':'model/gltf-binary','.webp':'image/webp','.hdr':'application/octet-stream','.ttf':'font/ttf','.svg':'image/svg+xml'};
const sourceModules=new Set(['castDice','foilInclusions','rimLight','diceTransitionShaders','setPreview','diceMotion','setPrototype','catalog','cubeOutline','constructor','common']);
sourceModules.add('dicePostprocessing');sourceModules.add('studioEnvironment');
function source(name){
 let code=readFileSync(join(repo,['constructor','common'].includes(name)?'src/content':'src/lib',name+'.ts'),'utf8');
 return ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,verbatimModuleSyntax:false,rewriteRelativeImportExtensions:true}}).outputText;
}
createServer((req,res)=>{
 try{
 const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);let root,rel;
 const match=path.match(/^\/source\/([a-zA-Z]+)(?:\.js)?$/);
 if(match&&sourceModules.has(match[1])){res.writeHead(200,{'Content-Type':types['.js'],'Cache-Control':'no-store'}).end(source(match[1]));return}
 if(path==='/'){
  const html=renderConstructorHtml(readFileSync(join(__dirname,'index.html'),'utf8'));
  res.writeHead(200,{'Content-Type':types['.html'],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(html);return;
 }
 if(path==='/gsap.js'){root=join(repo,'node_modules/gsap/dist');rel='gsap.min.js'}
 else if(path==='/tokens.css'){root=repo;rel='src/styles/tokens.css'}
 else if(path==='/dice-loader.css'){root=repo;rel='src/styles/dice-loader.css'}
 else if(path==='/topbar.css'){root=repo;rel='src/styles/topbar.css'}
 else if(path==='/brand/abraxdice-logo.svg'){root=join(repo,'public');rel=path.slice(1)}
 else if(path==='/fonts/geologica-variable.ttf'){root=join(repo,'src/styles/fonts');rel='geologica-variable.ttf'}
 else if(/^\/models\/(?:cast|set-prototype)\/[a-z0-9-]+\.(glb|webp)$/.test(path)||/^\/numerals\/[a-z0-9-]+\.webp$/.test(path)||/^\/photos\/filler-[a-z-]+\.webp$/.test(path)||path==='/environments/catalog-rim.hdr'){root=join(repo,'public');rel=path.slice(1)}
 else if(/^\/three\/(?:build|examples\/jsm)\/[a-zA-Z0-9_./-]+\.js$/.test(path)){root=join(repo,'node_modules');rel=path.slice(1)}
 else{res.writeHead(404).end();return}
 const file=resolve(root,rel);if(!file.startsWith(resolve(root)+sep)||!statSync(file).isFile()){res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});createReadStream(file).pipe(res);
 }catch(error){if(!res.headersSent)res.writeHead(500);res.end('Preview asset unavailable');console.error(error.message)}
}).listen(port,'127.0.0.1',()=>console.log('Preview: http://127.0.0.1:'+port+'/'));