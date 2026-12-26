// node tests/embed.cjs -> marmo.js on a foreign page, in every mode. Run scripts/embed.cjs first.
const path=require('path'),fs=require('fs'),os=require('os'),{chromium}=require('playwright-core'),src='file://'+path.join(__dirname,'../web/marmo.js')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'embed-')),file=dir+'/page.html';let bad=0;const check=(s,ok)=>{console.log(ok?'PASS':'FAIL',s);if(!ok)bad++}
fs.writeFileSync(file,`<body><button id=b style="width:200px;height:90px" onclick="n++">b</button><input id=i style="position:absolute;top:200px;left:20px"><div id=slot></div><script>var n=0</script>`)
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--allow-file-access-from-files']});try{
 const open=async(attrs,ctx={})=>{const p=await b.newPage(ctx);p.log=[];p.on('pageerror',e=>p.log.push(String(e)));p.on('console',m=>p.log.push(m.text()));await p.goto('file://'+file);await p.evaluate(([src,a])=>new Promise(r=>{const s=document.createElement('script');Object.assign(s.dataset,a);s.src=src;s.onload=r;document.body.append(s)}),[src,attrs]);return p}
 await Promise.all([
  (async()=>{const p=await open({coat:'sky'});await p.mouse.move(300,300);await p.mouse.move(100,50,{steps:8});await p.mouse.down();await p.mouse.up();check('follow: page button still clicks',await p.evaluate(()=>n)===1)
   check('follow: arrow hidden on page, kept in inputs',await p.evaluate(()=>getComputedStyle(b).cursor==='none'&&getComputedStyle(i).cursor!=='none'));await p.locator('#i').fill('abc');check('follow: typing works',await p.inputValue('#i')==='abc')
   check('one global only',(await p.evaluate(()=>Object.keys(window).filter(k=>/armo|Kit|Joints/.test(k)))).join()==='Marmo');for(const a of await p.evaluate(()=>Marmo.actions))await p.evaluate(a=>Marmo.pet.play(a),a)
   await p.evaluate(()=>Marmo.pet.set({coat:'milk',size:130}));await p.evaluate(()=>Marmo.pet.destroy());check('destroy leaves nothing',await p.evaluate(()=>!document.querySelector('[data-marmo]')&&getComputedStyle(b).cursor!=='none'&&!document.documentElement.classList.contains('marmo-on')));check('follow: quiet console',!p.log.length)})(),
  (async()=>{const p=await open({mode:'corner',size:'140'});await p.locator('[data-marmo] button').click();check('corner: stands inside the window',await p.evaluate(()=>{const r=document.querySelector('[data-marmo]').getBoundingClientRect();return r.right<=innerWidth&&r.bottom<=innerHeight&&r.width>100}));check('corner: quiet console',!p.log.length)})(),
  (async()=>{const p=await open({mode:'inline',target:'#slot',coat:'mint'});check('inline: stands in its target',await p.evaluate(()=>!!document.querySelector('#slot [data-marmo] canvas')));check('inline: quiet console',!p.log.length)
   check('wrong options are named',await p.evaluate(()=>{const f=o=>{try{Marmo.create(o);return ''}catch(e){return e.message}};return /lemon/.test(f({coat:'red'}))&&/40 to 400/.test(f({size:'9'}))&&/follow/.test(f({mode:'x'}))&&/not found/.test(f({mode:'inline',target:'#no'}))}))})(),
  (async()=>{const p=await open({coat:'red'});check('bad attribute only warns',p.log.length===1&&/^Marmo: unknown coat/.test(p.log[0]))})(),
  (async()=>{const p=await open({},{reducedMotion:'reduce'});await p.mouse.move(100,50);check('reduced motion keeps the arrow',await p.evaluate(()=>getComputedStyle(b).cursor!=='none'))})(),
 ])
}finally{await b.close();fs.rmSync(dir,{recursive:true})}process.exit(bad?1:0)})()
