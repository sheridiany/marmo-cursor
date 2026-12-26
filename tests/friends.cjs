const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),path=require('node:path')
const base=process.argv[2]||'file://'+path.resolve(__dirname,'../site')+'/'
const animals=['penguin','corgi','redpanda']
;(async()=>{
  const b=await chromium.launch({channel:'chrome',args:['--allow-file-access-from-files']})
  try {
    const p=await b.newPage({viewport:{width:1152,height:740}}),errors=[]
    p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
    await p.goto(base+'index.html')
    assert.match(await p.title(),/Marmo 鼠标小队/)
    assert.equal(await p.locator('h1').textContent(),'给你的鼠标挑个小伙伴')
    for(const [i,key] of animals.entries()){
      await p.locator('#coats button').nth(i+8).click()
      await p.waitForFunction(i=>hero.pet===i+1&&pet.pet===i+1&&worn===i+8,i)
      for(const id of ['command','ask','code','snippet'])assert.ok((await p.textContent('#'+id)).includes(key))
      assert.ok((await p.getAttribute('#model','href')).endsWith(key+'.glb'))
      await p.click('.acts [data-k=trick]')
      assert.equal(await p.evaluate(()=>moves[act][0]),'trick')
      console.log('PASS home',key)
    }
    for(const [i,key] of animals.entries()){
      await p.setViewportSize(i===1?{width:390,height:844}:{width:1152,height:740})
      await p.goto(base+'play.html?pet='+key)
      await p.waitForFunction(i=>pet.pet===i+1&&pet.kind==='trick'&&pet.t>1.75,i)
      if(process.argv[3])await p.screenshot({path:path.join(process.argv[3],key+'.png')})
      assert.equal(await p.textContent('#dock [data-k=trick]'),['转圈滑','扭屁股','举手吓人'][i])
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&Kit.matrices.every(Number.isFinite)&&!!MarmoMeshes[pet.pet]))
      await p.click('#cookie')
      await p.waitForFunction(()=>pet.kind==='munch')
      await p.click('#open');await p.click('#clips [data-k=trick]');await p.click('#close')
      await p.locator('#coats button').first().click()
      await p.waitForFunction(()=>pet.pet===0)
      await p.locator('#coats button').nth(i+8).click()
      await p.waitForFunction(i=>pet.pet===i+1,i)
      console.log('PASS play',key)
    }
    await p.goto(base+'404.html')
    await p.setContent('<div id="test"></div>')
    await p.addScriptTag({url:base+'marmo.js'})
    await p.evaluate(keys=>{
      const actor=Marmo.create({mode:'inline',target:'#test'})
      for(const coat of keys){actor.set({coat});actor.play('trick')}
      actor.destroy()
    },animals)
    assert.deepEqual(errors,[])
    console.log('PASS embed, no page errors')
  }finally{await b.close()}
})()
