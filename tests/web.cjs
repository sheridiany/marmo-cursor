// node tests/web.cjs [shots dir] -> drives the playground with a real mouse
const path=require('path'),{chromium}=require('playwright-core'),dir=process.argv[2]
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--allow-file-access-from-files']});let bad=0;const check=(s,ok,x='')=>{console.log(ok?'PASS':'FAIL',s,x);if(!ok)bad++}
try{
 const p=await b.newPage({viewport:{width:1280,height:800},deviceScaleFactor:2}),errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>m.type()==='error'&&errors.push(m.text()))
 await p.goto('file://'+path.join(__dirname,'../web/play.html'));const kind=()=>p.evaluate(()=>pet.kind),wait=ms=>p.waitForTimeout(ms),settle=()=>p.waitForFunction(()=>!pet.kind,null,{timeout:9000}),shot=n=>dir&&p.screenshot({path:path.join(dir,n+'.png')})
 check('first play opens on lemon',await p.evaluate(()=>conf.style==='lemon'&&pet.coat===8&&document.querySelector('#coats button').getAttribute('aria-pressed')==='true'))
 await settle()
 await p.mouse.move(300,560);await p.mouse.move(980,600,{steps:12});await wait(900)
 check('follows the mouse',await p.evaluate(()=>Math.hypot(pet.x-980,pet.y-600)<4));await shot('follow')
 await p.mouse.dblclick(980,600);check('double click cuddles, counting exactly two presses',await kind()==='cute'&&await p.evaluate(()=>pet.clicks.length===2));await settle()
 await p.mouse.click(980,600);check('left click taps',await kind()==='tap');await settle()
 await p.mouse.click(980,600,{button:'right'});check('right click digs',await kind()==='dig');await settle()
 await p.mouse.wheel(0,120);await wait(60);check('wheel hops',await kind()==='hop');await settle();await wait(1800)
 for(let i=0;i<7;i++){await p.mouse.click(980+i%2,600);await wait(70)}
 check('seven clicks trigger the marmot scream',await kind()==='scream');await wait(500);await shot('trick');await settle()
 for(const k of await p.evaluate(()=>dock)){await p.click(`#dock [data-k=${k}]`);const got=await kind();if(got!==k)check('dock '+k,false,got)}
 check('all dock buttons',true);await p.evaluate(()=>Kit.play(pet,'startle'));await settle()
 await p.click('#cookie');await p.waitForFunction(()=>pet.kind==='munch',null,{timeout:3000});check('cookie is caught and eaten',true);await wait(700);await shot('cookie');await settle()
 for(const [pos,i] of [8,9,10,11,12,13,14,15,0,1,2,3,4,5,6,7].entries()){await p.locator('#coats button').nth(pos).click();if(!await p.waitForFunction(i=>conf.coat===i&&document.documentElement.dataset.world===String(i),i,{timeout:1500}).then(()=>1,()=>0))check('coat '+i,false)}
 check('all sixteen coats and worlds',await p.evaluate(()=>document.documentElement.dataset.world)==='7');await p.keyboard.press('2');check('number keys play moves',await kind()==='trick');await settle();await shot('coat');await p.locator('#coats button').first().click()
 await p.click('#pause');const t=await p.evaluate(()=>pet.T);await wait(200);check('pause freezes',await p.evaluate(()=>pet.T)===t);await p.click('#pause')
 await p.click('#open');await p.click('#clips [data-k=dash]');await wait(300);check('3D view opens',await p.evaluate(()=>$('sheet').open&&view.kind==='dash'&&getComputedStyle($('title')).color!=='rgb(255, 255, 255)'&&$('sheet').firstElementChild.clientWidth>800));await p.click('#close')
 const fps=await p.evaluate(()=>new Promise(r=>{const d=[];let l=performance.now(),e=l+3000,i=0;const f=t=>{d.push(t-l);l=t;Kit.aim(pet,640+400*Math.sin(t/400),600);t<e?requestAnimationFrame(f):r(d.slice(2).sort((a,b)=>a-b))};requestAnimationFrame(f)}))
 console.log('     frames',fps.length,'median ms',fps[fps.length>>1].toFixed(1),'p99 ms',fps[Math.floor(fps.length*.99)].toFixed(1));
 await p.setViewportSize({width:390,height:844});await wait(500);check('phone width has no sideways scroll',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));check('all coats are on screen',await p.evaluate(()=>[...document.querySelectorAll('#coats button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})));check('stays on screen after shrinking',await p.evaluate(()=>pet.x>0&&pet.x<innerWidth&&pet.y<innerHeight));await shot('phone')
 await p.setViewportSize({width:1280,height:800});await p.evaluate(()=>{pet.kind='';pet.c.keys=0});await p.keyboard.type('hello',{delay:80});await wait(200);check('typing makes him type',await p.evaluate(()=>pet.c.keys>.5));await wait(1500);check('and he stops again',await p.evaluate(()=>pet.c.keys<.05))
 check('no page errors',!errors.length,errors.join('|'))
}finally{await b.close()}process.exit(bad?1:0)})()
