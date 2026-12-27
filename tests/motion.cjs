// Model and motion invariants: node tests/motion.cjs
const A=require('node:assert/strict');require('../web/joints.js');require('../web/mesh.js');require('../web/penguin.js');require('../web/rig.js')
const {list,id}=Kit,{vertices:v,indices}=marmoArrived()[0],ok=s=>console.log('PASS',s)
A.ok(list.length<=60);list.forEach((j,i)=>A.ok(j.parent<i))
for(let i=0;i<v.length;i+=19){for(let k=0;k<19;k++)A.ok(Number.isFinite(v[i+k]));A.ok(Math.abs(v[i+10]+v[i+11]+v[i+12]+v[i+13]-1)<1e-4)}
A.ok(indices.every(i=>i<v.length/19));ok('mesh finite, weights sum to 1')
const at=n=>{const m=Kit.matrices,b=list[id[n]].bind,o=id[n]*16;return [0,1,2].map(k=>m[o+k]*b[0]+m[o+4+k]*b[1]+m[o+8+k]*b[2]+m[o+12+k])}
const track=['Head','Hand-1','Hand1','Foot-1','Foot1','Tail3','Hips']
for(const k of ['follow','waddle','dash',...Kit.actions]){
  let prev=null,peak=0;const f=Kit.clip(k)
  for(let i=0;i<f.length;i++){Kit.solve(f[i].c,{...f[i],yaw:0});A.ok(Kit.matrices.every(Number.isFinite),k);const now=track.map(at);if(prev)now.forEach((p,j)=>peak=Math.max(peak,Math.hypot(...p.map((x,q)=>x-prev[j][q]))));prev=now}
  A.ok(peak<.55,`${k} jumps ${peak.toFixed(2)} in one frame`);console.log('     ',k.padEnd(9),'largest step per frame',peak.toFixed(3))
}
ok('all clips finite, no snapping')
// Interrupt every action with every other one at an awkward moment.
let worst=0;for(const a of Kit.actions)for(const b of Kit.actions){
  const s=Kit.create();s.glued=true;const step=()=>{Kit.advance(s,1/60,100);Kit.draw(s);return track.map(at)}
  for(let i=0;i<10;i++)step();Kit.play(s,a);let p;for(let i=0;i<23;i++)p=step();Kit.play(s,b);for(let i=0;i<12;i++){const n=step();n.forEach((x,j)=>worst=Math.max(worst,Math.hypot(...x.map((y,q)=>y-p[j][q]))));p=n}}
