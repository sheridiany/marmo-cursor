'use strict'
const $=s=>document.querySelector(s),{names,palettes,bg}=MarmoRig,TILT=.29,calm=matchMedia('(prefers-reduced-motion: reduce)').matches,fine=matchMedia('(hover:hover) and (pointer:fine)').matches
const dpr=Math.min(devicePixelRatio||1,2),SMALL=Math.round(4*92/2.1*dpr),portraitView=marmotRenderer($('#hero'))
let small,large,demoView
let conf={coat:-1};try{Object.assign(conf,JSON.parse(localStorage.marmo||'{}'))}catch{}
let coat=Pets.initial
const theme=()=>{const r=document.documentElement.style;conf.style=MarmoRig.keys[coat];conf.fur='#'+palettes[coat][0];conf.stage=bg[coat];r.setProperty('--fur',conf.fur);r.setProperty('--stage',conf.stage);const animal=MarmoRig.pets[MarmoRig.pet[coat]]

  $('#model').href=MarmoRig.keys[coat]+'.glb'
  $('#model').textContent=animal.label+' 3D 模型'}
theme()
const seen=new Set(),watch=new IntersectionObserver(l=>{
  stillDrawn=false
  for(const e of l)if(e.isIntersecting)seen.add(e.target);else seen.delete(e.target)
},{rootMargin:'60px'})

// ---- the big one: looks at the pointer, waves when selected
const hero=Kit.create(0,0,coat),heroView=$('#hero');Object.assign(hero,{glued:true,naps:false,gaze:1e9})
let worn=coat,mouse=null
function heroFrame(dt){
  const r=heroView.getBoundingClientRect(),px=Math.round(Math.min(1500,r.width*dpr))
  if(mouse&&!calm){hero.gx=Kit.clamp((mouse[0]-r.left-r.width/2)/r.width*1.5,-1,1);hero.gy=Kit.clamp((r.top+r.height*.48-mouse[1])/r.height*1.4,-1,1)}
  Kit.advance(hero,dt,300);
  Kit.draw(hero,false);hero.sounds.length=0;$('#poster')?.remove();portraitView(Kit.matrices,{size:px,span:2.75,center:1.0,tilt:TILT,coat:worn,shadow:Kit.shade(hero,hero.c)})
}
heroView.onpointerdown=e=>{if(e.button===0)Kit.down(hero)}
Kit.releases(hero)

// ---- the small one follows the pointer, just like the app
const TALL=92,SPAN=4,CENTER=1.33,unit=TALL/2.1,side=SPAN*unit,pet=Kit.create(0,0,coat),petView=$('#pet'),dot=$('#dot')
pet.glued=fine;pet.pointer=true;Kit.releases(pet);petView.style.width=petView.style.height=side+'px'
let home=true
function aim(x,y){mouse=[x,y];if(calm)return;if(home){home=false;pet.x=pet.tx=x;pet.y=pet.ty=y;document.documentElement.classList.add('haspet');if(fine)document.documentElement.classList.add('mouse')}Kit.aim(pet,x,y)}
function leave(){home=true;document.documentElement.classList.remove('haspet','mouse')}
addEventListener('pointermove',e=>{if(e.pointerType==='mouse')aim(e.clientX,e.clientY)})
addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')return;aim(e.clientX,e.clientY);Kit.down(pet,e.button,Kit.facing(pet,(innerWidth-e.clientX)/TALL-.78))},{capture:true,passive:true})
addEventListener('dblclick',()=>Kit.doubleClick(pet))
document.documentElement.addEventListener('pointerleave',leave)
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey||e.key.length>1&&e.key!=='Process')return;Kit.press(hero);Kit.press(pet)})
addEventListener('wheel',e=>Kit.wheel(pet,Kit.wheelDelta(e)),{passive:true})
function petFrame(dt){
  if(home)return;Kit.edge(pet,pet.ty/TALL,Kit.facing(pet,(innerWidth-pet.tx)/TALL-.78));Kit.advance(pet,dt,TALL);Kit.draw(pet,false);pet.sounds.length=0
  const [tx,tz]=Kit.toes(pet)
  const x=pet.x-tx*unit-side/2,y=pet.y-(CENTER*Math.cos(TILT)+tz*Math.sin(TILT))*unit-side/2
  small??=marmotRenderer(petView)
  small(Kit.matrices,{size:SMALL,span:SPAN,center:CENTER,tilt:TILT,coat,shadow:Kit.shade(pet,pet.c)})
  dot.style.opacity=Kit.marker(pet)
  petView.style.transform=`translate(${x}px,${y}px)`;dot.style.transform=`translate(${pet.tx}px,${pet.ty}px)`
}

