// node scripts/hero.cjs -> web/hero.webp, shown on the front page until the 3D model is there
const fs=require('fs'),path=require('path'),{chromium}=require('playwright-core'),web=path.join(__dirname,'../web/')
;(async()=>{const b=await chromium.launch({channel:'chrome'});try{const p=await b.newPage()
 for(const f of ['joints','mesh','marmot','rig','view'])await p.addScriptTag({path:web+f+'.js'})
 const url=await p.evaluate(()=>{const coat=Kit.preference({}),pet=Kit.create(0,0,coat);Object.assign(pet,{glued:true,naps:false,gaze:1e9});Kit.advance(pet,.001,300);Kit.draw(pet)
  const c=document.createElement('canvas');c.width=c.height=900;c.getContext('2d').drawImage(marmotRenderer(MarmoMesh)(Kit.matrices,{size:900,span:2.75,center:1,tilt:.29,coat,shadow:Kit.shade(pet,pet.c)}),0,0);return c.toDataURL('image/webp',.86)})
 fs.writeFileSync(web+'hero.webp',Buffer.from(url.split(',')[1],'base64'));console.log('hero.webp',fs.statSync(web+'hero.webp').size)
}finally{await b.close()}})()
