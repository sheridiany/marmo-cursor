'use strict'
const $=s=>document.getElementById(s),{clamp,labels}=Kit,room=$('room'),stage=$('stage'),orbit=$('orbit').getContext('2d')
const draw=marmotRenderer(),onStage=marmotRenderer(stage),pet=Kit.create(),SPAN=4,CENTER=1.33,TILT=.29
const dock=['tap','trick','dig','hop','munch','type','talk','cute','dance','wave','look','sleep'],all=['follow','waddle','dash',...Kit.actions]
const still={trick:.37,follow:.2,waddle:.12,dash:.2,tap:.20,scream:.42,dig:.44,hop:.3,munch:.28,cute:.42,type:.5,talk:.3,dance:.42,wave:.45,look:.24,scratch:.4,sniff:.5,yawn:.4,sleep:.6,dizzy:.45,startle:.25}
let conf={coat:-1,sound:false};try{Object.assign(conf,JSON.parse(localStorage.marmo||'{}'))}catch{}
conf.coat=Pets.initial
const requested=new URLSearchParams(location.search).get('pet')
const selected=MarmoRig.keys.indexOf(requested==='marmot'?'lemon':requested)

const save=()=>{try{localStorage.marmo=JSON.stringify(conf)}catch{}}
let floorY,ceilingY,hot=null,hotAt=0,w,h,ratio,tall,paused=false,touched=false,toss=null,last=0,shown=''
let voice=null
function silence(){
  if(voice){voice.pause();voice=null}
}
function say(key){
  silence()
  const current=voice=new Audio(key+'.wav')
  current.volume=.63
  current.play().catch(()=>{if(voice===current)voice=null})
}
addEventListener('pagehide',silence)
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()})
function resize(){
  w=room.clientWidth;h=room.clientHeight;ratio=Math.min(devicePixelRatio||1,2);
  floorY=h-$('dock').offsetHeight-30
  const top=document.querySelector('header').offsetHeight
  tall=Math.max(56,Math.min(h*.33,w*.34,270,(floorY-top)*.84))
  stage.style.width=stage.style.height=SPAN*tall/2.1+'px'
  ceilingY=Math.min(floorY,top+tall*.96)
  if(!touched){pet.x=pet.tx=w/2;pet.y=pet.ty=clamp(h*.655,ceilingY,floorY)}else go(pet.tx,pet.ty)
  if(toss)resetFood()
}
const button=(box,label,fn)=>{const b=document.createElement('button');b.type='button';b.onclick=fn;if(label)b.append(label);box.append(b);return b}
function portrait(cv,kind,opt={}){
  const g=cv.getContext('2d'),n=cv.width,yaw=opt.yaw??(kind==='sleep'||kind==='dash'?-.8:-.3)
  Kit.sample(kind,opt.u??still[kind],yaw,opt.coat??conf.coat);g.clearRect(0,0,n,cv.height)
  const c=draw(Kit.matrices,{size:n,span:opt.span||2.75,center:opt.center||.95,tilt:TILT,coat:opt.coat??conf.coat});g.drawImage(c,0,(cv.height-n)/2)
}
const look=k=>k==='tap'?{yaw:-.96}:/hop|scream|cute|talk|trick/.test(k)?{span:3.5,center:1.12}:/sleep|dig/.test(k)?{center:.9}:{}
const canvas=(a,b)=>{const c=document.createElement('canvas');c.width=a;c.height=b;return c}
Kit.styleOrder.forEach(i=>{const name=MarmoRig.names[i],b=button($('coats'),'',()=>{Pets.choose(i,()=>{if(i!==conf.coat)travel(b,()=>{selectCoat(i);save();act('trick')});else act('trick')})}),c=canvas(150,150);b.setAttribute('aria-label',name);b.title=name;b.append(c);Pets.portrait(c,i,2.38/1.95)})
for(const k of dock){const b=button($('dock'),'',()=>act(b.dataset.k));b.dataset.k=k;b.title=dock.indexOf(k)<10?'按 '+((dock.indexOf(k)+1)%10):'';b.onpointerenter=()=>{hot=b;hotAt=0};b.onpointerleave=()=>{portrait(b.firstChild,b.dataset.k,look(b.dataset.k));hot=null};b.append(canvas(200,172),labels[k])}
for(const k of all){const b=button($('clips'),labels[k],()=>{view.kind=k;view.u=0;view.hold=false;refreshView()});b.dataset.k=k}
// Every coat has a world of its own: sky, hills and what is in the air.
const worlds=[['浮冰海湾','snow'],['薄荷山坡','petal'],['樱花小径','petal'],['萤火之夜','fly'],['风吹麦田','cloud'],['落日沙丘','sun'],['枫叶山谷','leaf'],['云端草甸','cloud'],['正午草甸','cloud'],['蜜桃沙丘','sun'],['薄荷坡地','petal'],['蓝天雪原','snow'],['星光之夜','fly'],['樱花树下','petal'],['秋日山丘','leaf'],['云朵小镇','cloud']]
function theme(){
  const root=document.documentElement,[place,air]=worlds[conf.coat];conf.style=MarmoRig.keys[conf.coat];conf.fur='#'+MarmoRig.palettes[conf.coat][0];conf.stage=MarmoRig.bg[conf.coat]
  root.style.setProperty('--fur',conf.fur);root.dataset.world=conf.coat;root.dataset.sky=[0,1,2,3,4,5,6,7,7,5,1,0,3,2,6,7][conf.coat];$('place').textContent=MarmoRig.names[conf.coat]+' · '+place;$('air').className=air;$('air').replaceChildren()
  if(/petal|snow|fly|leaf/.test(air))for(let i=0;i<26;i++){const e=document.createElement('i'),r=n=>(i*n%97)/97;e.style.cssText=`left:${r(37)*100}%;top:${r(53)*100}%;--s:${.6+r(29)*.9};--d:${9+r(61)*9}s;--w:${r(71)*-18}s`;$('air').append(e)}
}
theme()
if(selected>=0)save()
// The new world opens as a circle from the coat that was picked.
function travel(from,change){
  if(!document.startViewTransition||matchMedia('(prefers-reduced-motion: reduce)').matches)return change()
  const r=from.getBoundingClientRect(),s=document.documentElement.style;s.setProperty('--x',r.x+r.width/2+'px');s.setProperty('--y',r.y+r.height/2+'px');document.startViewTransition(change)
}
function refresh(){
  Kit.dress(pet,conf.coat)
  dock[1]=pet.pet===2?'scream':'trick'
  $('dock').children[1].dataset.k=dock[1]
  if(pet.pet===2&&view.kind==='trick')view.kind='scream'
  for(const b of $('dock').children)b.lastChild.textContent=Kit.label(b.dataset.k,conf.coat)
  for(const b of $('clips').children){
    b.hidden=pet.pet===2&&b.dataset.k==='trick'
    b.textContent=Kit.label(b.dataset.k,conf.coat)
  }
  snack();
  [...$('coats').children].forEach((b,i)=>b.setAttribute('aria-pressed',Kit.styleOrder[i]===conf.coat));for(const b of $('dock').children)portrait(b.firstChild,b.dataset.k,look(b.dataset.k))
  $('sound').setAttribute('aria-pressed',conf.sound);$('sound').querySelector('use').setAttribute('href',conf.sound?'#i-sound':'#i-mute')}