// ---- coats
const button=(box,html,fn)=>{const b=document.createElement('button');b.type='button';b.innerHTML=html;b.onclick=fn;box.append(b);return b}
const keys=MarmoRig.keys,fullName=i=>names[i],lastChoice=[0,4,8]
const order=Kit.styleOrder,teamOrder=[...new Set(order.map(i=>MarmoRig.pet[i]))]
for(const i of order){
  const name=names[i]
  $('#installPet').add(new Option(fullName(i),i))
  {
    const b=button($('#coats'),'',()=>choose(i))
    b.setAttribute('aria-label',name);b.title=name;b.style.setProperty('--paint','linear-gradient(135deg,#'+palettes[i][0]+' 65%,#'+palettes[i][2]+' 65%)')
  }
}
teamOrder.forEach(k=>{
  const {label}=MarmoRig.pets[k]
  const b=button($('#team'),'<canvas></canvas><span>'+label+'</span>',()=>choose(lastChoice[k]))
  b.firstChild.width=b.firstChild.height=144
  Pets.portrait(b.firstChild,MarmoRig.pet.indexOf(k))
  b.onpointerenter=()=>Pets.need(lastChoice[k]).catch(()=>{})
})
function syncChoice(){
  const species=MarmoRig.pet[coat],teamIndex=teamOrder.indexOf(species)
  $('#coats').classList.toggle('eight',species===2)
  lastChoice[species]=coat
  Pets.portrait($('#team').children[teamIndex].firstChild,coat)
  press($('#team'),teamIndex);press($('#coats'),order.indexOf(coat))
  Array.from($('#coats').children).forEach((b,i)=>b.hidden=MarmoRig.pet[order[i]]!==species)
  $('#signature').textContent='试试'+Kit.label('trick',coat)
  $('#coatName').textContent=fullName(coat)
  $('#installPet').value=coat;$('#manualName').textContent=fullName(coat)
}
$('#installPet').onchange=e=>choose(+e.target.value)
$('#signature').onclick=()=>{worn=coat;Kit.dress(hero,coat);Kit.play(hero,'trick')}
const press=(box,i)=>[...box.children].forEach((b,k)=>b.setAttribute('aria-pressed',k===i))
function choose(i,persist=true){Pets.choose(i,()=>applyChoice(i,persist))}
function applyChoice(i,persist){
  stillDrawn=false
  if(i!==coat){
    coat=i;Kit.dress(pet,i);updateMoves();conf.coat=i;theme()
    if(persist)try{localStorage.marmo=JSON.stringify(conf)}catch{}
    worn=i;Kit.dress(hero,i);Kit.play(hero,'wave')
  }
  if(persist&&!home)Kit.play(pet,'cute')
  syncChoice();choice.coat=keys[i];press($('#pickCoat'),order.indexOf(i));install();show()
}

