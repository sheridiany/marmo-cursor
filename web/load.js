// Fetch the selected animal only. Thumbnail sheets don't need WebGL.
const Pets=(()=>{
  const script=document.currentScript,base=new URL(script.src),pending=new Map()
  const versions={}
  const file=name=>new URL(name+(versions[name]?'?v='+versions[name]:base.search),base).href
  function load(src){
    return new Promise((ok,fail)=>{
      const el=document.createElement('script')
      el.src=file(src);el.onload=ok;el.onerror=()=>fail(Error('加载失败 '+src));document.head.append(el)
    })
  }
  const atlas=new Image()
  if(script.dataset.page)atlas.src=file('coats.webp')
  function portrait(canvas,i,zoom=1){
    selection.set(canvas,i)
    function draw(){
      if(selection.get(canvas)!==i)return
      const ctx=canvas.getContext('2d'),w=canvas.width,d=w*zoom,p=(w-d)/2
      ctx.clearRect(0,0,w,w)
      ctx.drawImage(atlas,i%4*144,Math.floor(i/4)*144,144,144,p,p,d,d)
    }
    if(atlas.naturalWidth)draw()
    else atlas.addEventListener('load',draw,{once:true})
  }
  const ready=i=>!!MarmoMeshes[MarmoRig.pet[i]]
  function need(i){
    const k=MarmoRig.pet[i]
    if(ready(i))return Promise.resolve()
    if(!pending.has(k))pending.set(k,load(MarmoRig.pets[k].key+'.js').then(()=>{
      if(!marmoArrived(k)[k])throw Error('模型数据不完整')
    }).finally(()=>pending.delete(k)))
    return pending.get(k)
  }
  const selection=new WeakMap()
  let generation=0
  function choose(i,apply){
    const id=++generation,root=document.documentElement
    document.getElementById('retry-model')?.remove()
    root.removeAttribute('aria-busy')
    if(ready(i))return apply()
    root.setAttribute('aria-busy','true')
    return need(i).then(()=>{
      if(id!==generation)return
      root.removeAttribute('aria-busy');return apply()
    }).catch(err=>{
      if(id!==generation)return
      root.removeAttribute('aria-busy')
      console.warn(err)
      const retry=document.createElement('button')
      retry.id='retry-model';retry.type='button';retry.textContent='伙伴加载失败，点此重试'
      retry.style.cssText='position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#192d25;color:white;padding:12px 16px;border-radius:24px;z-index:9999'
      retry.onclick=()=>choose(i,apply);document.body.append(retry)
    })
  }
  function coat(){
    const name=script.dataset.page==='room'&&new URLSearchParams(location.search).get('pet')
    const i=MarmoRig.keys.indexOf(name==='marmot'?'lemon':name)
    if(i>=0)return i
    try{return Kit.preference(JSON.parse(localStorage.marmo))}catch{return Kit.preference({})}
  }
  const start=script.dataset.page
  const initial=coat()
  if(start)choose(initial,()=>load(start+'.js'))

  return {need,choose,portrait,ready,initial}
})()