function selectCoat(i){
  if(toss)resetFood()
  silence();conf.coat=i
  const url=new URL(location.href)
  if(url.searchParams.has('pet')){url.searchParams.delete('pet');history.replaceState(null,'',url)}
  theme();refresh()
  if($('sheet').open)refreshView()
}
Kit.watchStyle(i=>Pets.choose(i,()=>{if(i!==conf.coat)selectCoat(i)}))
function act(k){if(paused)pause();Kit.play(pet,k);pet.auto=false}
function pause(){silence();Kit.up(pet);paused=!paused;$('pause').setAttribute('aria-pressed',paused);$('pause').setAttribute('aria-label',paused?'继续':'暂停');$('pause').querySelector('use').setAttribute('href',paused?'#i-play':'#i-pause')}
$('pause').onclick=pause
$('sound').onclick=()=>{conf.sound=!conf.sound;save();refresh();if(conf.sound)act('trick');else silence()}
function go(x,y,press=pet.held){
  touched=true
  // Walking stays on the lawn. A press can reach the entire play surface.
  if(press)Kit.aim(pet,clamp(x,0,w),clamp(y,0,h))
  else Kit.aim(pet,clamp(x,tall*.35,w-tall*.35),clamp(y,ceilingY,floorY))
}
room.onpointermove=e=>{if(!paused&&!toss)go(e.clientX,e.clientY)}
Kit.releases(pet)
room.onpointerdown=e=>{
  if(e.isPrimary===false||paused||toss&&!toss.done||e.target.closest('button,a,dialog,input'))return
  if(toss)resetFood()
  go(e.clientX,e.clientY,e.button===0);if(e.button===1)e.preventDefault()
  Kit.down(pet,e.button,Kit.facing(pet,(w-e.clientX)/tall-.64));pet.auto=false
}
room.ondblclick=e=>{
  if(!paused&&(!toss||toss.done)&&!e.target.closest('button'))Kit.doubleClick(pet)
}
room.oncontextmenu=e=>e.preventDefault()
room.onwheel=e=>{if(!paused&&!toss&&!e.target.closest('dialog,#coats,#dock'))Kit.wheel(pet,Kit.wheelDelta(e))}
addEventListener('keydown',e=>{if($('sheet').open||e.metaKey||e.ctrlKey||e.altKey)return;if(e.code==='Space'&&e.target===document.body){e.preventDefault();pause()}if(/^\d$/.test(e.key))act(dock[(+e.key+9)%10]);else if(e.code!=='Space'&&(e.key.length===1||e.key==='Process'))Kit.press(pet)})
function snack(){
  const food=['<path fill="#239eaf" d="M13 24 29 34Q46 12 69 40Q46 68 29 46L13 56Z"/><circle cx="54" cy="37" r="3"/>','<path stroke="#d48740" stroke-width="14" d="M23 40H57"/><g fill="#d48740"><circle cx="22" cy="33" r="10"/><circle cx="22" cy="47" r="10"/><circle cx="58" cy="33" r="10"/><circle cx="58" cy="47" r="10"/></g>','<circle cx="40" cy="40" r="26" fill="#f5b859"/><g fill="#854523"><circle cx="31" cy="30" r="5"/><circle cx="51" cy="38" r="5"/><circle cx="35" cy="51" r="5"/></g>'][pet.pet]
  $('cookie').innerHTML='<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="35" fill="#fffdf5"/>'+food+'</svg>'
  $('cookie').setAttribute('aria-label','投喂'+['小鱼','骨头','饼干'][pet.pet])
}
// Throw the cookie: he runs over and eats it.
$('cookie').onclick=()=>{if(toss||paused)return;const c=$('cookie'),r=c.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,to=x>w/2?w*.27:w*.73;go(to,h*.66);toss={x,y,to:pet.tx,ty:pet.ty,t:0}}
function resetFood(){
  const c=$('cookie')
  pet.gx=pet.gy=0
  c.style.left=toss.to<w/2?'22%':'78%'
  c.style.top='';c.style.opacity='';c.style.transform='';toss=null
}
// Let the food meet the actual moving hands. The screen-space snack and
// its skinned counterpart share one point for the final part of the throw.
function trackFood(dt){
  if(!toss)return
  toss.t+=dt
  if(!toss.caught&&toss.t>=.60){toss.caught=true;act('munch')}
  if(toss.caught&&pet.kind!=='munch'){resetFood();return}
  const look=Math.sin(Math.PI*clamp(toss.t/.78))
  pet.gx=clamp((toss.x-pet.x)/tall,-1,1)*look
  pet.gy=.87*look
}
function fly(unit,tx,tz){
  if(!toss||toss.done)return
  const c=$('cookie'),u=clamp(toss.t/.80)
  let x=toss.to,y=toss.ty-.32*tall
  if(toss.caught&&pet.t>.06){
    const [a,b,d]=Kit.jointPoint('Snack'),join=Kit.ease((pet.t-.06)/.108)
    x=Kit.mix(x,pet.x+(a-tx)*unit,join)
    y=Kit.mix(y,pet.y+((d-tz)*Math.sin(TILT)-b*Math.cos(TILT))*unit,join)
  }
  const arc=4*u*(1-u)*Math.min(h*.28,Math.min(toss.y,y)-45)
  c.style.left=Kit.mix(toss.x,x,u)+'px';c.style.top=(Kit.mix(toss.y,y,u)-arc)+'px'
  c.style.transform='rotate('+360*u+'deg) scale('+Kit.mix(1,.33*unit/40,Kit.ease(u))+')'
  c.style.opacity=1-Kit.ease((u-.87)/.13)
  if(u>=1)toss.done=true
}
function frame(dt){
  if(hot){const k=hot.dataset.k;hotAt+=dt;portrait(hot.firstChild,k,{...look(k),u:hotAt/(Kit.clip(k,pet.pet).length/60)%1})}
  trackFood(dt)
  Kit.edge(pet,(pet.ty-Math.max(0,ceilingY-tall*.96))/tall,Kit.facing(pet,(w-pet.tx)/tall-.64))
  Kit.advance(pet,dt,tall);Kit.draw(pet,false)
  for(const s of pet.sounds.splice(0))if(conf.sound)say(s)
  // The anchor follows the paw during a press and the feet at rest.
  const unit=tall/2.1,side=SPAN*unit,[tx,tz]=Kit.toes(pet),n=Math.min(1600,Math.round(side*ratio))
  fly(unit,tx,tz)
  onStage(Kit.matrices,{size:n,span:SPAN,center:CENTER,tilt:TILT,coat:conf.coat,shadow:Kit.shade(pet,pet.c)})
  stage.style.transform='translate('+(pet.x-tx*unit-side/2)+'px,'+(pet.y-(CENTER*Math.cos(TILT)+tz*Math.sin(TILT))*unit-side/2)+'px)'
  if(shown!==pet.kind){shown=pet.kind;for(const b of $('dock').children)b.setAttribute('aria-pressed',b.dataset.k===shown);if(shown==='scream'||shown==='trick')$('tip').style.opacity=0}
}
const view={kind:'wave',u:0,yaw:-.5,tilt:TILT,rate:1,hold:false};let grab=null
function refreshView(){$('title').textContent=Kit.label(view.kind,conf.coat);for(const b of $('clips').children)b.setAttribute('aria-pressed',b.dataset.k===view.kind)}
$('open').onclick=()=>{refreshView();$('sheet').showModal()};$('close').onclick=()=>$('sheet').close()
$('sheet').onclick=e=>{if(e.target===$('sheet'))$('sheet').close()}
for(const b of $('angles').children)b.onclick=()=>{view.yaw=+b.dataset.yaw;view.tilt=TILT}
for(const b of $('rates').children)b.onclick=()=>{view.rate=+b.dataset.rate;view.hold=false;for(const x of $('rates').children)x.setAttribute('aria-pressed',x===b)}
$('seek').oninput=e=>{view.hold=true;view.u=e.target.value/1000}
$('seek').onchange=()=>{view.hold=false}
$('orbit').onpointerdown=e=>{e.target.setPointerCapture(e.pointerId);grab=[e.clientX,e.clientY]}
$('orbit').onpointermove=e=>{if(grab){view.yaw+=(e.clientX-grab[0])*.012;view.tilt=clamp(view.tilt+(e.clientY-grab[1])*.01,-.2,1.3);grab=[e.clientX,e.clientY]}}
$('orbit').onlostpointercapture=()=>grab=null
function inspect(dt){
  const n=Kit.clip(view.kind,pet.pet).length/60;if(!view.hold){view.u=(view.u+dt*view.rate/n)%1;$('seek').value=view.u*1000}$('seek').style.setProperty('--slider-value',view.u*100+'%')
  for(const b of $('angles').children)b.setAttribute('aria-pressed',Math.abs(view.yaw-b.dataset.yaw)<.01)
  const p=Kit.sample(view.kind,view.u,view.yaw,conf.coat),c=draw(Kit.matrices,{size:900,span:3.1,center:1.0,tilt:view.tilt,coat:conf.coat});orbit.clearRect(0,0,900,900);orbit.globalAlpha=$('bones').checked?.5:1;orbit.drawImage(c,0,0);orbit.globalAlpha=1
  if($('bones').checked){
    const m=Kit.matrices,at=i=>{const b=Kit.list[i].bind,o=i*16,q=k=>m[o+k]*b[0]+m[o+4+k]*b[1]+m[o+8+k]*b[2]+m[o+12+k],y=(q(1)-1.0)*Math.cos(view.tilt)-q(2)*Math.sin(view.tilt);return [450+q(0)*900/3.1,450-y*900/3.1]}
    orbit.lineWidth=5;Kit.list.forEach((j,i)=>{if(i<3||i>Kit.id.Tail3||/Happy|Swirl|Brow|Eye|Mouth/.test(j.name))return;const a=at(j.parent),b=at(i);orbit.strokeStyle='#c4502a';orbit.beginPath();orbit.moveTo(...a);orbit.lineTo(...b);orbit.stroke();orbit.fillStyle='#fffdf5';orbit.beginPath();orbit.arc(...b,7,0,7);orbit.fill();orbit.stroke()})
  }
}
function loop(t){
  requestAnimationFrame(loop)
  const sheet=$('sheet').open
  if(!sheet&&!hot&&!toss&&!paused&&t-last<Kit.interval(pet))return
  const dt=Kit.frameTime(pet,t-last);last=t
  if(dt<=0)return
  if(sheet)inspect(dt);else if(!paused)frame(dt)
}
if(location.protocol==='file:')for(const a of document.querySelectorAll('header a'))a.href='https://marmo.oofy.si/'+(a.id?'#get':'') // inside the Mac app
addEventListener('resize',resize);resize();refresh();if(!matchMedia('(prefers-reduced-motion: reduce)').matches)act('trick');requestAnimationFrame(loop)
