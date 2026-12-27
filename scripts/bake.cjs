// node scripts/bake.cjs -> web/mesh.js (rig metadata and decoder) plus one file per animal
const fs=require('fs'),path=require('path'),web=path.join(__dirname,'../web/')
require('../web/joints.js')
const {sculptor}=require('./sculpt.js'),props=require('./props.js'),pets=require('../design/pets.js'),rest=Joints.list.map(j=>j.bind)
// Packed for the web: 16 bit positions and fields, 8 bit normals and weights. Unpacked to 19 floats per vertex.
function squeeze(m){
  const N=m.stride,n=m.vertices.length/N,v=m.vertices,q=(x,k,m)=>Math.max(-m,Math.min(m,Math.round(x*k))),far=v.reduce((a,x,i)=>i%N<3?Math.max(a,Math.abs(x)):a,0),scale=far>2.04?12000:16000
  if(!v.every(Number.isFinite))throw Error('Non-finite vertex')
  if(n>65535)throw Error('Too many vertices for 16 bit indices: '+n)
  const wide=new Int16Array(n*7),slim=new Int8Array(n*12)
  for(let i=0;i<n;i++){const o=i*N;for(let k=0;k<3;k++){wide[i*7+k]=q(v[o+k],scale,32767);slim[i*12+k]=q(v[o+3+k],127,127)}
    for(let k=0;k<4;k++){wide[i*7+3+k]=q(v[o+15+k],v[o+14]?1000:20000,32767);slim[i*12+3+k]=v[o+6+k];slim[i*12+7+k]=q(v[o+10+k],127,127)}slim[i*12+11]=v[o+14]}
  // Vertices in the order the triangles use them, each number stored as the change from the one before, one printable
  // character per small byte: gzip then leaves a third of what base64 did.
  const at=new Int32Array(n).fill(-1),order=[];for(const i of m.indices)if(at[i]<0){at[i]=order.length;order.push(i)}
  const A=Array.from({length:92},(_,i)=>String.fromCharCode(35+i)).filter(c=>c!=='\\'),pack=a=>a.map(x=>x<89?A[x]:x<180?A[89]+A[x-89]:A[90]+A[x-180]).join('')
  const change=(get,bits)=>{const lo=[],hi=[];let last=0;for(const i of order){const x=get(i),d=(x-last)<<32-bits>>32-bits,z=d<<1^d>>31;last=x;lo.push(z&255);hi.push(z>>8&255)}return pack(lo)+(bits>8?pack(hi):'')}
  let text='',top=0;for(let k=0;k<7;k++)text+=change(i=>wide[i*7+k],16);for(let k=0;k<12;k++)text+=change(i=>slim[i*12+k],8)
  const back=[];for(const i of m.indices){back.push(top-at[i]);if(at[i]===top)top++}text+=pack(back.map(x=>x&255))+pack(back.map(x=>x>>8))
  return [text,order.length,m.indices.length,scale]
}
const rig={keys:[],names:[],palettes:[],bg:[],pet:[],pets:[]},packed=pets.map((c,k)=>{
  Joints.list.forEach((j,i)=>j.bind=rest[i].slice())
  const S=sculptor(Joints);c.build(S);S.mark(0);props(S,c.snack)
  c.names.forEach((name,i)=>{const p=c.palettes[i];if(p.length!==20||!p.every(x=>/^[0-9a-f]{6}$/i.test(x)))throw Error(name+' needs 20 hex colours')
    rig.keys.push(c.keys[i]);rig.names.push(name);rig.palettes.push(p);rig.bg.push(c.bg[i]);rig.pet.push(k)})
  rig.pets.push({key:c.key,label:c.label,body:c.body,words:c.words,binds:Joints.list.map(j=>j.bind)})
  const mesh=S.done(),offset=rig.keys.length-c.names.length
  // Accessory identifiers start at one within each animal.
  for(let i=0;i<mesh.vertices.length;i+=mesh.stride)if(mesh.vertices[i+14]&&mesh.vertices[i+15])mesh.vertices[i+15]+=offset
  const s=squeeze(mesh);console.log('baked',c.key,s[1],'vertices',s[2]/3,'triangles',(s[0].length/1e6).toFixed(1)+'MB');return s
})
fs.writeFileSync(web+'mesh.js',`(function(g){
g.MarmoRig=${JSON.stringify(rig)}
if(!g.atob)return // the Mac app reads its own copy
const unpack=(k,t,n,m,scale)=>{let p=0
const one=()=>{const x=t.charCodeAt(p++)-35;return x>57?x-1:x},byte=()=>{const x=one();return x<89?x:(x-89?180:89)+one()},bytes=n=>{const b=new Uint8Array(n);for(let i=0;i<n;i++)b[i]=byte();return b}
const read=(T,bits)=>{const a=new T(n),lo=bytes(n),hi=bits>8?bytes(n):0;let last=0;for(let i=0;i<n;i++){const z=lo[i]|(hi?hi[i]<<8:0);a[i]=last+=z>>1^-(z&1)}return a}
const w=Array.from({length:7},()=>read(Int16Array,16)),s=Array.from({length:12},()=>read(Int8Array,8)),lo=bytes(m),hi=bytes(m),v=new Float32Array(n*19),indices=new Uint32Array(m)
for(let i=0,top=0;i<m;i++){indices[i]=top-(lo[i]|hi[i]<<8);if(indices[i]===top)top++}
for(let i=0;i<n;i++){const o=i*19,slot=s[11][i];let sum=0;for(let k=0;k<4;k++)sum+=s[7+k][i]
  for(let k=0;k<3;k++){v[o+k]=w[k][i]/scale;v[o+3+k]=s[k][i]/127}
  for(let k=0;k<4;k++){v[o+6+k]=s[3+k][i];v[o+10+k]=s[7+k][i]/sum;v[o+15+k]=w[3+k][i]/(slot?1000:20000)}v[o+14]=slot}
return {vertices:v,indices,parts:parts(v,indices),reach:reach(v,k)}}
// Group triangles that show and hide together: one coat's accessory, or one rigid joint that collapses to nothing.
// Renderers then skip whole ranges instead of pushing hidden vertices through the GPU every frame.
const parts=(v,indices)=>{const groups=new Map(),out=[];let at=0
  for(let i=0;i<indices.length;i+=3){const tri=indices.subarray(i,i+3),o=tri[0]*19,joint=v[o+6]
    const coat=v[o+14]>.5&&v[o+15]>.5?Math.round(v[o+15]):0,rigid=tri.every(j=>v[j*19+10]===1&&v[j*19+6]===joint)?joint:-1,key=coat*100+rigid+1
    if(!groups.has(key))groups.set(key,{coat,joint:rigid,list:[]});groups.get(key).list.push(...tri)}
  for(const [,p] of [...groups].sort((a,b)=>a[0]-b[0])){indices.set(p.list,at);out.push([at,p.list.length,p.coat,p.joint]);at+=p.list.length}
  return out}
// How far each joint's vertices reach from it. A posed vertex blends points inside these spheres, so together they bound the picture.
const reach=(v,k)=>{const b=g.MarmoRig.pets[k].binds,r=new Float32Array(60)
  for(let o=0;o<v.length;o+=19)for(let j=0;j<4;j++)if(v[o+10+j]){const i=v[o+6+j];r[i]=Math.max(r[i],Math.hypot(v[o]-b[i][0],v[o+1]-b[i][1],v[o+2]-b[i][2]))}
  return r}
g.MarmoMeshes=[]
// A standalone embed has all three payloads. Only unpack the requested mesh.
g.marmoArrived=k=>{
  for(const a of g.MarmoPets||[])if((k===undefined||a[0]===k)&&!g.MarmoMeshes[a[0]])g.MarmoMeshes[a[0]]=unpack(...a)
  return g.MarmoMeshes
}
})(globalThis)\n`)
pets.forEach((c,k)=>{fs.writeFileSync(web+c.key+'.js',`(globalThis.MarmoPets=globalThis.MarmoPets||[]).push([${k},"${packed[k][0]}",${packed[k].slice(1)}])\n`)})
