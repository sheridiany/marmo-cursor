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
 await p.locator('#coats').scrollIntoViewIfNeeded();await p.evaluate(()=>document.querySelector('#coats').scrollIntoView({behavior:'instant'}));await wait(400);await p.locator('.coats button').nth(4).hover();await wait(700);await shot('2-coats')
 for(let i=1;i<8;i++){await p.locator('.coats button').nth(i).click();if(await p.evaluate(()=>coat)!==i)check('coat '+i,false)}check('all coats can be picked',true)
 await p.reload();await wait(500);check('coat is remembered',await p.evaluate(()=>coat)===7);await p.locator('.coats button').first().click()
 await p.evaluate(()=>document.querySelector('#moves').scrollIntoView({behavior:'instant'}));await wait(900);await shot('3-moves')
 const f2=await p.evaluate(()=>new Promise(r=>{const d=[];let l=performance.now(),e=l+2000;const f=t=>{d.push(t-l);l=t;t<e?requestAnimationFrame(f):r(d.slice(2).sort((a,b)=>a-b))};requestAnimationFrame(f)}));console.log('     ten live cards median ms',f2[f2.length>>1].toFixed(1),'p99',f2[Math.floor(f2.length*.99)].toFixed(1),'fallback',await p.evaluate(()=>easy))
 await p.evaluate(()=>document.querySelector('#get').scrollIntoView({behavior:'instant'}));await wait(500);await shot('4-get')
 await p.evaluate(()=>document.querySelector('#use').scrollIntoView({behavior:'instant'}));await wait(1500);const inner=p.frames().find(f=>f.url().includes('try.html'))
 for(const [i,m] of [[1,'corner'],[2,'inline'],[0,'follow']]){await p.locator('#pickMode button').nth(i).click();await wait(250);check('preview '+m,await inner.evaluate(()=>document.querySelectorAll('[data-marmo]').length+document.querySelector('[data-marmo]').dataset.marmo)==='1'+m)}
 await p.locator('#pickCoat button').nth(3).click();await p.locator('[data-out=code]').click();check('code matches choice',/data-coat="sky" data-size="92" data-mode="follow"/.test(await p.locator('#snippet').textContent()));await p.locator('[data-out=agent]').click()
 check('install command matches coat',await p.locator('#command').textContent()==='curl -fsSL https://marmo.oofy.si/i | sh -s lemon');
 const box=await p.locator('#try').boundingBox();await p.mouse.move(box.x+260,box.y+300,{steps:12});await wait(700);check('one marmot at a time',await p.evaluate(()=>home));await inner.locator('.ok').click();check('preview button works',/1/.test(await inner.locator('.ok').textContent()));await p.mouse.move(box.x+300,box.y+300,{steps:5});await wait(500);await shot('8-use')
 check('GitHub link',await p.locator('header .gh').getAttribute('href')==='https://github.com/sheridiany/marmo-cursor')
 const q=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});q.on('pageerror',e=>errors.push('phone '+e));await q.goto(base+'index.html');await q.waitForTimeout(3200)
 check('phone has no sideways scroll',await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(dir){await q.screenshot({path:path.join(dir,'5-phone.png')});await q.evaluate(()=>document.querySelector('#coats').scrollIntoView({behavior:'instant'}));await q.waitForTimeout(500);await q.touchscreen.tap(120,500);await q.waitForTimeout(500);await q.screenshot({path:path.join(dir,'6-phone.png')});await q.evaluate(()=>document.querySelector('#moves').scrollIntoView({behavior:'instant'}));await q.waitForTimeout(600);await q.screenshot({path:path.join(dir,'7-phone.png')});await q.evaluate(()=>document.querySelector('#use').scrollIntoView({behavior:'instant'}));await q.waitForTimeout(1200);await q.screenshot({path:path.join(dir,'9-phone.png')})}
 check('no page errors',!errors.length,errors.join('|'))
}finally{await b.close()}process.exit(bad?1:0)})()
