// node scripts/glb.cjs [out.glb] [coat]  -> rigged glTF 2.0 with every clip at 30 fps
const fs=require('fs');require('../web/joints.js');require('../web/mesh.js');require('../web/rig.js')
const coat=+process.argv[3]||0,pet=MarmoRig.pet[coat]
if(pet)require('../web/'+MarmoRig.pets[pet].key+'.js')
const {list,id}=Kit,{vertices:v,indices:every}=marmoArrived()[pet],N=19,n=v.length/N,worn=i=>{const o=i*19;return !v[o+14]||!v[o+15]||v[o+15]===coat+1},indices=every.filter((_,i)=>worn(every[i-i%3]))
const lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,pal=MarmoRig.palettes[coat].map(c=>c.match(/../g).map(h=>lin(parseInt(h,16)/255)))
const chunks=[],g={asset:{version:'2.0',generator:'Marmo'},scene:0,scenes:[{nodes:[0,list.length]}],nodes:[],meshes:[],skins:[],accessors:[],bufferViews:[],buffers:[],animations:[],materials:[{name:'Marmo '+MarmoRig.names[coat],doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.95}}]}
let size=0
function put(a,type,target,range){
  const k={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[type],b=Buffer.from(a.buffer,a.byteOffset,a.byteLength),pad=(4-b.length%4)%4
  g.bufferViews.push({buffer:0,byteOffset:size,byteLength:b.length,...(target?{target}:{})});chunks.push(b,Buffer.alloc(pad));size+=b.length+pad
  const o={bufferView:g.bufferViews.length-1,componentType:a instanceof Uint8Array?5121:a instanceof Uint32Array?5125:5126,count:a.length/k,type}
  if(range){o.min=Array(k).fill(Infinity);o.max=Array(k).fill(-Infinity);a.forEach((x,i)=>{o.min[i%k]=Math.min(o.min[i%k],x);o.max[i%k]=Math.max(o.max[i%k],x)})}
  return g.accessors.push(o)-1
}
const P=new Float32Array(n*3),M=new Float32Array(n*3),C=new Float32Array(n*3),J=new Uint8Array(n*4),W=new Float32Array(n*4)
for(let i=0;i<n;i++){
  const o=i*N,s=v[o+14];P.set(v.subarray(o,o+3),i*3);const l=Math.hypot(v[o+3],v[o+4],v[o+5])||1;for(let k=0;k<3;k++)M[i*3+k]=v[o+3+k]/l
  let sum=0;for(let k=0;k<4;k++)sum+=v[o+10+k];for(let k=0;k<4;k++){const w=v[o+10+k]/sum;W[i*4+k]=w;J[i*4+k]=w>0?v[o+6+k]:0}
  let c=pal[s];if(s===0)for(const [f,q,w] of [[16,2,.011],[17,3,.011],[15,1,.04],[18,4,.06]]){const e=Kit.ease((v[o+f]+w)/(2*w));c=c.map((x,k)=>Kit.mix(x,pal[q][k],e))}
  C.set(c,i*3)
}
const attributes={POSITION:put(P,'VEC3',34962,true),NORMAL:put(M,'VEC3',34962),COLOR_0:put(C,'VEC3',34962),JOINTS_0:put(J,'VEC4',34962),WEIGHTS_0:put(W,'VEC4',34962)}
g.meshes.push({name:'Marmo',primitives:[{attributes,indices:put(indices,'SCALAR',34963),material:0}]})
const pose=(k,f)=>{const c=Kit.clip(k,pet)[f];return Kit.solve(c.c,{...c,yaw:0}).local()},rest=pose('follow',0),bind=new Float32Array(list.length*16)
list.forEach((j,i)=>{g.nodes.push({name:j.name,translation:rest[i].p,rotation:rest[i].q.map(x=>Math.max(-1,Math.min(1,x))),scale:rest[i].s});if(j.parent>=0)(g.nodes[j.parent].children??=[]).push(i);bind.set([1,0,0,0,0,1,0,0,0,0,1,0,-j.bind[0],-j.bind[1],-j.bind[2],1],i*16)})
g.nodes.push({name:'Marmo mesh',mesh:0,skin:0});g.skins.push({skeleton:0,joints:list.map((_,i)=>i),inverseBindMatrices:put(bind,'MAT4')})
for(const kind of ['follow','waddle','dash',...Kit.actionsOf(coat)]){
  const len=Kit.clip(kind,pet).length,idx=[];for(let f=0;f<len;f+=2)idx.push(f)
  const frames=idx.map(f=>pose(kind,f)),input=put(new Float32Array(idx.map(f=>f/60)),'SCALAR',undefined,true),a={name:kind,channels:[],samplers:[]}
  list.forEach((j,i)=>{for(const [key,path,type] of [['p','translation','VEC3'],['q','rotation','VEC4'],['s','scale','VEC3']]){
    const t=frames.map(f=>[...f[i][key]]);if(key==='q')for(let k=1;k<t.length;k++)if(t[k].reduce((s,x,m)=>s+x*t[k-1][m],0)<0)t[k]=t[k].map(x=>-x)
    if(t.every(x=>x.every((y,m)=>Math.abs(y-rest[i][key][m])<1e-5)))continue
    a.channels.push({sampler:a.samplers.push({input,output:put(new Float32Array(t.flat()),type),interpolation:'LINEAR'})-1,target:{node:i,path}})
  }})
  g.animations.push(a)
}
g.buffers.push({byteLength:size})
let js=Buffer.from(JSON.stringify(g));js=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,32)])
const u=(...a)=>Buffer.from(new Uint32Array(a).buffer),file=process.argv[2]||'dist/Marmo.glb'
fs.writeFileSync(file,Buffer.concat([u(0x46546c67,2,28+js.length+size,js.length,0x4e4f534a),js,u(size,0x004e4942),...chunks]))
console.log(file,(fs.statSync(file).size/1e6).toFixed(1)+'MB',g.animations.length,'clips')
