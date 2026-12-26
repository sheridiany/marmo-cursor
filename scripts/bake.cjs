// node scripts/bake.cjs [design/character.js] [web/mesh.js]
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..')
require('../web/joints.js')
const {sculptor}=require('./sculpt.js')
const file=path.resolve(process.argv[2]||path.join(root,'design/character.js')),out=path.resolve(process.argv[3]||path.join(root,'web/mesh.js'))
const S=sculptor(Joints),character=require(file)
character.build(S)
if(fs.existsSync(path.join(__dirname,'props.js')))require('./props.js')(S)
const m=S.done()
if(!character.palettes.every(p=>p.length===20&&p.every(c=>/^[0-9a-f]{6}$/i.test(c))))throw Error('Each palette needs 20 hex colours')
if(![...m.vertices].every(Number.isFinite))throw Error('Non-finite vertex')
// Packed for the web: 16 bit positions and fields, 8 bit normals and weights. Unpacked to 19 floats per vertex.
const N=m.stride,n=m.vertices.length/N,v=m.vertices,q=(x,k,m)=>Math.max(-m,Math.min(m,Math.round(x*k)))
if(n>65535)throw Error('Too many vertices for 16 bit indices: '+n)
const wide=new Int16Array(n*7),slim=new Int8Array(n*12)
for(let i=0;i<n;i++){const o=i*N;for(let k=0;k<3;k++){wide[i*7+k]=q(v[o+k],16000,32767);slim[i*12+k]=q(v[o+3+k],127,127)}
  for(let k=0;k<4;k++){wide[i*7+3+k]=q(v[o+15+k],v[o+14]?1000:20000,32767);slim[i*12+3+k]=v[o+6+k];slim[i*12+7+k]=q(v[o+10+k],127,127)}slim[i*12+11]=v[o+14]}
// Vertices in the order the triangles use them, each number stored as the change from the one before, one printable
// character per small byte: gzip then leaves a third of what base64 did.
const at=new Int32Array(n).fill(-1),order=[];for(const i of m.indices)if(at[i]<0){at[i]=order.length;order.push(i)}
const A=Array.from({length:92},(_,i)=>String.fromCharCode(35+i)).filter(c=>c!=='\\'),pack=a=>a.map(x=>x<89?A[x]:x<180?A[89]+A[x-89]:A[90]+A[x-180]).join('')
const change=(get,bits)=>{const lo=[],hi=[];let last=0;for(const i of order){const x=get(i),d=(x-last)<<32-bits>>32-bits,z=d<<1^d>>31;last=x;lo.push(z&255);hi.push(z>>8&255)}return pack(lo)+(bits>8?pack(hi):'')}
let text='',top=0;for(let k=0;k<7;k++)text+=change(i=>wide[i*7+k],16);for(let k=0;k<12;k++)text+=change(i=>slim[i*12+k],8)
const back=[];for(const i of m.indices){back.push(top-at[i]);if(at[i]===top)top++}text+=pack(back.map(x=>x&255))+pack(back.map(x=>x>>8))
fs.writeFileSync(out,`(function(g){
g.MarmoRig=${JSON.stringify({names:character.names,palettes:character.palettes,bg:character.bg,body:character.body,binds:Joints.list.map(j=>j.bind)})}
if(!g.atob)return // the Mac app reads its own copy
const t="${text}",n=${order.length},m=${m.indices.length};let p=0
const one=()=>{const x=t.charCodeAt(p++)-35;return x>57?x-1:x},byte=()=>{const x=one();return x<89?x:(x-89?180:89)+one()},bytes=n=>Uint8Array.from({length:n},byte)
const read=(T,bits)=>{const a=new T(n),lo=bytes(n),hi=bits>8?bytes(n):0;let last=0;for(let i=0;i<n;i++){const z=lo[i]|(hi?hi[i]<<8:0);a[i]=last+=z>>1^-(z&1)}return a}
const w=Array.from({length:7},()=>read(Int16Array,16)),s=Array.from({length:12},()=>read(Int8Array,8)),lo=bytes(m),hi=bytes(m),v=new Float32Array(n*19),indices=new Uint32Array(m)
for(let i=0,top=0;i<m;i++){indices[i]=top-(lo[i]|hi[i]<<8);if(indices[i]===top)top++}
for(let i=0;i<n;i++){const o=i*19,slot=s[11][i];let sum=0;for(let k=0;k<4;k++)sum+=s[7+k][i]
  for(let k=0;k<3;k++){v[o+k]=w[k][i]/16000;v[o+3+k]=s[k][i]/127}
  for(let k=0;k<4;k++){v[o+6+k]=s[3+k][i];v[o+10+k]=s[7+k][i]/sum;v[o+15+k]=w[3+k][i]/(slot?1000:20000)}v[o+14]=slot}
g.MarmoMesh={vertices:v,indices,palettes:MarmoRig.palettes}
})(globalThis)\n`)
console.log('baked',n,'vertices',m.indices.length/3,'triangles',(fs.statSync(out).size/1e6).toFixed(1)+'MB')
