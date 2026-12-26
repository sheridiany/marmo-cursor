// Project the actual skinned paw vertices with the same tilt and floor as Metal/WebGL.
const assert=require('node:assert/strict')
for(const file of ['joints','mesh','penguin','corgi','marmot','rig'])require('../web/'+file+'.js')
const {id,matrices:m}=Kit,meshes=marmoArrived(),sin=Math.sin(.29),cos=Math.cos(.29)
const paws=meshes.map(({vertices:v})=>[-1,1].map(side=>{
  const indices=[]
  for(let i=0;i<v.length;i+=19)if(v[i+6]===id['Hand'+side]&&v[i+10]>=.5)indices.push(i)
  assert.ok(indices.length>100)
  return indices
}))
function distance(s){
  const [tx,tz]=Kit.toes(s),v=meshes[s.pet].vertices
  let min=Infinity
  for(const i of paws[s.pet][s.hand>0?1:0]){
    let x=0,y=0,z=0
    for(let j=0;j<4;j++){
      const k=v[i+6+j]*16,w=v[i+10+j]
      if(!w)continue
      const at=a=>w*(v[i]*m[k+a]+v[i+1]*m[k+a+4]+v[i+2]*m[k+a+8]+m[k+a+12])
      x+=at(0);y+=at(1);z+=at(2)
    }
    if(y>=-.035)min=Math.min(min,Math.hypot(x-tx,(z-tz)*sin-y*cos)*92/2.1)
  }
  return min
}
function step(s,hz=60){Kit.advance(s,1/hz,92);Kit.draw(s);assert.ok(m.every(Number.isFinite))}
let worst=0,checks=0
for(const coat of MarmoRig.keys.keys())for(const h of [-1,1])for(const top of [0,.42,2]){
  const s=Kit.create(0,0,coat);s.glued=true
  Kit.edge(s,top,h)
  for(let i=0;i<30;i++)step(s)
  Kit.down(s,0,h)
  for(let i=0;i<78;i++){
    if(i>=16)Kit.aim(s,Math.sin(i)*82,0)
    step(s)
    if(i<8)continue
    assert.equal(s.kind,'tap')
    assert.ok(Kit.marker(s)<.1)
    const d=distance(s)
    worst=Math.max(worst,d);checks++
    assert.ok(d<1.25,JSON.stringify({coat,h,top,i,d}))
  }
  assert.equal(s.x,s.tx)
  assert.equal(s.held,true)
  Kit.up(s)
  for(let i=0;i<30;i++)step(s)
  assert.ok(s.contact===0&&!s.held&&s.kind===''&&Kit.marker(s)===1)
}
console.log('PASS',checks,'projected paw samples, worst distance at 92px:',worst.toFixed(3),'px')
for(const coat of [8,0,4]){
  for(const hz of [30,60,120]){
    const s=Kit.create(0,0,coat)
    s.glued=true
    Kit.down(s);Kit.up(s)
    let touch=false
    for(let i=0;i<hz;i++){step(s,hz);if(s.contact>.97){assert.ok(distance(s)<1.25);touch=true}}
    assert.ok(touch&&!s.held&&!s.kind)
  }
  const s=Kit.create(0,0,coat)
  Kit.down(s);Kit.dress(s,coat===0?4:0)
  assert.ok(!s.held&&!s.contact)
  const heights=[8,140].map(d=>{
    const a=Kit.create(0,0,coat);Kit.wheel(a,d)
    let peak=0
    for(let i=0;i<50;i++){step(a);peak=Math.max(peak,a.c.y)}
    return peak
  })
  assert.ok(heights[1]>1.5*heights[0])
  const a=Kit.create(0,0,coat);Kit.play(a,'type')
  const presses=new Set()
  for(let i=0;i<130;i++){
    step(a)
    if(i<18)continue
    for(const side of [-1,1]){
      if(a.c[side<0?'keyL':'keyR']<.92)continue
      const hand=Kit.jointPoint('Hand'+side)
      const key=Kit.jointPoint('Key'+side),board=Kit.jointPoint('Keyboard')
      const x=hand[0]-key[0],z=hand[2]-key[2]
      assert.ok(board[1]-key[1]>.033)
      assert.ok(Math.abs(Math.cos(a.yaw)*x-Math.sin(a.yaw)*z-side*.26)<.035)
      assert.ok(Math.abs(Math.sin(a.yaw)*x+Math.cos(a.yaw)*z-.083)<.04)
      assert.ok(Math.abs(hand[1]-key[1]-.17)<.04)
      presses.add(side)
    }
  }
  assert.equal(presses.size,2)
  const hit=Kit.desktop(0,0,1/60,84,'tap',true,false,false,false,coat,true)
  let held
  for(let i=0;i<80;i++)held=Kit.desktop(i,0,1/60,84,'',false,false,false,false,coat,true)
  assert.ok(hit[0]==='tap'&&held[0]==='tap'&&held[5]>.99)
  for(let i=0;i<40;i++)held=Kit.desktop(79,0,1/60,84,'',false,false,false,false,coat,false)
  assert.ok(held[0]==='follow'&&held[5]===0)
}
console.log('PASS quick taps at 30/60/120 Hz, release, drag, coat switch, proportional hops, both moving keys, desktop bridge')
// A focused button blurs after pointerdown. Its blur and descendant leave
// events must not look like leaving the window with the primary button held.
{
  const listeners=[]
  const target=name=>({addEventListener:(type,fn,{capture})=>listeners.push({name,type,fn,capture})})
  global.window=target('window')
  global.document={...target('document'),documentElement:target('html')}
  const s=Kit.create()
  Kit.releases(s)
  function fire(type,name,child=false){
    const l=listeners.find(l=>l.type===type&&l.name===name)
    assert.ok(l)
    if(!child||l.capture)l.fn({button:0,isPrimary:true})
  }
  for(const [type,name] of [['blur','window'],['pointerleave','html'],['pointerup','window'],['pointercancel','window'],['visibilitychange','document']]){
    Kit.down(s)
    fire('blur','window',true);fire('pointerleave','html',true)
    assert.ok(s.held)
    fire(type,name)
    assert.ok(!s.held)
  }
  delete global.window;delete global.document
  console.log('PASS child focus and element crossing preserve drag, 5 real exit paths release')
}
