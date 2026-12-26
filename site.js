'use strict'
const $=s=>document.querySelector(s),{names,palettes,bg}=MarmoRig,TILT=.29,calm=matchMedia('(prefers-reduced-motion: reduce)').matches,fine=matchMedia('(hover:hover) and (pointer:fine)').matches
const dpr=Math.min(devicePixelRatio||1,2),SMALL=400,small=marmotRenderer(MarmoMesh),large=marmotRenderer(MarmoMesh)
let conf={coat:0};try{Object.assign(conf,JSON.parse(localStorage.marmo||'{}'))}catch{}
let coat=Kit.clamp(conf.coat|0,0,names.length-1)
const theme=()=>{const r=document.documentElement.style;r.setProperty('--fur','#'+palettes[coat][0]);r.setProperty('--rug',bg[coat])}
theme()
function blit(cv,image,px){if(cv.width!==px)cv.width=cv.height=px;else cv.getContext('2d').clearRect(0,0,px,px);cv.getContext('2d').drawImage(image,0,0,px,px)}

// ---- the big one: looks at the pointer, digs a hole to change coats
const hero=Kit.create(),heroView=$('#hero');Object.assign(hero,{glued:true,naps:false,gaze:1e9})
let worn=coat,mouse=null,seen=new Set()
function heroFrame(dt){
  const r=heroView.getBoundingClientRect(),px=Math.round(Math.min(1200,r.width*dpr))
  if(mouse){hero.gx=Kit.clamp((mouse[0]-r.left-r.width/2)/r.width*1.5,-1,1);hero.gy=Kit.clamp((r.top+r.height*.48-mouse[1])/r.height*1.4,-1,1)}
  Kit.advance(hero,dt,300);if(worn!==coat&&(hero.kind!=='dig'||hero.t>.95))worn=coat
  Kit.draw(hero);hero.sounds.length=0;$('#poster')?.remove();blit(heroView,large(Kit.matrices,{size:px,span:2.75,center:1.0,tilt:TILT,coat:worn,shadow:Kit.shade(hero,hero.c)}),px)
}
heroView.onpointerdown=()=>Kit.play(hero,'tap')

// ---- the small one follows the pointer, just like the app
const TALL=92,SPAN=4,CENTER=1.33,unit=TALL/2.1,side=SPAN*unit,pet=Kit.create(),petView=$('#pet'),dot=$('#dot')
pet.glued=fine;petView.style.width=petView.style.height=side+'px'
let home=true
function aim(x,y){mouse=[x,y];if(calm)return;if(home){home=false;pet.x=pet.tx=x;pet.y=pet.ty=y;document.documentElement.classList.add('haspet');if(fine)document.documentElement.classList.add('mouse')}Kit.aim(pet,x,y)}
addEventListener('pointermove',e=>{if(e.pointerType==='mouse')aim(e.clientX,e.clientY)})
addEventListener('pointerdown',e=>{aim(e.clientX,e.clientY);Kit.play(pet,e.button===2?'dig':e.button===1?'wave':e.detail===2?'cute':'tap')})
addEventListener('dblclick',()=>{if(pet.kind!=='scream')Kit.play(pet,'cute')})
document.documentElement.addEventListener('pointerleave',()=>{home=true;document.documentElement.classList.remove('haspet','mouse')})
let hopped=0;addEventListener('wheel',()=>{const t=performance.now();if(t-hopped>1100&&!['dig','scream'].includes(pet.kind)){hopped=t;Kit.play(pet,'hop')}},{passive:true})
function petFrame(dt){
  if(home)return;Kit.advance(pet,dt,TALL);Kit.draw(pet);pet.sounds.length=0
  const [tx,tz]=Kit.toes(pet),below=pet.y<TALL*1.05?1:0;pet.below=Kit.mix(pet.below||0,below,1-Math.exp(-dt*13)) // under the top edge he hangs below the pointer
  const x=pet.x-tx*unit*(1-pet.below)-side/2,y=pet.y-(CENTER*Math.cos(TILT)+tz*Math.sin(TILT)*(1-pet.below))*unit-side/2+pet.below*TALL*1.02
  blit(petView,small(Kit.matrices,{size:SMALL,span:SPAN,center:CENTER,tilt:TILT,coat,shadow:Kit.shade(pet,pet.c)}),Math.round(side*dpr))
  petView.style.transform=`translate(${x}px,${y}px)`;dot.style.transform=`translate(${pet.tx}px,${pet.ty}px)`
}

