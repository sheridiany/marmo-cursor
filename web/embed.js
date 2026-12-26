// Public API of marmo.js. scripts/embed.cjs wraps this file together with the rig, the mesh and the renderer.
const KEYS=MarmoRig.keys,MODES=['follow','corner','inline'],TILT=.29,SPAN=4,CENTER=1.33
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const coatOf=v=>{const i=KEYS.indexOf(v);if(i<0)throw Error(`unknown coat "${v}", use one of: ${KEYS.join(', ')}`);return i}
const sizeOf=v=>{const n=Number(v);if(!(n>=40&&n<=400))throw Error(`size must be 40 to 400, got "${v}"`);return n}
const css=(e,s)=>{e.style.cssText=s;return e}

function create({coat='lemon',size=92,mode='follow',target,cursor='hide'}={}){
  if(!MODES.includes(mode))throw Error(`unknown mode "${mode}", use one of: ${MODES.join(', ')}`)
  const host=mode==='inline'?(typeof target==='string'?document.querySelector(target):target):document.body
  if(!host)throw Error(`target "${target}" not found`)
  let skin=coatOf(coat),tall=sizeOf(size),last=0,raf=0,home=true
  const follow=mode==='follow',still=calm(),fine=matchMedia('(hover:hover) and (pointer:fine)').matches,off=new AbortController()
  if(follow&&still)return {play(){},set(){},destroy(){}}
  let visible=true,watch
  const pet=Kit.create(0,0,skin),draw=marmotRenderer(),box=document.createElement('div'),nodes=[box]
  const on=(e,n,f,o)=>e.addEventListener(n,f,{passive:true,signal:off.signal,...o})
  const play=k=>{if(!Kit.actions.includes(k))throw Error(`unknown action "${k}", use one of: ${Kit.actions.join(', ')}`);Kit.play(pet,k);pet.auto=false}
  const picture=x=>{Kit.draw(pet,false);pet.sounds.length=0;return draw(Kit.matrices,{size:Math.round(SPAN*tall/2.1*Math.min(devicePixelRatio||1,2)),span:SPAN,center:CENTER,tilt:TILT,coat:skin,shadow:Kit.shade(pet,pet.c)})}
  const place=()=>{const side=SPAN*tall/2.1,cv=picture();css(cv,`position:absolute;left:0;top:0;width:${side}px;height:${side}px;max-width:none;pointer-events:none`);return [cv,side]}
  let [cv,side]=place(),dot,hit
  on(window,'keydown',e=>{if(!(e.metaKey||e.ctrlKey||e.altKey)&&e.target.closest?.('input,textarea,[contenteditable]'))Kit.press(pet)},{capture:true})
  box.dataset.marmo=mode;box.append(cv)

  if(follow){
    pet.glued=fine;pet.pointer=true;Kit.releases(pet,off.signal);css(box,'position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:2147483646;visibility:hidden')
    dot=css(document.createElement('i'),'position:fixed;left:-6px;top:-6px;width:12px;height:12px;box-sizing:border-box;border-radius:50%;background:#33231a;border:2px solid #fffdf5;pointer-events:none;z-index:2147483647;visibility:hidden')
    const rule=document.createElement('style');rule.textContent='html.marmo-on,html.marmo-on *:not(input,textarea,select,[contenteditable]){cursor:none!important}';nodes.push(dot,rule)
    for(const n of [box,dot])n.setAttribute('aria-hidden','true')
    const show=v=>{box.style.visibility=dot.style.visibility=v?'visible':'hidden';document.documentElement.classList.toggle('marmo-on',v&&fine&&cursor==='hide')}
    const aim=(x,y)=>{if(home){home=false;pet.x=pet.tx=x;pet.y=pet.ty=y;show(true)}Kit.aim(pet,x,y)}
    on(window,'pointermove',e=>{if(e.pointerType==='mouse')aim(e.clientX,e.clientY)})
    on(window,'pointerdown',e=>{if(e.isPrimary===false)return;aim(e.clientX,e.clientY);Kit.down(pet,e.button,Kit.facing(pet,(innerWidth-e.clientX)/tall-.78))},{capture:true})
    on(window,'dblclick',()=>Kit.doubleClick(pet),{capture:true})
    on(window,'wheel',e=>Kit.wheel(pet,Kit.wheelDelta(e)))
    on(document.documentElement,'pointerleave',()=>{home=true;show(false)})
  }else{
    Object.assign(pet,{glued:true,naps:false,gaze:1e9})
    hit=document.createElement('button');hit.type='button';hit.setAttribute('aria-label','和动物伙伴互动');box.append(hit)
    on(window,'pointermove',e=>{if(!visible||still)return;const r=box.getBoundingClientRect();pet.gx=Kit.clamp((e.clientX-r.left-r.width/2)/tall/2.4,-1,1);pet.gy=Kit.clamp((r.top+r.height*.4-e.clientY)/tall/2,-1,1)})
    let n=0;on(hit,'click',()=>play(['tap','cute','wave','dance','munch','trick'][n++%6]))
  }
  // Standing marmots take exactly the room of their body; the wider canvas (hearts, "啊!") overflows it.
  function layout(){
    if(follow)return;const w=tall*1.05,h=tall*1.12,edge=mode==='corner'?'position:fixed;right:18px;bottom:14px;z-index:2147483000':'position:relative;margin:0 auto'
    css(box,`${edge};width:${w}px;height:${h}px;pointer-events:none`)
    cv.style.left=(w-side)/2+'px';cv.style.top=h-tall*.06-side/2-CENTER*Math.cos(TILT)*tall/2.1+'px'
    css(hit,'position:absolute;inset:0;width:100%;height:100%;margin:0;padding:0;border:0;background:none;border-radius:40%;cursor:pointer;pointer-events:auto;-webkit-tap-highlight-color:transparent')
  }
  layout();host.append(...nodes)

  function frame(t){
    raf=requestAnimationFrame(frame)
    if(follow&&home||t-last<Kit.interval(pet))return
    const dt=Kit.frameTime(pet,t-last);last=t;if(dt<=0)return
    if(follow)Kit.edge(pet,pet.ty/tall,Kit.facing(pet,(innerWidth-pet.tx)/tall-.78))
    Kit.advance(pet,dt,tall);picture();if(!follow)return
    const unit=tall/2.1,[tx,tz]=Kit.toes(pet)
    cv.style.transform='translate('+(pet.x-tx*unit-side/2)+'px,'+(pet.y-(CENTER*Math.cos(TILT)+tz*Math.sin(TILT))*unit-side/2)+'px)'
    dot.style.opacity=Kit.marker(pet)
    dot.style.transform=`translate(${pet.tx}px,${pet.ty}px)`
  }
  if(!still){
    if(!follow)play('dig')
    if(mode==='inline'&&typeof IntersectionObserver!=='undefined'){
      watch=new IntersectionObserver(([entry])=>{
        if(off.signal.aborted||visible===entry.isIntersecting)return
        visible=entry.isIntersecting
        if(!visible)cancelAnimationFrame(raf)
        else{last=performance.now();raf=requestAnimationFrame(frame)}
      })
      watch.observe(box)
    }
    raf=requestAnimationFrame(frame)
  }
  return {
    play,
    set(o){if(o.coat!==undefined){skin=coatOf(o.coat);Kit.dress(pet,skin)}if(o.size!==undefined)tall=sizeOf(o.size);const move=cv.style.transform;[cv,side]=place();cv.style.transform=move;layout()},
    destroy(){off.abort();watch?.disconnect();cancelAnimationFrame(raf);nodes.forEach(n=>n.remove());document.documentElement.classList.remove('marmo-on');cv.getContext('webgl2').getExtension('WEBGL_lose_context')?.loseContext()},
  }
}
const Marmo={create,coats:KEYS,modes:MODES,actions:Kit.actions}