// ---- what he does: plays one after another until somebody picks
const moves=[['tap','点左键','拍爪','轻点拍一下，按住拖动，它也跟着按住。'],['cute','双击','撒娇','捂着脸，冒两颗小心心。'],['dig','点右键','钻洞','刨个坑钻进去，再从里面冒出来。'],['hop','滚动滚轮','蹦跳','轻滚小跳，快滚蹦高。'],['type','打字','敲键盘','掏出小键盘，跟着你一起敲。'],['talk','用麦克风','碎碎念','Mac 使用麦克风时，它会跟着动嘴，不出声。'],['trick','连点七下','绝活','演个拿手好戏。'],['dash','快速移动','飞奔','四条腿一起倒腾，脚下带土。'],['dizzy','左右猛晃','转晕','眼睛转圈，头上冒星星。'],['munch','停一会儿','吃零食','掏出最爱的零食。'],['look','再停一会儿','放哨','站直了，左看看右看看。'],['sleep','很久不动','打盹','趴下就睡，一碰就惊醒。']]
const demo=$('#demo'),acts=$('.acts');let act=0,time=0,picked=false
moves.forEach(([kind,how,label],i)=>{const b=button(acts,`<b>${how}</b><span>${label}</span>`,()=>{picked=true;pick(i)});b.dataset.k=kind})
function pick(i){act=i;time=0;press(acts,i);[...acts.children].forEach(b=>b.style.removeProperty('--done'));$('#note').textContent=moves[i][3]}
function demoFrame(dt){
  const kind=moves[act][0],n=Kit.clip(kind,MarmoRig.pet[coat]).length/60,runs=Math.max(1,Math.round(3.2/n));time+=dt
  if(!picked&&!calm){acts.children[act].style.setProperty('--done',Math.min(1,time/n/runs));if(time>n*runs)return pick((act+1)%moves.length)}
  Kit.sample(kind,calm?.35:time/n%1,kind==='tap'||kind==='dash'?-.95:kind==='sleep'?-.7:-.28,coat)
  const px=Math.round(Math.min(1200,demo.clientWidth*dpr))
  demoView??=marmotRenderer(demo)
  demoView(Kit.matrices,{size:px,span:3.5,center:1.3,tilt:TILT,coat})
}
// two that keep the page company
const loops=[[$('#peek'),'look',-.5,2.7,1.1],[$('#nap'),'sleep',-.7,3,1.15]].map(([cv,kind,yaw,span,center])=>({cv,kind,yaw,span,center,t:0}))
function company(c,dt){
  large??=marmotRenderer()
  const w=c.cv.clientWidth,n=Kit.clip(c.kind,MarmoRig.pet[coat]).length/60;c.t+=dt;Kit.sample(c.kind,calm?.5:c.t/n%1,c.yaw,coat);const px=Math.round(Math.min(600,w*dpr)),h=Math.round(px*c.cv.clientHeight/w),g=c.cv.getContext('2d')
  if(c.cv.width!==px||c.cv.height!==h){c.cv.width=px;c.cv.height=h}else g.clearRect(0,0,px,h);g.drawImage(large(Kit.matrices,{size:px,span:c.span,center:c.center,tilt:TILT,coat}),0,h-px)}