// ---- cards
const cards=[],watch=new IntersectionObserver(l=>l.forEach(e=>e.isIntersecting?seen.add(e.target):seen.delete(e.target)),{rootMargin:'60px'})
function card(box,html,run){
  const b=document.createElement('button');b.type='button';b.innerHTML=html;box.append(b);const c={b,cv:b.querySelector('canvas'),t:0,hot:false,...run};cards.push(c);watch.observe(b)
  b.onpointerenter=()=>{c.hot=true;c.t=0};b.onpointerleave=()=>{c.hot=false;c.dirty=true};return c
}
function paint(c){
  const n=Kit.clip(c.kind).length/60,u=c.fixed!==undefined&&!c.hot?c.fixed:c.t/n%1;Kit.sample(c.hot&&c.over?c.over:c.kind,c.hot&&c.over?c.t/(Kit.clip(c.over).length/60)%1:u,c.yaw??-.26)
  blit(c.cv,small(Kit.matrices,{size:SMALL,span:c.span||2.5,center:c.center||.92,tilt:TILT,coat:c.coat??coat}),Math.round(Math.min(SMALL,(c.cv.clientWidth||200)*dpr)));c.dirty=false
}
names.forEach((name,i)=>{const c=card($('.coats'),`<canvas></canvas><span>${name}</span>`,{kind:'follow',fixed:.2,over:'cute',coat:i,span:2.62,center:.86,dirty:true});c.b.style.setProperty('--bg',bg[i]);c.b.onclick=()=>choose(i)})
const moves=[['tap','拍爪','点左键'],['cute','撒娇','双击'],['dig','钻洞','点右键'],['hop','蹦跳','滚滚轮'],['scream','尖叫','连点七下'],['dash','飞奔','快快地移'],['dizzy','转晕','左右猛晃'],['munch','啃饼干','停一会儿'],['look','放哨','再停一会儿'],['sleep','打盹','很久不动']]
moves.forEach(([kind,label,how],i)=>{const wide=/scream|cute|dizzy|hop/.test(kind);const c=card($('.moves'),`<span class="pad"><canvas></canvas></span><b>${label}</b><small>${how}</small>`,{kind,live:true,yaw:kind==='dash'?-.95:kind==='sleep'?-.7:-.28,span:wide?3.6:3.1,center:wide?1.42:1.2,dirty:true});c.t=i*.37;c.b.onclick=()=>{Kit.play(hero,kind==='dash'?'hop':kind);if(!home)Kit.play(pet,kind==='dash'?'hop':kind)}})
function choose(i){
  if(i!==coat){coat=i;conf.coat=i;try{localStorage.marmo=JSON.stringify(conf)}catch{};theme();Kit.play(hero,'dig');cards.forEach(c=>{if(c.coat===undefined)c.dirty=true})}
  if(!home)Kit.play(pet,'cute');mark();install();choice.coat=keys[i];[...$('#pickCoat').children].forEach((x,k)=>x.setAttribute('aria-pressed',k===i));show()
}
const mark=()=>cards.forEach(c=>c.coat!==undefined&&c.b.setAttribute('aria-pressed',c.coat===coat));mark();watch.observe(heroView)

// ---- put him on another site: options -> live preview, prompt and code
const HOME='https://marmo.oofy.si/',keys=['lemon','peach','mint','sky','grape','berry','orange','milk'],choice={coat:keys[coat],size:92,mode:'follow'},frame=$('#try');let out='agent'
const modes={follow:['跟着鼠标','跟着鼠标走'],corner:['站在角落','站在页面右下角'],inline:['站在页面里','站在页面里的一个合适位置（mode 用 inline）']}
function snippet(){
  const {coat:c,size,mode}=choice
  $('#snippet').textContent=out==='agent'?`请阅读 ${HOME}ai ，把土拨鼠标加到我的网站：\n颜色 ${c}（${names[keys.indexOf(c)]}），大小 ${size}，${modes[mode][1]}。\n加完打开页面检查：它会动，原来的按钮和输入框都正常。`
    :`${mode==='inline'?'<div id="marmo"></div>\n':''}<script src="${HOME}marmo.js"\n  data-coat="${c}" data-size="${size}" data-mode="${mode}"${mode==='inline'?'\n  data-target="#marmo"':''} defer></script>`
}
function install(){const c=keys[coat];$('#command').textContent=`curl -fsSL ${HOME}i | sh -s ${c}`;$('#install').textContent=`请阅读 ${HOME}ai ，帮我把土拨鼠标装到这台 Mac，颜色 ${c}（${names[coat]}）。`}
install()
const show=()=>{snippet();frame.contentWindow?.postMessage({...choice},'*')}
function options(box,key,list){for(const [value,label,color] of list){const b=document.createElement('button');b.type='button';if(color){b.style.setProperty('--bg',color);b.setAttribute('aria-label',label);b.title=label}else b.textContent=label
  b.setAttribute('aria-pressed',choice[key]===value);b.onclick=()=>{choice[key]=value;for(const x of $(box).children)x.setAttribute('aria-pressed',x===b);show()};$(box).append(b)}}
options('#pickCoat','coat',keys.map((k,i)=>[k,names[i],'#'+palettes[i][0]]));options('#pickSize','size',[[64,'小'],[92,'中'],[140,'大']]);options('#pickMode','mode',Object.entries(modes).map(([k,v])=>[k,v[0]]))
for(const b of document.querySelectorAll('.tabs button'))b.onclick=()=>{out=b.dataset.out;for(const x of b.parentNode.children)x.setAttribute('aria-pressed',x===b);snippet()}
for(const b of document.querySelectorAll('[data-copy]'))b.onclick=async()=>{const n=$('#'+b.dataset.copy);try{await navigator.clipboard.writeText(n.textContent);b.textContent='已复制'}catch{getSelection().selectAllChildren(n);b.textContent='请按 ⌘C'}setTimeout(()=>b.textContent='复制',1600)}
// inside the preview another marmot takes over
frame.addEventListener('pointerenter',()=>{home=true;document.documentElement.classList.remove('haspet','mouse')})
addEventListener('message',e=>{if(e.source===frame.contentWindow&&e.data==='marmo-ready')show()});show()

// ---- one loop. On slow machines only the card under the pointer moves.
let last=0,slow=0,easy=false
function loop(t){
  requestAnimationFrame(loop);const raw=(t-last)/1000,dt=Math.min(.05,raw);last=t;if(dt<=0)return
  slow=Kit.mix(slow,raw>.024&&raw<.2?1:0,.02);if(slow>.6)easy=true
  if(seen.has(heroView)&&(!calm||!heroView.done)){heroFrame(calm?.001:dt);heroView.done=true}
  for(const c of cards){if(!seen.has(c.b))continue;const moving=!calm&&(c.hot||c.live&&!easy);if(moving)c.t+=dt;if(moving||c.dirty)paint(c)}
  petFrame(dt)
}
if(calm){heroView.done=false;Object.assign(hero,{next:1e9})}else Kit.play(hero,'wave')
requestAnimationFrame(loop)
