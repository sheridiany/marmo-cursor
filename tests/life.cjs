// Run with node tests/life.cjs. Real pointer, input, sleep and native bridge paths.
const assert=require('node:assert/strict')
for(const f of ['joints','mesh','penguin','corgi','marmot','rig'])require('../web/'+f+'.js')
assert.equal(MarmoMeshes.length,0)
const models=marmoArrived(2)
assert.deepEqual(Object.keys(models),['2'])
assert.equal(models[2].indices.length/3,96408)
assert.equal(marmoArrived(2)[2],models[2])
for(const k of [0,1])assert.ok(marmoArrived(k)[k].vertices.length)
console.log('PASS only the requested species is decoded, then reused')
for(const coat of [8,0,4]){
  const make=()=>{
    const s=Kit.create(0,0,coat);s.glued=true;s.gaze=s.next=s.blinkAt=1e6
    Kit.edge(s,2,1);return s
  }
  function tick(s,n=1,hz=60){
    for(let j=0;j<n;j++){Kit.advance(s,1/hz,84);Kit.draw(s,false);assert.ok(Kit.matrices.every(Number.isFinite))}
  }
  const s=make()
  tick(s,80)
  assert.ok(Kit.interval(s)>0)
  Kit.aim(s,.9,-.5);tick(s)
  assert.ok(s.c.gx>0&&s.c.gy>0&&s.go<.01);assert.equal(Kit.interval(s),0)
  Kit.edge(s,2,Kit.facing(s,-.001))
  for(let f=0;f<100;f++){Kit.edge(s,2,Kit.facing(s,f%2?.01:-.01));tick(s);assert.equal(s.side,-1)}
  assert.equal(Kit.facing(s,.18),1)
  Kit.down(s,0,-1)
  tick(s,20)
  let lo=10,hi=-10
  for(let i=0;i<72;i++){
    Kit.aim(s,s.tx-5,0);tick(s)
    assert.ok(s.contact>.97)
    const y=Kit.jointPoint('Foot1')[1]
    lo=Math.min(lo,y);hi=Math.max(hi,y)
  }
  assert.ok(hi-lo>.06)
  Kit.up(s);tick(s,40)
  assert.ok(!s.contact&&s.c.drag<.01)
  Kit.play(s,'sleep');tick(s,40,15)
  assert.ok(Kit.interval(s)>50)
  Kit.down(s);assert.equal(Kit.interval(s),0);assert.ok(Kit.frameTime(s,66)<.02)
  assert.equal(Kit.frameTime(s,1000/30),1/30)
  console.log('PASS',coat,'glance, edge, moving hind feet, release, nap and immediate wake')
  const work=make()
  Kit.press(work);tick(work,5);assert.ok(work.c.keyL>.8)
  tick(work,16);assert.ok(work.c.keyL<.01&&work.c.keyR<.01)
  Kit.press(work);tick(work,5);assert.ok(work.c.keyR>.8)
  tick(work,70);assert.ok(work.c.keys<.01)
  work.talking=true;tick(work,80);assert.ok(work.c.talk>.98)
  tick(work,140);assert.ok(work.c.mouth<.01&&work.c.talk<.01)
  tick(work,126);assert.ok(work.c.talk>.98);assert.equal(work.sounds.length,0)
  console.log('PASS',coat,'isolated key pulses, alternating paws, speaking, listening and resuming')
  const args=[100,200,1/60,84,'',true,true,false,false,coat,false,1,100,2]
  const outcome=Kit.desktop(...args),shadow=Kit.shadow()
  Kit.input.set([100,200,1/60,84,0,1,1,0,0,coat,0,1,100,2,0]);Kit.nativeStep()
  assert.deepEqual(Array.from(Kit.stats),[outcome[1],outcome[2],outcome[4],outcome[5],1/60,...shadow,0,-1,0])
  Kit.input[5]=0;Kit.input[4]=Kit.orders.indexOf('wave');Kit.nativeStep();assert.equal(Kit.kinds[Kit.stats[10]],'wave')
  Kit.input[4]=0;let cue=-1;for(let i=0;i<30&&cue<0;i++){Kit.nativeStep();cue=Kit.stats[11]}
  assert.equal(Kit.cues[cue],MarmoRig.pets[MarmoRig.pet[coat]].key+'-wave')
}
console.log('PASS typed native packet matches toes, contact, shadow and clocks')