// ---- install and embed: words follow the choice
const HOME='https://marmo.oofy.si/',choice={coat:keys[coat],size:92,mode:'follow'},frame=$('#try')
const modes={follow:['跟着鼠标','跟着鼠标走'],corner:['站在角落','站在页面右下角'],inline:['站在页面里','站在页面里的一个合适位置（mode 用 inline）']}
function install(){const c=keys[coat];$('#command').textContent=`curl -fsSL ${HOME}i | sh -s ${c}`;$('#ask').textContent=`请阅读 ${HOME}ai ，帮我把 Marmo 鼠标小队装到这台 Mac，伙伴 ${c}（${fullName(coat)}）。`}
function show(){
  const {coat:c,size,mode}=choice;$('#embedName').textContent=fullName(keys.indexOf(c))
  $('#snippet').textContent=`请阅读 ${HOME}ai ，把 Marmo 鼠标小队加到我的网站：\n伙伴 ${c}（${fullName(keys.indexOf(c))}），大小 ${size}，${modes[mode][1]}。\n加完打开页面检查：它会动，原来的按钮和输入框都正常。`
  $('#code').textContent=`${mode==='inline'?'<div id="marmo"></div>\n':''}<script src="${HOME}marmo.js"\n  data-coat="${c}" data-size="${size}" data-mode="${mode}"${mode==='inline'?'\n  data-target="#marmo"':''} defer></script>`
  frame.contentWindow?.postMessage({...choice},'*')
}
function options(box,key,list){list.forEach(([value,label,color],i)=>{const b=button(box,color?'':label,()=>{if(key==='coat')return choose(order[i]);choice[key]=value;press(box,i);show()});if(color){b.style.setProperty('--bg',color);b.setAttribute('aria-label',label);b.title=label;const cv=document.createElement('canvas');b.append(cv);cv.width=cv.height=144;Pets.portrait(cv,order[i])}b.setAttribute('aria-pressed',choice[key]===value)})}
options($('#pickCoat'),'coat',order.map(i=>[keys[i],names[i],'#'+palettes[i][0]]));options($('#pickSize'),'size',[[64,'小'],[92,'中'],[140,'大']]);options($('#pickMode'),'mode',Object.entries(modes).map(([k,v])=>[k,v[0]]))
for(const b of document.querySelectorAll('[data-copy]'))b.onclick=async()=>{
  const n=$('#'+b.dataset.copy),say=(t,i)=>{b.lastElementChild.textContent=t;b.querySelector('use').setAttribute('href',i)}
  try{await navigator.clipboard.writeText(n.textContent);say('已复制','#i-check')}catch{getSelection().selectAllChildren(n);say('请按 ⌘C','#i-copy')}
  clearTimeout(b.timer);b.timer=setTimeout(()=>say('复制','#i-copy'),1800)
}
// inside the preview another marmot takes over
const previewWatch=new IntersectionObserver(entries=>{
  if(entries.some(e=>e.isIntersecting)){frame.src=frame.dataset.src;previewWatch.disconnect()}
},{rootMargin:'320px'})
previewWatch.observe(frame)
frame.addEventListener('pointerenter',leave)
addEventListener('message',e=>{if(e.source===frame.contentWindow&&e.data==='marmo-ready')show()})
const original=moves.map(row=>row.slice())
function updateMoves(){
  const species=MarmoRig.pet[coat]
  moves.forEach((row,i)=>{
    const key=species===2&&original[i][0]==='trick'?'scream':original[i][0]
    row[0]=key
    const button=acts.children[i]
    button.dataset.k=key
    button.lastChild.textContent=Kit.label(key,coat)
    row[3]= ({
      tap:['用翅尖轻轻一点，拖动时贴着光标。','一只前爪撑住，另一只按下去。','伸出小爪按住，松手再收回来。'][species],
      scream:'深吸一口气，啊——！',
      trick:['趴下，贴着冰面转两圈。','扭扭屁股，给你看一颗小爱心。'][species],
      munch:['一口叼住小鱼。','抱着骨头慢慢啃。','捧着小饼干，咔嚓咔嚓。'][species],
      dash:['肚皮贴地，滑出去一大截。','短腿跑得飞快。'][species],
      sleep:species===0?'站着打盹，脑袋一点一点。':''
    })[key] || original[i][3]
  })
  pick(act)
}
updateMoves();syncChoice();pick(0);install();show()
Kit.watchStyle((i,saved)=>{
  conf=saved
  choose(i,false)
})

for(const e of [heroView,demo,...loops.map(c=>c.cv)])watch.observe(e)
let last=0,heroAt=0,petAt=0,gazeAt=0,stillDrawn=false
addEventListener('pointermove',()=>{gazeAt=performance.now()},{passive:true})

function loop(t){
  requestAnimationFrame(loop);const dt=Math.min(.05,(t-last)/1000);last=t;if(dt<=0)return
  if(calm&&stillDrawn)return
  stillDrawn=true
  if(seen.has(heroView)&&(t-gazeAt<340||t-heroAt>=Kit.interval(hero))){
    heroFrame(Kit.frameTime(hero,t-heroAt));heroAt=t
  }
  if(seen.has(demo))demoFrame(dt)
  for(const c of loops)if(seen.has(c.cv)){
    const elapsed=t-(c.last||0)
    if(calm||elapsed>=(c.kind==='sleep'?62:31)){
      company(c,Math.min(.1,elapsed/1000));c.last=t
    }
  }
  if(!home&&t-petAt>=Kit.interval(pet)){petFrame(Kit.frameTime(pet,t-petAt));petAt=t}
}
if(calm){
  hero.next=1e9;hero.blinkAt=1e9
  for(const event of ['click','change','resize','storage','pageshow','visibilitychange'])addEventListener(event,()=>{stillDrawn=false})
}else Kit.play(hero,'wave')
requestAnimationFrame(loop)
