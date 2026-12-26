// Render the two live models together for social previews.
const path=require('path'),fs=require('fs'),{chromium}=require('playwright-core'),web=path.join(__dirname,'../web')
;(async()=>{
  const b=await chromium.launch({channel:'chrome',args:['--allow-file-access-from-files']})
  try{
    const p=await b.newPage()
    await p.goto('file://'+web+'/index.html')
    const pic=await p.evaluate(async()=>{
      await Promise.all([0,4,8].map(Pets.need))
      const card=document.createElement('canvas'),g=card.getContext('2d'),draw=marmotRenderer()
      card.width=1200;card.height=630
      const gradient=g.createLinearGradient(0,0,0,630)
      gradient.addColorStop(0,'#cff3de');gradient.addColorStop(1,'#fff4d5')
      g.fillStyle=gradient;g.fillRect(0,0,1200,630)
      g.fillStyle='#99dcac';g.beginPath();g.ellipse(590,760,1000,343,0,0,Math.PI*2);g.fill()
      const face=getComputedStyle(document.querySelector('h1')).fontFamily
      async function line(text,y,px){
        const font='700 '+px+'px '+face
        await document.fonts.load(font,text)
        g.font=font;g.textAlign='center';g.fillStyle='#1c2926';g.fillText(text,600,y)
      }
      await line('Marmo 鼠标小队',86,46)
      await line('给你的鼠标挑个小伙伴',198,87)
      for(const [coat,action,t,yaw,x,y] of [[0,'wave',.34,.29,280,397],[8,'follow',.2,0,600,397],[4,'follow',.35,-.52,920,397]]){
        Kit.sample(action,t,yaw,coat)
        const s=532
        g.save();g.translate(x,y+178);g.scale(1,.14);g.fillStyle='#38582330';g.beginPath();g.arc(0,0,99,0,7);g.fill();g.restore()
        g.drawImage(draw(Kit.matrices,{size:988,span:3.32,center:1,tilt:.18,coat}),x-s/2,y-s/2,s,s)
      }
      return card.toDataURL()
    })
    fs.writeFileSync(web+'/og.png',Buffer.from(pic.split(',')[1],'base64'))
  }finally{await b.close()}
})()
