const {createServer}=require('node:http');
const {createReadStream,readFileSync,statSync}=require('node:fs');
const {join,resolve,extname,sep}=require('node:path');
const repo=resolve(__dirname,'../..');
const ts=require(join(repo,'node_modules/typescript'));
const port=Number(process.env.PORT || 4178);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid PORT');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.glb':'model/gltf-binary','.webp':'image/webp','.hdr':'application/octet-stream'};
const sourceModules=new Set(['castDice','rimLight','diceTransitionShaders','setPreview','diceMotion','setPrototype','catalog']);
function source(name){
 let code=readFileSync(join(repo,'src/lib',name+'.ts'),'utf8');
 // The approved cast shader currently has four calibrated pigments.
 // These three local-only additions let every palette choice use that same shader.
 // The values are provisional; no changes to the shared source or domain contract.
 if(name==='castDice'){
  const anchor="'#215BA8': '#6aa7ed',";
  if(!code.includes(anchor))throw Error('Cast material palette changed');
  code=code.replace(anchor,anchor+" '#70468b': '#b18bce', '#c48625': '#efbf79', '#c8ced2': '#e5e6e8',");
 }
 if(name==='rimLight'){
  const anchor="'#215BA8': [0.37, 0.67, 1],";
  if(!code.includes(anchor))throw Error('Cast rim palette changed');
  code=code.replace(anchor,anchor+" '#70468b': [0.68,0.4,1], '#c48625': [1,0.68,0.33], '#c8ced2': [1,1,1],");
 }
 return ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,verbatimModuleSyntax:false,rewriteRelativeImportExtensions:true}}).outputText;
}
createServer((req,res)=>{
 try{
 const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);let root,rel;
 const match=path.match(/^\/source\/([a-zA-Z]+)(?:\.js)?$/);
 if(match&&sourceModules.has(match[1])){res.writeHead(200,{'Content-Type':types['.js'],'Cache-Control':'no-store'}).end(source(match[1]));return}
 if(path==='/'){root=__dirname;rel='index.html'}
 else if(path==='/gsap.js'){root=join(repo,'node_modules/gsap/dist');rel='gsap.min.js'}
 else if(path==='/tokens.css'){root=repo;rel='src/styles/tokens.css'}
 else if(/^\/models\/(?:cast|set-prototype)\/[a-z0-9-]+\.(glb|webp)$/.test(path)||/^\/numerals\/[a-z0-9-]+\.webp$/.test(path)||/^\/photos\/filler-[a-z-]+\.webp$/.test(path)||path==='/environments/catalog-rim.hdr'){root=join(repo,'public');rel=path.slice(1)}
 else if(/^\/three\/(?:build|examples\/jsm)\/[a-zA-Z0-9_./-]+\.js$/.test(path)){root=join(repo,'node_modules');rel=path.slice(1)}
 else{res.writeHead(404).end();return}
 const file=resolve(root,rel);if(!file.startsWith(resolve(root)+sep)||!statSync(file).isFile()){res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});createReadStream(file).pipe(res);
 }catch(error){if(!res.headersSent)res.writeHead(500);res.end('Preview asset unavailable');console.error(error.message)}
}).listen(port,'127.0.0.1',()=>console.log('Preview: http://127.0.0.1:'+port+'/'));