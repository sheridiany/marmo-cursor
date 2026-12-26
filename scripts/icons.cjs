// Renders the app icon, the menu bar glyph and web/icon.png from the baked model.
const path=require('path'),fs=require('fs'),os=require('os'),cp=require('child_process'),root=path.join(__dirname,'..'),{chromium}=require('playwright-core')
;(async()=>{const b=await chromium.launch({channel:'chrome'});try{
 const p=await b.newPage();for(const f of ['joints','mesh','penguin','rig','view'])await p.addScriptTag({path:path.join(root,'web',f+'.js')})
 const [icon,bar]=await p.evaluate(()=>{const d=marmotRenderer(),c=document.createElement('canvas'),g=c.getContext('2d');c.width=c.height=1024
  g.beginPath();g.roundRect(100,100,824,824,186);g.clip();const f=g.createLinearGradient(0,100,0,924);f.addColorStop(0,'#66ceb9');f.addColorStop(1,'#227e97');g.fillStyle=f;g.fillRect(0,0,1024,1024)
  g.fillStyle='#ffffff2b';for(const r of [330,470]){g.beginPath();g.arc(512,620,r,0,7);g.fill()}Kit.sample('wave',.42,-.12);g.drawImage(d(Kit.matrices,{size:2048,span:2.54,center:.93,outline:.05}),0,20,1024,1024)
  const icon=c.toDataURL();const m=document.createElement('canvas');m.width=m.height=80;Kit.sample('follow',.2,-.1);m.getContext('2d').drawImage(d(Kit.matrices,{size:320,span:1.62,center:1.08,outline:0}),0,0,80,80);return [icon,m.toDataURL()]})
 const save=(f,u)=>fs.writeFileSync(f,Buffer.from(u.split(',')[1],'base64'));save(path.join(root,'web/icon.png'),icon);save(path.join(root,'mac/menubar.png'),bar)
}finally{await b.close()}
const t=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'icon-')),'Marmo.iconset');fs.mkdirSync(t)
for(const s of [16,32,128,256,512])for(const k of [1,2])cp.execFileSync('sips',['-z',s*k,s*k,path.join(root,'web/icon.png'),'--out',path.join(t,`icon_${s}x${s}${k>1?'@2x':''}.png`)],{stdio:'ignore'})
cp.execFileSync('iconutil',['-c','icns',t,'-o',path.join(root,'mac/Marmo.icns')])})()