A.ok(worst<.6,'interrupt jump '+worst);ok(`${Kit.actions.length**2} interruptions stay continuous, worst ${worst.toFixed(3)}`)
{const s=Kit.create();s.glued=true;const run=(n,vx)=>{for(let i=0;i<n;i++){if(vx)Kit.aim(s,s.tx+vx*100/60,0);Kit.advance(s,1/60,100)}}
 run(30,1);A.ok(s.go>.8&&s.run<.1);run(30,7);A.ok(s.run>.8);run(90,0);A.ok(s.run<.05&&s.go<.05);ok('walks when slow, gallops when fast, settles')
 s.idle=30;run(60*8,0);A.equal(s.kind,'sleep');Kit.aim(s,s.tx+5,0);A.equal(s.kind,'stir');run(120,0);A.equal(s.kind,'')
 Kit.play(s,'sleep');run(120,0);run(6,9);A.equal(s.kind,'startle');ok('falls asleep, a nudge wakes him slowly, a sudden move with a start')}
{const s=Kit.create();s.glued=true;Kit.advance(s,1/60,100);for(let i=0;i<7;i++){Kit.play(s,'tap');for(let j=0;j<9;j++)Kit.advance(s,1/60,100)};A.equal(s.kind,'trick');ok('seven quick clicks trigger a trick')}
{const s=Kit.create();s.glued=true;for(let i=0;i<90&&s.kind!=='dizzy';i++){Kit.aim(s,s.tx+(Math.floor(i/5)%2?45:-45),0);Kit.advance(s,1/60,100)}A.equal(s.kind,'dizzy');ok('shaking makes him dizzy')}
{const s=Kit.create();s.glued=true;for(const n of [0,.1,.1,.001,.1])Kit.advance(s,n,100);Kit.draw(s);A.ok(Kit.matrices.every(Number.isFinite));ok('stable at uneven frame times')}
// A planted foot slides back under the body, a lifted one swings forward. Otherwise he moonwalks.
for(const species of [0,1,2])for(const [k,feet] of [['waddle',['Foot-1','Foot1']],['dash',['Foot-1','Foot1','Hand-1','Hand1']]])for(const n of feet){
  if(!species&&k==="dash")continue // belly glide
  const p=Kit.clip(k,species).map(f=>{const r=Kit.solve(f.c,{...f,yaw:0}).P[id[n]];return [r[1],r[2]]}),low=Math.min(...p.map(q=>q[0])),top=Math.max(...p.map(q=>q[0]));let down=0,up=0
  for(let i=1;i<p.length;i++){const h=((p[i][0]+p[i-1][0])/2-low)/(top-low),d=p[i][1]-p[i-1][1];if(h<.05)down+=d;else if(h>.5)up+=d}
  A.ok(down<0&&up>0,`${k} ${n} moonwalks: planted ${down.toFixed(2)}, lifted ${up.toFixed(2)}`)
}
ok('planted feet push back, lifted feet swing forward')
{
 const s=Kit.create(),run=n=>{for(let i=0;i<n;i++){Kit.advance(s,1/60,96);Kit.draw(s);A.ok(Kit.matrices.every(Number.isFinite))}}
 s.auto=true;Kit.play(s,'sleep');run(60)
 s.talking=true;s.typing=true;run(60)
 A.equal(s.kind,'');A.ok(s.c.keys>.99 && s.c.talk>.99)
 let lo=2,hi=0,up=false,down=false
 for(let i=0;i<360;i++){
   run(1);lo=Math.min(lo,s.c.mouth);hi=Math.max(hi,s.c.mouth)
   const d=at('Hand1')[1]-at('Hand-1')[1];if(d>.1)up=true;if(d<-.1)down=true
 }
 A.ok(up&&down&&lo<.1&&hi>.9);A.equal(s.sounds.length,0)
 s.glued=true;for(let i=0;i<40;i++){Kit.aim(s,s.x+10,0);run(1)}
 A.ok(s.c.keys<.01);run(90);A.ok(s.c.keys>.99)
 s.typing=false;s.talking=false;run(60);A.ok(s.c.keys<.01&&s.c.talk<.01)
 ok('work: wake, alternating paws, silent speech, run, resume, stop')
}
for(const [k,p] of MarmoRig.pets.entries()){
  if(k)require('../web/'+p.key+'.js')
  const coat=MarmoRig.pet.indexOf(k),mesh=marmoArrived()[k],s=Kit.create(0,0,coat)
  A.ok(mesh.vertices.every(Number.isFinite)&&mesh.indices.every(i=>i<mesh.vertices.length/19))
  for(const kind of ['follow','waddle','dash',...Kit.actionsOf(coat)]){
    for(const frame of Kit.clip(kind,k)){
      Kit.solve(frame.c,{...frame,yaw:0})
      A.ok(Kit.matrices.every(Number.isFinite),p.key+' '+kind)
    }
  }
  for(let i=0;i<7;i++){Kit.play(s,'tap');Kit.advance(s,.08,92)}
  A.equal(s.kind,coat>=8?'scream':'trick')
  if(k===2){ok('marmot mesh, poses and seven-click scream');continue}
  const trick=Kit.clip('trick',k)
  A.ok(trick.some(({c})=>k===0?c.slide>.9&&c.spin>6:c.spin>2.6))
  ok(p.key+' mesh, poses, seven taps and signature motion')
}
for(const coat of MarmoRig.keys.keys()){
  const s=Kit.create(0,0,coat)
  for(let i=0;i<7;i++){
    Kit.play(s,i===1?'double':'tap');Kit.advance(s,.09,92)
    if(i===1)A.equal(s.kind,'cute')
  }
  A.equal(s.kind,coat>=8?'scream':'trick')
}
ok('a Mac double click counts towards seven clicks')
// Once both spins are over the penguin must not rewind as trick releases.
{
  const s=Kit.create(0,0,0)
  Kit.play(s,'trick')
  let peak=0
  for(let i=0;i<205;i++){
    Kit.advance(s,1/60,92)
    if(i>=169)peak=Math.max(peak,Math.abs(Math.atan2(Math.sin(s.c.spin),Math.cos(s.c.spin))))
  }
  A.ok(peak<.02,'penguin rewinds '+(peak*180/Math.PI).toFixed(1)+' degrees')
  ok('penguin settles after two spins')
}
{
  const s=Kit.create(23,37,0)
  Kit.play(s,'trick')
  for(let i=0;i<70;i++)Kit.advance(s,1/60,92)
  Kit.dress(s,4)
  A.deepEqual([s.x,s.y,s.c.spin,s.c.slide,s.c.quad,s.pet],[23,37,0,0,1,1])
  Kit.play(s,'sleep')
  for(let i=0;i<90;i++){Kit.advance(s,1/60,92);A.ok(s.c.quad>.98)}
  ok('changing from spinning penguin to corgi clears spin, sleeping corgi stays on four legs')
}
// Replay the same pointer path at different rendering rates, scales and amounts of lag.
for(const coat of [0,4,8])for(const glued of [false,true])for(const hz of [30,60,120])for(const h of [92,257.73]){
  const shakes=(amplitude,frequency)=>{
    const s=Kit.create(609,410,coat);s.glued=glued
    for(let i=0;i<2*hz;i++){
      Kit.aim(s,609+amplitude*Math.sin(2*Math.PI*frequency*i/hz),410)
      Kit.advance(s,1/hz,h)
      if(s.kind==='dizzy')return true
    }
    return false
  }
  A.ok(shakes(180,4),'missed rapid shake')
  A.ok(!shakes(16,5),'small jitter triggered dizziness')
  A.ok(!shakes(180,2),'slow movement triggered dizziness')
}
ok('pointer shaking agrees across playground and desktop, ignores jitter and slow swings')
for(const coat of MarmoRig.keys.keys()){
  const s=Kit.create(0,0,coat)
  for(let n=1;n<=7;n++){
    Kit.play(s,'tap')
    if(n===2){Kit.doubleClick(s);A.equal(s.kind,'cute');A.equal(s.clicks.length,2)}
    if(n===6)A.equal(s.kind,'tap')
    Kit.advance(s,.08,92)
  }
  Kit.doubleClick(s)
  A.equal(s.kind,coat>=8?'scream':'trick')
}
ok('browser double click plays cute once and does not steal or add taps')
A.equal(MarmoRig.keys[Kit.preference({coat:-1})],'lemon')
A.equal(MarmoRig.keys[Kit.preference({})],'lemon')
A.equal(MarmoRig.keys[Kit.styleOrder[0]],'lemon')
A.deepEqual([...Kit.styleOrder].sort((a,b)=>a-b),[...MarmoRig.keys.keys()])
for(const [i,style] of MarmoRig.keys.entries())A.equal(Kit.preference({style,coat:i}),i)
for(let coat=0;coat<8;coat++)A.equal(Kit.preference({coat}),8+coat)
A.equal(Kit.preference({coat:9}),4)
ok('website defaults to lemon and preserves saved styles and legacy coat IDs')
// Continuity that a still picture cannot show.
const scale=n=>{const m=Kit.matrices,o=id[n]*16;return Math.max(Math.hypot(m[o],m[o+1],m[o+2]),Math.hypot(m[o+4],m[o+5],m[o+6]))}
{ // a prop whose action is cut short may not blink out
  const props=list.slice(id.Snack).map(j=>j.name).filter(n=>!/Tick|Dirt/.test(n));let worst=0,cuts=0
  for(const coat of [8,0,4])for(const kind of Kit.actionsOf(coat))for(const at of [20,45,70]){
    const s=Kit.create(0,0,coat);s.glued=true;const step=()=>{Kit.advance(s,1/60,96);Kit.draw(s,false)}
    for(let i=0;i<20;i++)step();Kit.play(s,kind);for(let i=0;i<at;i++)step();if(s.kind!==kind)continue
    cuts++;let was=props.map(scale);Kit.play(s,kind==='sniff'?'look':'sniff') // a click may not cut a scream or a dive
    for(let i=0;i<20;i++){step();const now=props.map(scale);now.forEach((v,k)=>worst=Math.max(worst,was[k]-v));was=now}
    A.ok(props.every(n=>!scale(n)),kind+' leaves a prop behind')
  }
  A.ok(worst<.45,'prop vanishes by '+worst);ok(`${cuts} cut-off actions put their props away, largest step ${worst.toFixed(2)}`)
}
{ // planted feet stay put while the body passes over them
  const out=[]
  for(const coat of [8,0,4])for(const [v,limit] of [[.5,.15],[.8,.15],[1.2,.32]]){
    const s=Kit.create(0,0,coat);s.glued=true;let slip=0,far=0,prev
    for(let i=0;i<360;i++){
      Kit.aim(s,s.tx+v*96/60,0);Kit.advance(s,1/60,96);Kit.draw(s,false)
      const f=['Foot-1','Foot1'].map(at),k=f[0][1]<f[1][1]?0:1
      if(i>120){far+=v*2.1/60;slip+=Math.abs(f[k][0]-prev[k][0]+v*2.1/60)}
      prev=f
    }
    A.ok(slip/far<limit,`coat ${coat} skates ${(slip/far*100).toFixed(0)}% at ${v}`);out.push((slip/far*100).toFixed(0)+'%')
  }
  ok('planted feet hold the ground, slip '+out.join(' '))
}
for(const coat of [8,0,4]){ // turning right round shows the face
  const s=Kit.create(0,0,coat);s.glued=true;const go=(n,v)=>{let back=0;for(let i=0;i<n;i++){Kit.aim(s,s.tx+v*96/60,0);Kit.advance(s,1/60,96);back=Math.max(back,-Math.cos(s.yaw))}return back}
  go(60,2);A.ok(go(60,-2)<.35);A.ok(go(60,2)<.35)
}
ok('a U-turn passes the front')
{ // each animal sleeps in its own way, quietly in between
  const eyes=s=>['Eye-1','Eye1'].map(scale),seen={}
  for(const coat of [8,0,4]){
    const s=Kit.create(0,0,coat);s.glued=true;Kit.play(s,'sleep');let one=0,both=0,dream=0,quiet=0
    for(let i=0;i<60*11;i++){s.idle=30;Kit.advance(s,1/60,96);Kit.draw(s,false);const [a,b]=eyes(s).map(v=>v>.5);if(i>120){if(a!==b)one++;if(a&&b)both++;dream=Math.max(dream,s.c.dream);if(Kit.interval(s)===62)quiet++}}
    A.equal(s.kind,'sleep');A.ok(quiet>300);seen[coat]=[one>40,both>15,dream>.8]
  }
  A.deepEqual(seen,{8:[true,false,false],0:[false,true,false],4:[false,false,true]})
  ok('marmot peeks with one eye, penguin nods off and jerks awake, corgi dreams')
}
