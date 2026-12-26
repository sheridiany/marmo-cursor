// node scripts/movie.cjs dist/Marmo.mp4  -> scripted pointer, real follow logic, 60 fps with sound
const path=require('path'),cp=require('child_process'),{once}=require('events'),{chromium}=require('playwright-core'),root=path.join(__dirname,'..'),out=path.resolve(process.argv[2]||path.join(root,'dist/Marmo.mp4'))
;(async()=>{const b=await chromium.launch({channel:'chrome'}),tmp=out+'.silent.mp4',ff=cp.spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','60','-c:v','mjpeg','-i','pipe:0','-pix_fmt','yuv420p','-c:v','libx264','-crf','16','-preset','fast',tmp],{stdio:['pipe','inherit','inherit']}),cues=[]
try{
 const p=await b.newPage();p.on('pageerror',e=>console.error(String(e)));await p.goto('file://'+path.join(root,'web/play.html'))
 await p.waitForFunction(()=>typeof draw==='function');await p.evaluate(()=>Pets.need(0))
 const total=await p.evaluate(()=>{
  const W=1280,H=720,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{alpha:false}),s=Kit.create(200,420),tall=205,unit=tall/2.1,cue=[]
  window.requestAnimationFrame=()=>0;s.glued=true
  // time, x, y : pointer keys; then actions
  const K=[[0,300,560],[2.9,300,560],[4.6,560,585],[5.0,560,585],[5.55,1030,470],[6.0,1030,470],[6.55,330,610],[6.9,300,600],[7.3,640,590],[30,640,590]]
  const A=[[.15,'dig'],[7.75,'tap'],[7.93,'tap'],[8.11,'tap'],[8.29,'tap'],[8.47,'tap'],[8.65,'tap'],[8.83,'tap'],[11.2,'munch'],[15.15,'cute'],[17.4,'yawn'],[19.3,'sleep']]
  const at=t=>{let i=1;while(K[i][0]<t)i++;const a=K[i-1],q=K[i],u=Kit.ease((t-a[0])/(q[0]-a[0]));return [Kit.mix(a[1],q[1],u),Kit.mix(a[2],q[2],u)]}
  let t=0,ai=0
  window.step=()=>{
   t+=1/60;const [x,y]=at(t);Kit.aim(s,x,y);while(A[ai]&&A[ai][0]<=t){Kit.play(s,A[ai++][1]);s.auto=false}
   s.next=1e9;Kit.advance(s,1/60,tall*.95);Kit.draw(s);for(const n of s.sounds.splice(0))cue.push([t,n])
   const [tx,tz]=Kit.toes(s),side=4*unit,m=draw(Kit.matrices,{size:Math.round(side*1.5),coat:0,span:4,center:1.33,tilt:.29,shadow:Kit.shade(s,s.c)})
   g.fillStyle='#ececea';g.fillRect(0,0,W,H);g.imageSmoothingQuality='high'
   g.drawImage(m,x-tx*unit-side/2,y-(1.33*Math.cos(.29)+tz*Math.sin(.29))*unit-side/2,side,side)
   g.fillStyle='#fffdf5';g.beginPath();g.arc(x,y,7.5,0,7);g.fill();g.fillStyle='#2b1a14';g.beginPath();g.arc(x,y,4.6,0,7);g.fill()
   return c.toDataURL('image/jpeg',.95).split(',')[1]}
  window.cues=()=>cue;return 21.8*60|0})
 for(let i=0;i<total;i+=20){const f=await p.evaluate(n=>Array.from({length:n},()=>step()),Math.min(20,total-i));for(const x of f)if(!ff.stdin.write(Buffer.from(x,'base64')))await once(ff.stdin,'drain')}
 cues.push(...await p.evaluate(()=>cues()))
}finally{ff.stdin.end();await once(ff,'close');await b.close()}
const inputs=cues.flatMap(([,n])=>['-i',path.join(root,'web',n+'.wav')]),f=cues.map(([t],i)=>`[${i+1}]adelay=${Math.round(t*1000)}[a${i}]`).join(';')+';'+cues.map((_,i)=>`[a${i}]`).join('')+`amix=inputs=${cues.length}:normalize=0,apad[a]`
cp.execFileSync('ffmpeg',['-loglevel','error','-y','-i',tmp,...inputs,'-filter_complex',f,'-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',out]);require('fs').unlinkSync(tmp);console.log(out,cues)
})()
