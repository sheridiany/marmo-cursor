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
const b=a=>Buffer.from(a.buffer).toString('base64')
fs.writeFileSync(out,`(function(g){
g.MarmoRig=${JSON.stringify({names:character.names,palettes:character.palettes,bg:character.bg,body:character.body,binds:Joints.list.map(j=>j.bind)})}
if(!g.atob)return
const d=(s,T)=>new T(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer),w=d("${b(wide)}",Int16Array),s=d("${b(slim)}",Int8Array),n=${n},v=new Float32Array(n*19)
for(let i=0;i<n;i++){const o=i*19,slot=s[i*12+11];let sum=0;for(let k=0;k<4;k++)sum+=s[i*12+7+k]
  for(let k=0;k<3;k++){v[o+k]=w[i*7+k]/16000;v[o+3+k]=s[i*12+k]/127}
  for(let k=0;k<4;k++){v[o+6+k]=s[i*12+3+k];v[o+10+k]=s[i*12+7+k]/sum;v[o+15+k]=w[i*7+3+k]/(slot?1000:20000)}v[o+14]=slot}
g.MarmoMesh={vertices:v,indices:Uint32Array.from(d("${b(Uint16Array.from(m.indices))}",Uint16Array)),palettes:MarmoRig.palettes}
})(globalThis)\n`)
console.log('baked',n,'vertices',m.indices.length/3,'triangles',(fs.statSync(out).size/1e6).toFixed(1)+'MB')
