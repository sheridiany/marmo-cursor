// node tests/site.cjs [shots dir] [base url] -> the landing page with a real mouse
const path=require('path'),{chromium}=require('playwright-core'),dir=process.argv[2],base=process.argv[3]||'file://'+path.join(__dirname,'../web/')
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--allow-file-access-from-files']});let bad=0;const check=(s,ok,x='')=>{console.log(ok?'PASS':'FAIL',s,x);if(!ok)bad++}
try{
 const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2}),errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>m.type()==='error'&&errors.push(m.text()))
 const wait=ms=>p.waitForTimeout(ms),shot=(n,o={})=>dir&&p.screenshot({path:path.join(dir,n+'.png'),...o})
 await p.goto(base+'index.html');await wait(3400);await p.mouse.move(600,300);await p.mouse.move(660,760,{steps:20});await wait(700);await shot('1-hero')
 check('small one follows',await p.evaluate(()=>!home&&Math.hypot(pet.x-660,pet.y-760)<2))
 await p.mouse.click(660,760);check('click taps',await p.evaluate(()=>pet.kind)==='tap')
 const fps=await p.evaluate(()=>new Promise(r=>{const d=[];let l=performance.now(),e=l+2000;const f=t=>{d.push(t-l);l=t;t<e?requestAnimationFrame(f):r(d.slice(2).sort((a,b)=>a-b))};requestAnimationFrame(f)}));console.log('     hero median ms',fps[fps.length>>1].toFixed(1),'p99',fps[Math.floor(fps.length*.99)].toFixed(1))
 check('lemon is first and active on a fresh visit',await p.evaluate(()=>coat===8&&hero.coat===8&&pet.coat===8&&
   document.querySelector('#team button').textContent==='土拨鼠'&&document.querySelector('#installPet').selectedIndex===0&&
   ['coats','pickCoat'].every(id=>{const b=document.getElementById(id).firstElementChild;return b.title==='柠檬土拨鼠'&&b.getAttribute('aria-pressed')==='true'})&&
   document.querySelector('#command').textContent.endsWith(' -s lemon')&&document.querySelector('#code').textContent.includes('data-coat="lemon"')))
 for(const [species,start,count] of [['企鹅',0,4],['柯基',4,4],['土拨鼠',8,8]]){
   await p.locator('#team button').filter({hasText:species}).click()
   await p.waitForFunction(i=>MarmoRig.pet[coat]===MarmoRig.pet[i],start) // the model loads first
   for(let j=0;j<count;j++){
     await p.locator('#coats button:visible').nth(j).click()
     check('coat '+(start+j),await p.evaluate(()=>coat)===start+j)
   }
 }
 await p.reload();await wait(500);check('poster gives way to the live one',await p.evaluate(()=>!document.querySelector('#poster')));check('coat and stage are remembered',await p.evaluate(()=>coat===15&&document.documentElement.style.getPropertyValue('--stage')===MarmoRig.bg[15]));await p.locator('#team button').first().click();await p.locator('#coats button').first().click()
 await p.evaluate(()=>document.querySelector('#moves').scrollIntoView({behavior:'instant'}));await p.mouse.move(1400,400);await p.waitForFunction(()=>act===1,null,{timeout:12000});check('moves play one after another',true)
 for(let i=0;i<12;i++){await p.locator('.acts button').nth(i).click();if(await p.evaluate(()=>act)!==i||!await p.locator('#note').textContent())check('move '+i,false)}check('every move can be picked',true);await shot('3-moves')
 const f2=await p.evaluate(()=>new Promise(r=>{const d=[];let l=performance.now(),e=l+2000;const f=t=>{d.push(t-l);l=t;t<e?requestAnimationFrame(f):r(d.slice(2).sort((a,b)=>a-b))};requestAnimationFrame(f)}));console.log('     moves median ms',f2[f2.length>>1].toFixed(1),'p99',f2[Math.floor(f2.length*.99)].toFixed(1))
 await p.evaluate(()=>document.querySelector('#get').scrollIntoView({behavior:'instant'}));await wait(500);await shot('4-get');check('direct download visible',await p.locator('#p3 a[download]').isVisible());await p.locator('#t2').click();check('install tabs switch',await p.locator('#p2').isVisible()&&!await p.locator('#p1').isVisible());await p.keyboard.press('ArrowRight');check('install tabs work by keyboard',await p.locator('#p3').isVisible());await p.locator('#t1').click()
 await p.evaluate(()=>document.querySelector('#use').scrollIntoView({behavior:'instant'}));await wait(1500);const inner=p.frames().find(f=>f.url().includes('try.html'))
 for(const [i,m] of [[1,'corner'],[2,'inline'],[0,'follow']]){await p.locator('#pickMode button').nth(i).click();await wait(250);check('preview '+m,await inner.evaluate(()=>document.querySelectorAll('[data-marmo]').length+document.querySelector('[data-marmo]').dataset.marmo)==='1'+m)}
 await p.locator('#pickCoat [aria-label=极夜企鹅]').click();await p.locator('#u2').click();check('code matches choice',/data-coat="penguin-night" data-size="92" data-mode="follow"/.test(await p.locator('#code').textContent()));await p.locator('#u1').click()
 check('install command matches coat',await p.locator('#command').textContent()==='curl -fsSL https://marmo.oofy.si/i | sh -s penguin-night');
 check('preview strolls by itself',await inner.waitForFunction(()=>document.documentElement.classList.contains('marmo-on'),null,{timeout:4000}).then(()=>true,()=>false));await shot('8-stroll')
 const box=await p.locator('#try').boundingBox();await p.mouse.move(box.x+260,box.y+300,{steps:12});await wait(700);check('one marmot at a time',await p.evaluate(()=>home));await inner.locator('.ok').click();check('preview button works',/1/.test(await inner.locator('.ok').textContent()));await p.mouse.move(box.x+300,box.y+300,{steps:5});await wait(500);await shot('8-use')
 check('support and purchase open the product page',await p.evaluate(()=>['.author','.credit .btn'].every(s=>document.querySelector(s)?.href==='https://www.catcursor.space/')))
 check('attribution and trial open the playground',await p.evaluate(()=>['.origin a','.credit p a'].every(s=>document.querySelector(s)?.href==='https://cat-cursor-xi.vercel.app/')&&!/github|开源|代码全部公开|MIT 许可/i.test(document.documentElement.outerHTML)))
 // Separate file: documents need not share an origin. Exercise live storage events over HTTP.
 if(/^https?:/.test(base)){
   await p.locator('#pickSize button').last().click()
   await p.locator('#pickMode button').nth(1).click()
   const room=await p.context().newPage()
   await room.goto(base+'play.html?pet=penguin')
   await room.click('#coats button[aria-label="柠檬土拨鼠"]')
   await room.waitForFunction(()=>conf.style==='lemon')
   await p.bringToFront()
   await p.waitForFunction(()=>document.querySelector('#command').textContent.endsWith(' -s lemon'))
   check('cross-tab companion, command, prompt, code and preview stay in sync',await p.evaluate(()=>
     document.querySelector('#installPet').value==='8'&&['ask','code','snippet'].every(id=>document.getElementById(id).textContent.includes('lemon'))&&
     document.querySelector('#code').textContent.includes('data-size="140" data-mode="corner"')&&hero.coat===8&&pet.coat===8))
   await p.selectOption('#installPet','4')
   await room.bringToFront()
   await room.waitForFunction(()=>conf.style==='corgi')
   check('playground receives the new selection without reloading',await room.evaluate(()=>pet.coat===4))
   await room.close()
 }
 const q=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});q.on('pageerror',e=>errors.push('phone '+e));await q.goto(base+'index.html');await q.waitForTimeout(3200)
 for(const width of [320,360,390,768,820]){await q.setViewportSize({width,height:844});await q.waitForTimeout(150);check('no sideways scroll at '+width,await q.evaluate(()=>{scrollTo(50,0);const x=scrollX;scrollTo(0,0);return !x&&document.documentElement.scrollWidth<=innerWidth}))}await q.setViewportSize({width:390,height:844});if(dir){await q.screenshot({path:path.join(dir,'5-phone.png')});await q.evaluate(()=>document.querySelector('#coats').scrollIntoView({behavior:'instant'}));await q.waitForTimeout(500);await q.touchscreen.tap(120,500);await q.waitForTimeout(500);await q.screenshot({path:path.join(dir,'6-phone.png')});await q.evaluate(()=>document.querySelector('#moves').scrollIntoView({behavior:'instant'}));await q.waitForTimeout(600);await q.screenshot({path:path.join(dir,'7-phone.png')});await q.evaluate(()=>document.querySelector('#use').scrollIntoView({behavior:'instant'}));await q.waitForTimeout(1200);await q.screenshot({path:path.join(dir,'9-phone.png')})}
 check('no page errors',!errors.length,errors.join('|'))
}finally{await b.close()}process.exit(bad?1:0)})()
