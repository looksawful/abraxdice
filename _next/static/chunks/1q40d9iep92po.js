(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,38210,e=>{"use strict";var t=e.i(90072),a=e.i(8560),i=e.i(23490);let n=new t.cE,o=new t._i,r=new t._m,l=new t.cE,s=new t.x3;class u{constructor(){this.tolerance=-1,this.faces=[],this.newFaces=[],this.assigned=new f,this.unassigned=new f,this.vertices=[]}setFromPoints(e){if(e.length>=4){this.makeEmpty();for(let t=0,a=e.length;t<a;t++)this.vertices.push(new h(e[t]));this._compute()}return this}setFromObject(e){let a=[];return e.updateMatrixWorld(!0),e.traverse(function(e){let i=e.geometry;if(void 0!==i){let n=i.attributes.position;if(void 0!==n)for(let i=0,o=n.count;i<o;i++){let o=new t.cE;o.fromBufferAttribute(n,i).applyMatrix4(e.matrixWorld),a.push(o)}}}),this.setFromPoints(a)}containsPoint(e){let t=this.faces;for(let a=0,i=t.length;a<i;a++)if(t[a].distanceToPoint(e)>this.tolerance)return!1;return!0}intersectRay(e,t){let a=this.faces,i=-1/0,n=1/0;for(let t=0,o=a.length;t<o;t++){let o=a[t],r=o.distanceToPoint(e.origin),l=o.normal.dot(e.direction);if(r>0&&l>=0)return null;let s=0!==l?-r/l:0;if(!(s<=0)&&(l>0?n=Math.min(s,n):i=Math.max(s,i),i>n))return null}return -1/0!==i?e.at(i,t):e.at(n,t),t}intersectsRay(e){return null!==this.intersectRay(e,n)}makeEmpty(){return this.faces=[],this.vertices=[],this}_addVertexToFace(e,t){return e.face=t,null===t.outside?this.assigned.append(e):this.assigned.insertBefore(t.outside,e),t.outside=e,this}_removeVertexFromFace(e,t){return e===t.outside&&(null!==e.next&&e.next.face===t?t.outside=e.next:t.outside=null),this.assigned.remove(e),this}_removeAllVerticesFromFace(e){if(null!==e.outside){let t=e.outside,a=e.outside;for(;null!==a.next&&a.next.face===e;)a=a.next;return this.assigned.removeSubList(t,a),t.prev=a.next=null,e.outside=null,t}}_deleteFaceVertices(e,t){let a=this._removeAllVerticesFromFace(e);if(void 0!==a)if(void 0===t)this.unassigned.appendChain(a);else{let e=a;do{let a=e.next;t.distanceToPoint(e.point)>this.tolerance?this._addVertexToFace(e,t):this.unassigned.append(e),e=a}while(null!==e)}return this}_resolveUnassignedPoints(e){if(!1===this.unassigned.isEmpty()){let t=this.unassigned.first();do{let a=t.next,i=this.tolerance,n=null;for(let a=0;a<e.length;a++){let o=e[a];if(0===o.mark){let e=o.distanceToPoint(t.point);if(e>i&&(i=e,n=o),i>1e3*this.tolerance)break}}null!==n&&this._addVertexToFace(t,n),t=a}while(null!==t)}return this}_computeExtremes(){let e=new t.cE,a=new t.cE,i=[],n=[];for(let e=0;e<3;e++)i[e]=n[e]=this.vertices[0];e.copy(this.vertices[0].point),a.copy(this.vertices[0].point);for(let t=0,o=this.vertices.length;t<o;t++){let o=this.vertices[t],r=o.point;for(let t=0;t<3;t++)r.getComponent(t)<e.getComponent(t)&&(e.setComponent(t,r.getComponent(t)),i[t]=o);for(let e=0;e<3;e++)r.getComponent(e)>a.getComponent(e)&&(a.setComponent(e,r.getComponent(e)),n[e]=o)}return this.tolerance=3*Number.EPSILON*(Math.max(Math.abs(e.x),Math.abs(a.x))+Math.max(Math.abs(e.y),Math.abs(a.y))+Math.max(Math.abs(e.z),Math.abs(a.z))),{min:i,max:n}}_computeInitialHull(){let e,t,a=this.vertices,i=this._computeExtremes(),n=i.min,s=i.max,u=0,d=0;for(let e=0;e<3;e++){let t=s[e].point.getComponent(e)-n[e].point.getComponent(e);t>u&&(u=t,d=e)}let h=n[d],f=s[d];u=0,o.set(h.point,f.point);for(let t=0,i=this.vertices.length;t<i;t++){let i=a[t];if(i!==h&&i!==f){o.closestPointToPoint(i.point,!0,l);let t=l.distanceToSquared(i.point);t>u&&(u=t,e=i)}}u=-1,r.setFromCoplanarPoints(h.point,f.point,e.point);for(let i=0,n=this.vertices.length;i<n;i++){let n=a[i];if(n!==h&&n!==f&&n!==e){let e=Math.abs(r.distanceToPoint(n.point));e>u&&(u=e,t=n)}}let m=[];if(0>r.distanceToPoint(t.point)){m.push(c.create(h,f,e),c.create(t,f,h),c.create(t,e,f),c.create(t,h,e));for(let e=0;e<3;e++){let t=(e+1)%3;m[e+1].getEdge(2).setTwin(m[0].getEdge(t)),m[e+1].getEdge(1).setTwin(m[t+1].getEdge(0))}}else{m.push(c.create(h,e,f),c.create(t,h,f),c.create(t,f,e),c.create(t,e,h));for(let e=0;e<3;e++){let t=(e+1)%3;m[e+1].getEdge(2).setTwin(m[0].getEdge((3-e)%3)),m[e+1].getEdge(0).setTwin(m[t+1].getEdge(1))}}for(let e=0;e<4;e++)this.faces.push(m[e]);for(let i=0,n=a.length;i<n;i++){let n=a[i];if(n!==h&&n!==f&&n!==e&&n!==t){u=this.tolerance;let e=null;for(let t=0;t<4;t++){let a=this.faces[t].distanceToPoint(n.point);a>u&&(u=a,e=this.faces[t])}null!==e&&this._addVertexToFace(n,e)}}return this}_reindexFaces(){let e=[];for(let t=0;t<this.faces.length;t++){let a=this.faces[t];0===a.mark&&e.push(a)}return this.faces=e,this}_nextVertexToAdd(){if(!1===this.assigned.isEmpty()){let e,t=0,a=this.assigned.first().face,i=a.outside;do{let n=a.distanceToPoint(i.point);n>t&&(t=n,e=i),i=i.next}while(null!==i&&i.face===a)return e}}_computeHorizon(e,t,a,i){let n;this._deleteFaceVertices(a),a.mark=1,n=null===t?t=a.getEdge(0):t.next;do{let t=n.twin,a=t.face;0===a.mark&&(a.distanceToPoint(e)>this.tolerance?this._computeHorizon(e,t,a,i):i.push(n)),n=n.next}while(n!==t)return this}_addAdjoiningFace(e,t){let a=c.create(e,t.tail(),t.head());return this.faces.push(a),a.getEdge(-1).setTwin(t.twin),a.getEdge(0)}_addNewFaces(e,t){this.newFaces=[];let a=null,i=null;for(let n=0;n<t.length;n++){let o=t[n],r=this._addAdjoiningFace(e,o);null===a?a=r:r.next.setTwin(i),this.newFaces.push(r.face),i=r}return a.next.setTwin(i),this}_addVertexToHull(e){let t=[];return this.unassigned.clear(),this._removeVertexFromFace(e,e.face),this._computeHorizon(e.point,null,e.face,t),this._addNewFaces(e,t),this._resolveUnassignedPoints(this.newFaces),this}_cleanup(){return this.assigned.clear(),this.unassigned.clear(),this.newFaces=[],this}_compute(){let e;for(this._computeInitialHull();void 0!==(e=this._nextVertexToAdd());)this._addVertexToHull(e);return this._reindexFaces(),this._cleanup(),this}}class c{constructor(){this.normal=new t.cE,this.midpoint=new t.cE,this.area=0,this.constant=0,this.outside=null,this.mark=0,this.edge=null}static create(e,t,a){let i=new c,n=new d(e,i),o=new d(t,i),r=new d(a,i);return n.next=r.prev=o,o.next=n.prev=r,r.next=o.prev=n,i.edge=n,i.compute()}getEdge(e){let t=this.edge;for(;e>0;)t=t.next,e--;for(;e<0;)t=t.prev,e++;return t}compute(){let e=this.edge.tail(),t=this.edge.head(),a=this.edge.next.head();return s.set(e.point,t.point,a.point),s.getNormal(this.normal),s.getMidpoint(this.midpoint),this.area=s.getArea(),this.constant=this.normal.dot(this.midpoint),this}distanceToPoint(e){return this.normal.dot(e)-this.constant}}class d{constructor(e,t){this.vertex=e,this.prev=null,this.next=null,this.twin=null,this.face=t}head(){return this.vertex}tail(){return this.prev?this.prev.vertex:null}length(){let e=this.head(),t=this.tail();return null!==t?t.point.distanceTo(e.point):-1}lengthSquared(){let e=this.head(),t=this.tail();return null!==t?t.point.distanceToSquared(e.point):-1}setTwin(e){return this.twin=e,e.twin=this,this}}class h{constructor(e){this.point=e,this.prev=null,this.next=null,this.face=null}}class f{constructor(){this.head=null,this.tail=null}first(){return this.head}last(){return this.tail}clear(){return this.head=this.tail=null,this}insertBefore(e,t){return t.prev=e.prev,t.next=e,null===t.prev?this.head=t:t.prev.next=t,e.prev=t,this}insertAfter(e,t){return t.prev=e,t.next=e.next,null===t.next?this.tail=t:t.next.prev=t,e.next=t,this}append(e){return null===this.head?this.head=e:this.tail.next=e,e.prev=this.tail,e.next=null,this.tail=e,this}appendChain(e){for(null===this.head?this.head=e:this.tail.next=e,e.prev=this.tail;null!==e.next;)e=e.next;return this.tail=e,this}remove(e){return null===e.prev?this.head=e.next:e.prev.next=e.next,null===e.next?this.tail=e.prev:e.next.prev=e.prev,this}removeSubList(e,t){return null===e.prev?this.head=t.next:e.prev.next=t.next,null===t.next?this.tail=e.prev:t.next.prev=e.prev,this}isEmpty(){return null===this.head}}var m=t;class p extends m.ld{constructor(e=[]){super();let t=[],a=[],i=new u().setFromPoints(e).faces;for(let e=0;e<i.length;e++){let n=i[e],o=n.edge;do{let e=o.head().point;t.push(e.x,e.y,e.z),a.push(n.normal.x,n.normal.y,n.normal.z),o=o.next}while(o!==n.edge)}this.setAttribute("position",new m.ki(t,3)),this.setAttribute("normal",new m.ki(a,3))}}var g=e.i(29582),v=e.i(41779);let x=`
  uniform float uInk;
  uniform float uGlint;
    float grain(vec2 cell) {
      return fract(52.9829189 * fract(dot(cell, vec2(.06711056, .00583715))));
    }
`,y=`
  vec2 numeralUv = fract(vMapUv * vec2(8., 4.));
    float drift = .55 * numeralUv.y + .25 * numeralUv.x + .12 * sin(numeralUv.x * 12.);
    float threshold = .12 + .76 * (.48 * grain(floor(numeralUv * 56.))
      + .19 * grain(floor(numeralUv * 23.)) + .33 * drift);
    float reveal = smoothstep(threshold - .065, threshold + .065, uInk);
  diffuseColor.a *= reveal;
  if (diffuseColor.a <= .001) discard;
`,w=`
    float diagonal = .76 * numeralUv.x + .24 * numeralUv.y;
    float offset = (diagonal - uGlint) * 5.4;
    float gleam = exp(-offset * offset) * smoothstep(.58, .98, uInk);
    totalEmissiveRadiance += vec3(1., .84, .59) * gleam * .44;
`,b=`
  uniform vec3 uNextTint;
  uniform vec3 uNextDye;
  uniform vec3 uNextRim;
  uniform float uNextDistance;
  uniform float uPaintFlow;
  uniform float uFlowDirection;
    float pigmentFront(vec3 point) {
      float x = point.x * uFlowDirection;
      float curl = sin(point.y * 3.8 - point.z * 2.5 + uPaintFlow * 5.4);
      float fold = sin(point.z * 4.8 + point.y * 2.0 + .75 * curl);
      return clamp(.5 + .235 * x + .09 * point.y - .065 * point.z
        + .112 * curl + .043 * fold, .07, .93);
    }

    float pigmentFill(float front) {
      return smoothstep(front - .024, front + .024, uPaintFlow);
    }
`,F=`
  if (uPaintFlow > 0.) {
    vec3 point = p / uCastScale;
        vec3 path = ray * material.thickness / uCastScale;
        float nearFront = pigmentFront(point + path * .15);
        float midFront = pigmentFront(point + path * .46);
        float farFront = pigmentFront(point + path * .82);
        float fill = .36 * pigmentFill(nearFront) + .37 * pigmentFill(midFront)
          + .27 * pigmentFill(farFront);
        float seamDistance = min(abs(uPaintFlow - nearFront), abs(uPaintFlow - midFront));
        seam = (1. - smoothstep(.012, .049, seamDistance))
          * (.68 + .32 * sin(p.y * 18. + p.z * 15. + 2. * sin(p.x * 6.)));
    material.attenuationColor = exp(mix(log(material.attenuationColor), log(uNextTint), fill));
    material.attenuationDistance = mix(material.attenuationDistance, uNextDistance, fill);
    dyeDensity = mix(uDyeDensity, uNextDye, fill);
  }
`,E=g.c.find(e=>"clear"===e.id).shell,M=Object.fromEntries(g.n.map(e=>[e.shell,e.tint])),k=new t.Es(M["#A62D35"]),B=[...Array.from({length:21},(e,t)=>String(t)),"00","30","40","50","60","70","80","90"];async function C(e,a){let i=await new t.H5().loadAsync(`${a}/numerals/${e}.webp`);return i.colorSpace=t.nj,i}function A(e,t){e.set(.72*Math.log(t.r)/Math.log(k.r),1.65*Math.log(t.g)/Math.log(k.g),1.26*Math.log(t.b)/Math.log(k.b))}async function z(e,n,o,r=!1,l,s){let c,d,h,f,m=e=>e.then(e=>(o?.(),e));if(l&&"d4"!==e.shape)throw Error("Authored variant requires D4");let k="d%"===e.shape?"d00":e.shape,P=s??l,S=void 0===s?!!l:null!==s,_=P?(0,g.Z)(P,n):`${n}/models/cast/${k}.glb?v=2`,[{scene:D},T]=await Promise.all([m(new i.GLTFLoader().loadAsync(_)),S&&void 0!==s?Promise.resolve(null):m(C(e.font,n))]),N=P?D.userData.castPlanes:void 0,V=Array.isArray(N)&&N.length>0&&N.length<=36?N:void 0,q=new Set,O,R=[];if(P){let a=[];if(D.traverse(e=>{if(!(e instanceof t.kE))return;let i=e.material.name;i.startsWith("Engraving")?q.add(e):i.startsWith("Body")&&a.push(e)}),1!==a.length||!q.size)throw Error("Authored cast requires body and engraving meshes");if(h=(d=a[0]).geometry,O=V??function(e){let a=e.geometry.getAttribute("position"),i=Array.from({length:a.count},(e,i)=>new t.cE().fromBufferAttribute(a,i)),n=new u().setFromPoints(i),o=[];for(let e of n.faces){let t=e.normal;e.area<1e-6||e.constant<=1e-6||o.some(a=>a[0]*t.x+a[1]*t.y+a[2]*t.z>.99999&&1e-4>Math.abs(a[3]-e.constant))||o.push([t.x,t.y,t.z,e.constant])}if(!o.length||o.length>36||o.some(e=>e[3]<=0))throw Error("Unsupported authored convex envelope: "+o.length+"; min "+Math.min(...o.map(e=>e[3])));return o}(d),l){if(4!==(R=function(e,a,i){let n=[];for(let e of i){let a=e.geometry.getAttribute("position");for(let e=0;e<a.count;e++)n.push(new t.cE().fromBufferAttribute(a,e))}return a.filter(t=>Math.max(Math.abs(t[0]),Math.abs(t[2]))>.94&&("d4-1"===e?.01>Math.abs(t[1]):t[1]<-.2&&t[1]>-.4)).map(a=>{let i=new t.cE(a[0],a[1],a[2]).normalize(),o=new t.cE(0,1,0).addScaledVector(i,-i.y).normalize(),r=new t.cE().crossVectors(o,i),l=("d4-1"===e?["4","1","2","3"]:["1","4","3","2"])[Math.abs(i.x)>Math.abs(i.z)?i.x>0?0:1:i.z>0?2:3],s=n.filter(e=>.04>Math.abs(i.dot(e)-a[3]));if(!s.length)throw Error("Missing D4 engraving");let u=s.map(e=>e.dot(r)),c=s.map(e=>e.dot(o)),d=Math.min(...u),h=Math.max(...u),f=Math.min(...c),m=Math.max(...c),p=i.clone().multiplyScalar(a[3]+.0025).addScaledVector(r,(d+h)/2).addScaledVector(o,(f+m)/2);return{normal:i.toArray(),up:o.toArray(),center:p.toArray(),size:1.23*Math.max(h-d,m-f),label:l}}).sort((e,t)=>Number(e.label)-Number(t.label))}(l,O,q)).length)throw Error("Expected four D4 markings");(!S||void 0===s)&&(f=function(e,a){let i=e.getAttribute("position"),n=Array.from({length:i.count},(e,a)=>new t.cE().fromBufferAttribute(i,a)),o=new p(n);if(!a)return o;let r=e=>`${e.x},${e.y},${e.z}`,l=new Map(n.map((e,t)=>[r(e),t])),s=e.getAttribute("normal"),u=o.getAttribute("position"),c=o.getAttribute("normal"),d=new t.cE;for(let e=0;e<u.count;e++){let t=l.get(r(d.fromBufferAttribute(u,e)));void 0!==t&&(d.fromBufferAttribute(s,t),c.setXYZ(e,d.x,d.y,d.z))}return o}(h,!!V),S||(d.geometry=f))}else c=function(e,a,i){let n=e.map(()=>0),o=new t.cE,r=new t.cE,l=new t.cE,s=new t.cE,u=new t.cE,c=new t.cE,d=new t.cE;for(let t of a){let a=t.geometry.getAttribute("position"),i=t.geometry.index;for(let t=0;t<(i?.count??a.count);t+=3){o.fromBufferAttribute(a,i?.getX(t)??t),r.fromBufferAttribute(a,i?.getX(t+1)??t+1),l.fromBufferAttribute(a,i?.getX(t+2)??t+2),s.copy(o).add(r).add(l).multiplyScalar(1/3),u.subVectors(r,o).cross(c.subVectors(l,o));let h=u.length();h<1e-8||e.forEach((e,t)=>{d.set(e[0],e[1],e[2]);let a=e[3]-d.dot(s),i=d.dot(u);a>-.01&&a<.18&&i>.985*h&&(n[t]+=i)})}}let h=e.map(([e,a,i],o)=>({normal:new t.cE(e,a,i),score:n[o]})).filter(e=>e.score>0).sort((e,t)=>t.score-e.score),f=[];for(let{normal:e}of h)if(f.some(t=>t.dot(e)>.985)||f.push(e),f.length===i)break;if(f.length!==i)throw Error("Missing numbered faces in authored cast");return f.sort((e,t)=>t.y-e.y||t.x-e.x||t.z-e.z).map((e,a)=>{let i=Math.abs(e.y)>.95?new t.cE(0,0,-1):new t.cE(0,1,0);return{normal:e.toArray(),up:i.addScaledVector(e,-i.dot(e)).normalize().toArray(),label:"face-"+(a+1)}})}(O,q,"d%"===e.shape?10:Number(e.shape.slice(1)))}else({castPlanes:O,markings:R}=D.children[0].userData);let I=new Float32Array(144);O.slice(0,36).forEach((e,t)=>I.set(e,4*t));let U=Math.min(...O.map(e=>e[3]))/1.335319,L=R.map(e=>new t.cE(...e.normal)),$=c??R.map(({normal:e,up:t,label:a})=>({normal:e,up:t,label:a})),H=new t.Ox({color:"#fff1ea",transmission:1,thickness:1,flatShading:!V,roughness:.105,ior:1.52,envMapIntensity:.58}),j=new t.cE(1,1,1),K=new t.cE,X={ink:{value:1},glint:{value:1.7}},W={value:0},G={value:0},Y={value:null},Z={value:new Float32Array(8)},Q={value:0},J={value:new t.Es(E)},ee={uNextTint:{value:new t.Es},uNextOpaqueBody:{value:0},uNextBlackBody:{value:0},uNextDye:{value:new t.cE},uNextRim:{value:new t.cE},uNextDistance:{value:1},uPaintFlow:{value:0},uFlowDirection:{value:1}},et=e=>U*("#000000"===e?.97:1.32);H.customProgramCacheKey=()=>(r?"cast-transition":"cast-still")+":folded-foil",H.onBeforeCompile=e=>{e.uniforms.uCastPlanes={value:I},e.uniforms.uRimFilter={value:j},e.uniforms.uDyeDensity={value:K},e.uniforms.uCastScale={value:U},e.uniforms.uOpaqueBody=Q,e.uniforms.uBlackBody=W,e.uniforms.uFoil=G,e.uniforms.uFoilTriangles=Y,e.uniforms.uFoilBounds=Z,e.uniforms.uOpaqueColor=J,r&&Object.assign(e.uniforms,ee),e.vertexShader="varying vec3 vCastPosition;\n"+e.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvCastPosition = position;"),e.fragmentShader=`
      varying vec3 vCastPosition;
      uniform vec4 uCastPlanes[36];
      uniform vec3 uRimFilter;
      uniform vec3 uDyeDensity;
      uniform float uCastScale;
      uniform float uOpaqueBody;
      uniform float uBlackBody;
      uniform float uFoil;
      uniform sampler2D uFoilTriangles;
      uniform vec4 uFoilBounds[2];
      uniform vec3 uOpaqueColor;
      ${r?"uniform float uNextOpaqueBody; uniform float uNextBlackBody;":""}
      ${r?b:""}

      float pathThroughCast(vec3 start, vec3 ray) {
        float distance = 4.0;
        for (int i = 0; i < 36; i++) {
          vec4 plane = uCastPlanes[i];
          float slope = dot(plane.xyz, ray);
          if (slope > 0.0001) distance = min(distance, (plane.w - dot(plane.xyz, start)) / slope);
        }
        return clamp(distance, 0.014, 3.4);
      }

      float dyeConcentration(vec3 p) {
        float warp = sin(p.z * 3.8 + p.y * 2.4) + 0.37 * sin(p.z * 7.7 - p.x * 4.0);
        float vein = sin(p.x * 3.1 - p.y * 1.85 + warp);
        float wisps = sin(p.z * 9.5 + p.y * 6.0 + warp * 3.8);
        return smoothstep(-0.26, 0.70, vein + wisps * 0.17);
      }
      // Sample inclusions on the refracted ray, in D20-normalized model coordinates.
      vec2 internalBubble(vec3 start, vec3 ray, float path, vec3 light, vec3 center, float radius) {
        vec3 offset = center - start;
        float depth = dot(offset, ray);
        vec3 radial = ray * depth - offset;
        float distance = length(radial) / radius;
        float pixel = fwidth(distance);
        float blur = 0.12 + 0.13 * max(0.0, depth) + min(pixel, 0.45);
        float body = 1.0 - smoothstep(0.6 - 0.4 * blur, 1.0 + blur, distance);
        float rim = 1.0 - smoothstep(0.02, blur, abs(distance - 0.85));
        float facing = dot(radial, light) / radius;
        float glint = rim * smoothstep(0.16, 0.76, facing);
        float shade = rim * smoothstep(0.0, 0.82, -facing);
        float inside = smoothstep(0.0, radius, depth) * smoothstep(0.0, radius, path - depth);
        float visibility = inside * exp(-0.28 * max(0.0, depth)) * (1.0 - smoothstep(0.65, 1.65, pixel));
        return vec2(glint, 0.32 * shade + 0.06 * body) * visibility;
      }

      // Intersect actual folded leaf facets, only within the cast and the two
      // small cluster bounds. A nearest hit avoids adding overlapping gold light.
      bool foilHit(vec3 start, vec3 ray, float path, out vec3 normal, out float depth, out float roughness) {
        depth = path;
        bool found = false;
        for (int cluster = 0; cluster < 2; cluster++) {
          vec4 bound = uFoilBounds[cluster];
          vec3 offset = start - bound.xyz;
          float along = clamp(-dot(offset,ray),0.,depth);
          vec3 radial = offset + ray*along;
          if (dot(radial,radial) > bound.w*bound.w) continue;
          for (int facet = 0; facet < 48; facet++) {
            int index = (cluster*48+facet)*3;
            vec4 a = texelFetch(uFoilTriangles,ivec2(index,0),0);
            vec3 e1 = texelFetch(uFoilTriangles,ivec2(index+1,0),0).xyz-a.xyz;
            vec3 e2 = texelFetch(uFoilTriangles,ivec2(index+2,0),0).xyz-a.xyz;
            vec3 p = cross(ray,e2);
            float determinant = dot(e1,p);
            if (abs(determinant) < 1e-7) continue;
            vec3 t = start-a.xyz;
            float u = dot(t,p)/determinant;
            if (u < 0. || u > 1.) continue;
            vec3 q = cross(t,e1);
            float v = dot(ray,q)/determinant;
            if (v < 0. || u+v > 1.) continue;
            float hit = dot(e2,q)/determinant;
            if (hit <= .001 || hit >= depth) continue;
            depth = hit;
            normal = normalize(cross(e1,e2));
            roughness = a.w;
            found = true;
          }
        }
        return found;
      }
      float pigmentFleck(vec3 start, vec3 ray, float path) {
        vec3 stretch = vec3(9.0, 24.0, 17.0);
        vec3 offset = (start - vec3(0.42, 0.12, -0.38)) * stretch;
        vec3 direction = ray * stretch;
        float depth = clamp(-dot(offset, direction) / dot(direction, direction), 0.0, path);
        return 1.0 - smoothstep(0.18, 1.0, length(offset + depth * direction));
      }
    `+e.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float castOpaque = ${r?"mix(uOpaqueBody, uNextOpaqueBody, uPaintFlow)":"uOpaqueBody"};
      diffuseColor.rgb = mix(diffuseColor.rgb, uOpaqueColor, castOpaque);
      float blackBody = ${r?"mix(uBlackBody, uNextBlackBody, uPaintFlow)":"uBlackBody"};
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.060, .063, .067), blackBody);
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, .18, blackBody);
    `).replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      float grazing = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
      vec3 rim = ${r?"mix(uRimFilter, uNextRim, uPaintFlow)":"uRimFilter"};
      reflectedLight.indirectSpecular *= mix(vec3(1.0), rim, smoothstep(0.18, 0.75, grazing));
    `).replace("#include <transmission_fragment>",a.Y.transmission_fragment.replace("vec4 transmitted =",`
        vec3 p = vCastPosition;
        mat3 toLocal = transpose(mat3(modelMatrix));
        vec3 ray = refract(-normalize(toLocal * v), normalize(toLocal * n), 1.0 / material.ior);
        material.thickness = pathThroughCast(p, ray);
        vec3 dyeDensity = uDyeDensity;
        float seam = 0.;
        ${r?F:""}
        float opticalDepth = material.thickness / material.attenuationDistance;
        float haze = 1.0 - exp(-opticalDepth * 0.22);
        float castModelScale = length(modelMatrix[0].xyz);
        material.attenuationDistance *= castModelScale;
        float transmissionRoughness = mix(material.roughness, 0.21, haze);
        vec4 transmitted =`).replace("n, v, material.roughness,","n, v, transmissionRoughness,").replace("material.transmissionAlpha = mix",`
          float stain = 0.0;
          for (int step = 0; step < 6; step++) {
            vec3 point = p + ray * material.thickness * ((float(step) + 0.5) / 6.0);
            stain += dyeConcentration(point / uCastScale);
          }
          transmitted.rgb *= exp(-opticalDepth * (stain / 6.0) * dyeDensity) * (1.0 - .22 * seam);
          vec3 start = p / uCastScale;
          float path = material.thickness / uCastScale;
          vec3 light = normalize(toLocal * vec3(-0.8, 0.6, 0.25));
          vec2 bubbles = internalBubble(start, ray, path, light, vec3(-0.45, 0.31, 0.55), 0.043);
          bubbles += internalBubble(start, ray, path, light, vec3(0.28, -0.27, 0.12), 0.058);
          bubbles += internalBubble(start, ray, path, light, vec3(-0.12, -0.39, -0.61), 0.031);
          transmitted.rgb *= 1.0 - bubbles.y - 0.085 * pigmentFleck(start, ray, path);
          // Approximate the tinted skin at the thinnest corners, as in the lab study.
          float skinDepth = 0.22 * uCastScale * exp(-material.thickness * 2.5 / uCastScale);
          transmitted.rgb *= volumeAttenuation(skinDepth * castModelScale,
            material.attenuationColor, material.attenuationDistance);
          // An internal glint stays legible even where the transmitted background is dark.
          vec3 bubbleLight = 0.10 * sqrt(material.attenuationColor);
          transmitted.rgb += bubbleLight * bubbles.x;
          // Keep the color transition smooth while fully suppressing transmitted light in neutral resin.
          material.transmission *= 1.0 - min(1.0, castOpaque + .90 * blackBody);
                    #ifdef USE_ENVMAP
          if (uFoil > .5) {
            vec3 foilNormal;
            float foilDepth, foilRoughness;
            if (foilHit(start,ray,path,foilNormal,foilDepth,foilRoughness)) {
              vec3 flakeNormal = normalize(mat3(viewMatrix * modelMatrix) * foilNormal);
              vec3 flakeView = normalize(mat3(viewMatrix * modelMatrix) * -ray);
              flakeNormal *= dot(flakeNormal,flakeView) < 0. ? -1. : 1.;
              float grazingFoil = pow(1.-abs(dot(flakeNormal,flakeView)),5.);
              vec3 fresnel = mix(vec3(1.,.687,.283),vec3(1.),grazingFoil);
              // Foil remains near the skin in dense resin, and is darker at depth.
              float visibility = exp(-foilDepth*(1.1 + 6.*blackBody + 8.*castOpaque));
              transmitted.rgb *= 1.-.78*visibility;
              totalDiffuse *= 1.-.3*visibility;
              totalSpecular += getIBLRadiance(flakeView,flakeNormal,foilRoughness)*fresnel*visibility;
            }
          }
          #endif
          material.transmissionAlpha = mix
        `))};let ea=new t.aV({color:"#d49b38",metalness:.69,roughness:.33,map:T,transparent:!0,alphaTest:.28}),ei=P?new t.aV({color:"#d49b38",metalness:.69,roughness:.33,transparent:!0,opacity:1}):null;r&&(ea.onBeforeCompile=e=>{e.uniforms.uInk=X.ink,e.uniforms.uGlint=X.glint,e.fragmentShader=x+e.fragmentShader.replace("#include <alphatest_fragment>","#include <alphatest_fragment>\n"+y).replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\n"+w)}),D.traverse(e=>{if(!(e instanceof t.kE))return;e.material.dispose();let a=q.has(e);e.material=a&&ei?ei:H,a&&(e.visible=S)});let en=[];T&&R.forEach((e,a)=>{let i=L[a],n=new t.cE(...e.up),o=new t.cE().crossVectors(n,i),r=new t.CQ(e.size,e.size),l=r.getAttribute("uv"),s=B.indexOf(e.label);for(let e=0;e<l.count;e++)l.setXY(e,(s%8+l.getX(e))/8,(3-Math.floor(s/8)+l.getY(e))/4);let u=new t.kE(r,ea);u.position.set(...e.center),u.quaternion.setFromRotationMatrix(new t.nd().makeBasis(o,n,i)),u.visible=!S,en.push(u),D.add(u)});let eo={value:1};if(r)for(let e of[H,ea,ei]){if(!e)continue;let t=e.onBeforeCompile.bind(e),a=e.customProgramCacheKey();e.onBeforeCompile=(e,a)=>{t(e,a),e.uniforms.uInspectDim=eo,e.fragmentShader="uniform float uInspectDim;\n"+e.fragmentShader.replace("#include <opaque_fragment>","outgoingLight *= uInspectDim;\n#include <opaque_fragment>")},e.customProgramCacheKey=()=>a+":inspection-dim"}return{scene:D,normals:L,setInspectionDim(e){eo.value=Math.max(0,Math.min(1,e))},faceFrames:$,engraved:S,effects:X,paintProgress:ee.uPaintFlow,get bodyOpacity(){return Q.value},setFoil(a){if(a&&!Y.value){let{vertices:a,bounds:i}=function(e,a,i){let n=e.map(([e,i,n,o])=>({normal:new t.cE(e,i,n),distance:o/a})),o=0x811c9dc5;for(let e of i)o=Math.imul(o^e.charCodeAt(0),0x1000193);let r=()=>(o=Math.imul(o,1664525)+0x3c6ef35f>>>0)/0x100000000,l=()=>{let e=2*r()-1,a=2*Math.PI*r(),i=Math.sqrt(1-e*e);return new t.cE(i*Math.cos(a),i*Math.sin(a),e)},s=e=>{let t=1;for(let a of n){let i=a.normal.dot(e);i>0&&(t=Math.min(t,(a.distance-.045)/i))}return e.multiplyScalar(t)},u=new Float32Array(1152),c=new Float32Array(8),d=0,h=(e,t)=>{u.set([e.x,e.y,e.z,t],d),d+=4},f=[new t.cE(-.8,.75,1),new t.cE(.9,-.6,-1)];for(let e=0;e<2;e++){let a=(function(e,a){let i=new t.cE,n=-1/0;for(let o=0;o<e.length;o++)for(let r=o+1;r<e.length;r++){let l=e[o],s=e[r],u=new t.cE().crossVectors(l.normal,s.normal);for(let o=r+1;o<e.length;o++){let r=e[o],c=new t.cE().crossVectors(s.normal,r.normal),d=l.normal.dot(c);if(1e-6>Math.abs(d))continue;let h=c.multiplyScalar(l.distance).addScaledVector(new t.cE().crossVectors(r.normal,l.normal),s.distance).addScaledVector(u,r.distance).divideScalar(d),f=h.dot(a);f<=n||e.some(e=>e.normal.dot(h)>e.distance+1e-4)||(i=h,n=f)}}if(!Number.isFinite(n))throw Error("Foil requires a closed convex cast");return i})(n,f[e].addScaledVector(l(),.24)).multiplyScalar(.93),i=0===e?1:.8,o=[];for(let e=0;e<6;e++){let e=a.clone().addScaledVector(l(),(.022+.086*r())*i),n=l(),u=new t.cE().crossVectors(n,.9>Math.abs(n.y)?new t.cE(0,1,0):new t.cE(1,0,0)).normalize(),c=new t.cE().crossVectors(n,u),d=(.125+.075*r())*i,f=.57+.4*r(),m=s(e.clone().addScaledVector(n,d*(r()>.5?.24:-.24))),p=Array.from({length:8},(t,a)=>{let i=2*Math.PI*(a+.4*(r()-.5))/8,o=d*(.54+.57*r());return s(e.clone().addScaledVector(u,o*Math.cos(i)).addScaledVector(c,o*Math.sin(i)*f).addScaledVector(n,d*(.48*(r()-.5)+(a%2==0?.12:-.12))))});for(let e=0;e<8;e++){let t=p[e],a=p[(e+1)%8],i=.14+.08*r();h(m,i),h(t,i),h(a,i),o.push(m,t,a)}}let u=o.reduce((e,t)=>e.add(t),new t.cE).divideScalar(o.length),d=Math.max(...o.map(e=>e.distanceTo(u)))+.002;c.set([u.x,u.y,u.z,d],4*e)}return{vertices:u,bounds:c}}(O,U,e.shape+":"+(l??"")),n=new t.U7(a,a.length/4,1,t.W1,t.h5);n.needsUpdate=!0,Y.value=n,Z.value=i}G.value=+!!a},texture:T,setShell(e){W.value=+("#000000"===e),ee.uNextBlackBody.value=W.value,Q.value=+(e===E),ee.uNextOpaqueBody.value=Q.value;let[t,a,i]=v.rimFilters[e];j.set(t,a,i),A(K,H.attenuationColor.set(M[e])),H.attenuationDistance=et(e),ee.uPaintFlow.value=0},preparePaint(e){ee.uNextBlackBody.value=+("#000000"===e),ee.uNextOpaqueBody.value=+(e===E);let[t,a,i]=v.rimFilters[e];A(ee.uNextDye.value,ee.uNextTint.value.set(M[e])),ee.uNextRim.value.set(t,a,i),ee.uNextDistance.value=et(e),ee.uFlowDirection.value="#196641"===e||"#215BA8"===e?-1:1},setFont(e,t){if(ea.map?.dispose(),ea.map=e,d&&h&&f){let e="nova-flat"===t;for(let t of(d.geometry=e?h:f,q))t.visible=e;for(let t of en)t.visible=!e}},setInk(e){let{paint:t,metalness:a,roughness:i}=g.C.find(t=>t.id===e);for(let e of[ea,ei])e&&(e.color.set(t),e.metalness=a,e.roughness=i)},dispose(){D.traverse(e=>{e instanceof t.kE&&e.geometry.dispose()}),H.dispose(),Y.value?.dispose(),ea.dispose(),ea.map?.dispose(),ei?.dispose(),d&&h&&f&&(d.geometry===h?f:h).dispose()}}}e.s(["loadCastDie",0,z,"loadNumerals",0,C],38210)}]);