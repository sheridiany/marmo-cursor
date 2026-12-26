// Marmo motion. Actions write a small set of named channels, every channel is
// chased by a spring, and one solver turns the result into joint matrices.
// Nothing ever snaps: interrupting an action keeps position and velocity.
(function(g){
'use strict'
const {sin,cos,atan2,acos,asin,hypot,max,min,abs,PI,exp,sqrt,pow,sign}=Math,TAU=2*PI
const {list,id}=g.Joints
const N=list.length,B=n=>list[id[n]].bind
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
const bump=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)))      // rise a..b, fall c..d
const hit=(t,at,fall=.2)=>t<at?0:exp(-(t-at)/fall)                      // impulse with decay

// ---- vectors and quaternions ------------------------------------------------
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k]
const len=a=>hypot(a[0],a[1],a[2]),norm=a=>mul(a,1/(len(a)||1)),lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const Q=[0,0,0,1]
const qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]
const euler=(x,y=0,z=0)=>{const a=sin(x/2),b=sin(y/2),c=sin(z/2),d=cos(x/2),e=cos(y/2),f=cos(z/2);return [a*e*f+d*b*c,d*b*f-a*e*c,d*e*c-a*b*f,d*e*f+a*b*c]} // YXZ
const rot=(q,v)=>{const u=[q[0],q[1],q[2]],t=mul(cross(u,v),2);return add(add(v,mul(t,q[3])),cross(u,t))}
const inv=q=>[-q[0],-q[1],-q[2],q[3]]
function between(a,b){a=norm(a);b=norm(b);const d=dot(a,b);if(d<-.9995)return [0,1,0,0];const c=cross(a,b),q=[c[0],c[1],c[2],1+d],l=hypot(...q);return q.map(x=>x/l)}
function slerp(a,b,t){let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];const s=d<0?-1:1,q=a.map((x,i)=>mix(x,b[i]*s,t)),l=hypot(...q);return q.map(x=>x/l)}

// ---- channels: rest value, spring frequency (Hz), damping ratio ---------------
const C={
  y:[0,9,.8],sq:[0,5.5,.42],sink:[0,8,.9],tumble:[0,7,.8],
  crouch:[0,6,.6],quad:[0,5.2,.78],bend:[0,5,.55],side:[0,4.6,.5],twist:[0,5,.6],sway:[0,5,.65],
  hp:[0,5.5,.55],hy:[0,5,.62],hr:[0,4.6,.5],hf:[0,5.5,.6],
  lx:[.25,7,.62],ly:[.92,7,.62],lz:[.54,7,.62],rx:[.25,7,.62],ry:[.92,7,.62],rz:[.54,7,.62],
  open:[1,15,.85],happy:[0,15,.9],doze:[0,9,1],swirl:[0,13,.9],gx:[0,13,.85],gy:[0,13,.85],wide:[0,9,.6],
  brow:[0,9,.6],tilt:[0,9,.7],mouth:[0,13,.62],grin:[0,9,.7],puff:[0,8,.5],
  perch:[0,8,.88],liftL:[0,14,.94],liftR:[0,14,.94],reachL:[0,17,1],reachR:[0,17,1],
  keyL:[0,12,.86],keyR:[0,12,.86],keys:[0,6,.82],talk:[0,6,.8],ear:[0,8,.38],tail:[0,4,.5],wag:[0,5,.6],lie:[0,4,.85],drag:[0,6,.84],slide:[0,6,.85],spin:[0,2.6,1]
}
const names=Object.keys(C)
const defaults=Object.fromEntries(names.map(n=>[n,C[n][0]])),rest=()=>({...defaults})
// Only these springs drive the secondary motion every 1/240 s. All other
// channels can keep position/velocity in registers for the whole frame.
const coupled=['y','sq','crouch','bend','side','sway','twist']
const springs=names.filter(n=>!coupled.includes(n)).map(n=>{
  const w=TAU*C[n][1];return {n,w,drag:2*C[n][2]*w}
})
function integrate(s,target,dt){
  for(const {n,w,drag} of springs){
    let x=s.c[n],v=s.v[n]
    const to=target[n]
    if(x===to&&v===0)continue
    for(let left=dt;left>0;){
      const q=min(left,1/240);left-=q
      v+=((to-x)*w*w-drag*v)*q;x+=v*q
    }
    s.c[n]=x;s.v[n]=v
  }
}

// Every animal shares the skeleton's structure; use() swaps in its joint positions and proportions.
const rig=g.MarmoRig||{pets:[{binds:list.map(j=>j.bind)}],pet:[0]},off={}
let now=-1,body,face0,peekSink
function use(k=0){
  if(k===now)return;now=k;const p=rig.pets[k];p.binds.forEach((b,i)=>list[i].bind=b)
  list.forEach(j=>{if(j.parent>=0)off[j.name]=sub(j.bind,list[j.parent].bind)})
  face0=B('Mouth')[1]-1.552 // how far the mouth sits from the first character's: hands that reach the face follow it
  body={k:1,arm:[1,1,1],hip:[.51,.46],top:2.07,out:0,toe:.50,chin:B('Mouth')[1]-.19,head:null,...p.body}
  peekSink=B('Eye1')[1]-.345
}
use(0)
const boardZ=()=>body.slide?.565:.69
const at=y=>1.22+(y-B('Chest')[1])/body.arm[1] // channel value that puts a hand at height y
// ---- actions ------------------------------------------------------------------
const lengths={tap:.52,wave:1.75,cute:2.1,scream:2.15,dig:2.7,hop:.82,munch:3.9,look:2.9,sniff:1.5,scratch:1.9,dance:2.8,yawn:2.5,type:3.4,talk:3.6,trick:2.9,sleep:6,dizzy:2.6,startle:.75}
const labels={follow:'跟随',tap:'拍爪',scream:'尖叫',dig:'钻洞',hop:'蹦跳',munch:'啃饼干',cute:'撒娇',type:'敲键盘',talk:'碎碎念',dance:'摇摆',wave:'招手',look:'放哨',scratch:'挠肚皮',sniff:'闻一闻',yawn:'打哈欠',sleep:'打盹',dizzy:'转晕',startle:'惊醒',waddle:'蹒跚',dash:'飞奔',trick:'绝活'}
const sits=['wave','cute','scream','munch','type','scratch','dance','look'] // a four-legged animal sits up when it needs its paws
const act={
  tap(c,t,o){
    // The shoulder takes the weight a beat after the palm lands.
    const h=o.hand,up=bump(t,0,.037,.044,.10),lean=bump(t,.022,.115,.185,.34)
    const push=bump(t,.073,.123,.146,.24),back=bump(t,.21,.28,.30,.42)
    const paw=h>0?'R':'L',other=h>0?'l':'r'
    // Lean around the click when there isn't enough headroom to stand over it.
    c.perch=h*(o.edge||0)*bump(t,0,.11,.197,.38)
    c['lift'+paw]=bump(t,0,.046,.19,.34)
    c['reach'+paw]=bump(t,.035,.109,.193,.321)
    c.twist-=h*(body.four?.12:body.slide?.21:.24)*lean
    c.side+=h*(body.slide?.17:.08)*lean;c.sway+=h*.035*lean
    c.bend+=(body.four?.10:body.slide?.38:.32)*lean-.07*up-.048*back
    c.crouch+=(body.four?.17:.38)*lean;c.sq+=.045*up-.058*push+.027*back
    c.hp+=.12*lean-.025*up-.042*back;c.gy=-.94*bump(t,0,.045,.226,.36)
    c.hy=h*(.23-.10*lean);c.gx=-.46*h;c.brow=.5*up-.24*lean
    c.open*=1-.97*bump(o.pressAge,.085,.126,.156,.218)
    c.ear+=.62*bump(o.pressAge,.095,.147,.16,.23)-.32*bump(t,.21,.27,.29,.39)
    c.wag+=.55*back;c.tail+=.16*bump(t,.085,.18,.21,.36)
    if(!body.four){
      c[other+'x']+=(body.slide?.31:.08)*lean
      c[other+'y']+=(body.slide?.13:.20)*lean
      c[other+'z']-=(body.slide?.21:.145)*lean
    }
  },
  wave(c,t){
    const a=bump(t,.08,.30,1.38,1.68),h=sin((t-.25)*TAU*2.6)
    c.rx=mix(c.rx,.66+.13*h,a);c.ry=mix(c.ry,1.62-.05*abs(h),a);c.rz=mix(c.rz,.30,a)
    c.side+=(-.14+.035*h)*a;c.hr+=(.15-.05*h)*a;c.crouch+=.35*bump(t,0,.07,.10,.22);c.y+=.05*abs(h)*a
    c.happy=bump(t,.5,.58,1.15,1.25);c.grin=a;c.mouth+=.34*a;c.brow+=.6*a;c.sq+=.05*a;c.wag+=.5*h*a
  },
  cute(c,t){
    const a=bump(t,.05,.30,1.70,2.05),h=sin(t*TAU*1.55)
    for(const s of 'lr'){c[s+'x']=mix(c[s+'x'],.37,a);c[s+'y']=mix(c[s+'y'],at(1.47+face0),a);c[s+'z']=mix(c[s+'z'],.56,a)}
    c.happy=bump(t,.16,.26,1.72,1.84);c.side+=.13*h*a;c.sway+=.06*h*a;c.hr+=-.17*h*a;c.twist+=.14*h*a;c.puff+=.45*a
    c.crouch+=.4*bump(t,0,.09,.14,.3)+.12*abs(h)*a;c.y+=.045*abs(cos(t*TAU*1.55))*a;c.grin=a;c.wag+=1.1*sin(t*TAU*3.1)*a;c.brow+=.5*a
  },
  scream(c,t){ // stare, inhale, AAAAH, then as if nothing happened
    const i=bump(t,.04,.27,.32,.38),a=bump(t,.30,.37,1.24,1.41),z=sin(t*TAU*6.5)*a
    c.bend+=-.12*i-.18*a;c.sq+=-.13*i+.19*a+.028*z;c.crouch+=.55*i;c.hp+=.12*i-.31*a+.02*z;c.hr+=.045*z;c.side+=.012*z
    for(const [s,d] of [['l',-1],['r',1]]){c[s+'x']+=.10*i+.50*a+.03*z*d;c[s+'y']+=.10*i+.16*a;c[s+'z']+=-.10*i-.20*a}
    c.mouth+=(1.18+.18*ease((t-.40)/.16))*a+.06*z;c.wide+=.5*i+1.05*a;c.brow+=.9*i+1.4*a;c.ear+=-1.1*a+.35*z;c.tail+=.8*a;c.puff+=.75*i;c.hf+=.05*a
    const e=t-1.62;if(e>0){c.open*=1-bump(e,0,.05,.07,.13);c.open*=1-bump(e,.22,.27,.29,.35);c.hr+=.10*bump(e,.05,.2,.36,.5)}
  },
  dig(c,t){
    const look=bump(t,.0,.13,.22,.34),dig=bump(t,.20,.30,.62,.74),h=sin(t*TAU*6.5),dive=ease((t-.56)/.27)*(1-ease((t-1.55)/.09))
    c.bend+=.34*look+.55*dig+.45*bump(t,.5,.66,.8,1);c.crouch+=.4*look+.85*dig;c.hp+=.25*look+.2*dig;c.gy-=look+dig;c.brow-=.5*dig
    c.lx=mix(c.lx,.15,dig);c.rx=mix(c.rx,.15,dig)
    c.ly=mix(c.ly,.46+.18*h,dig);c.ry=mix(c.ry,.46-.18*h,dig);c.lz=mix(c.lz,.72+.1*h,dig);c.rz=mix(c.rz,.72-.1*h,dig);c.twist+=.12*h*dig
    c.y+=.30*bump(t,.50,.58,.62,.75);c.tumble+=.62*bump(t,.52,.68,.82,.95)
    c.sink=2.55*dive;c.wag+=h*dig
    if(t>1.05){ // peek, then pop out
      const peek=bump(t,1.12,1.24,1.52,1.58),pop=bump(t,1.60,1.68,1.72,1.92)
      c.sink=mix(c.sink,peekSink,peek);c.hy+=.62*sin((t-1.18)*TAU*2.3)*peek;c.gx+=sin((t-1.18)*TAU*2.3)*peek;c.wide+=.35*peek;c.ear-=.5*peek
      c.y+=.36*pop;c.sq+=.20*pop-.22*hit(t,1.95,.10);c.crouch+=.55*hit(t,1.95,.10)
      const joy=bump(t,1.62,1.74,2.2,2.5)
      for(const [s,d] of [['l',-1],['r',1]]){c[s+'x']=mix(c[s+'x'],.62,joy);c[s+'y']=mix(c[s+'y'],1.62,joy);c[s+'z']=mix(c[s+'z'],.24,joy)}
      c.mouth+=.8*joy;c.happy=bump(t,1.72,1.8,2.25,2.35);c.grin=joy
    }
  },
  hop(c,t,o){
    const p=bump(t,0,.10,.13,.20),u=clamp((t-.16)/.36),f=4*u*(1-u)
    c.crouch+=.95*p;c.sq+=-.17*p+.18*bump(t,.15,.2,.27,.4)-.22*hit(t,.52,.08);c.crouch+=.75*hit(t,.52,.09)
    c.y+=.66*f*(o.jump??1);c.bend+=.16*p-.10*f;c.hp+=-.14*f;c.ear+=-.9*f;c.tail+=.8*f
    for(const [s,d] of [['l',-1],['r',1]]){c[s+'x']+=.34*f;c[s+'y']+=.50*f-.12*p;c[s+'z']-=.12*f}
    c.happy=bump(t,.18,.24,.44,.52);c.mouth+=.6*f;c.brow+=.6*f
  },
  munch(c,t){
    const a=bump(t,.025,.31,3.35,3.7),stop=bump(t,1.62,1.70,2.25,2.33),b=a*(1-stop),h=sin(t*TAU*6.2)
    for(const s of 'lr'){c[s+'x']=mix(c[s+'x'],body.four?.236:.175,a);c[s+'y']=mix(c[s+'y'],at(mix(body.four?1.29:1.35,1.24,stop)+face0)+.018*h*b,a);c[s+'z']=mix(c[s+'z'],.70,a)}
    const nibble=bump(t,.21,.36,3.21,3.42)*(1-stop)
    c.gy-=.72*a*(1-stop);c.hf+=.022*h*nibble
    c.hp+=.10*a+.045*h*b-.08*stop;c.mouth+=b*(.13+.12*h);c.puff+=a*(.55+.35*sin(t*TAU*3.1)*(1-stop))+.25*stop;c.ear+=.16*h*b
    c.hy+=stop*mix(-.55,.5,ease((t-1.92)/.14));c.gx+=stop*mix(-1,1,ease((t-1.88)/.10));c.wide+=.4*stop;c.crouch+=.18*a;c.brow+=.45*stop
    c.happy=bump(t,2.6,2.7,3.2,3.3)+bump(t,.75,.85,1.35,1.45);c.sq+=.012*h*b
    const g=t-3.42;if(g>0){c.hp-=.16*bump(g,0,.09,.12,.25);c.sq+=.06*bump(g,0,.1,.13,.25)}
  },
  look(c,t){ // sentry: tall on tiptoe, scan one way, then the other
    const a=bump(t,0,.24,2.45,2.8),d=ease((t-.30)/.16)*-1+ease((t-1.02)/.18)*2-ease((t-1.95)/.2)
    c.sq+=.13*a;c.y+=.03*a;c.crouch-=.25*a;c.bend-=.06*a;c.hy+=.68*d*a;c.twist+=.24*d*a;c.gx+=1.0*d*a;c.hr+=-.07*d*a;c.hp-=.07*a;c.ear-=.45*a;c.wide+=.22*a
  },
  sniff(c,t){const a=bump(t,0,.2,1.2,1.45),h=sin(t*TAU*7);c.hp+=-.20*a+.04*h*a;c.hf+=(.07+.02*h)*a;c.puff+=.22*h*a;c.hy+=.28*sin(t*TAU*.75)*a;c.ear+=.2*h*a;c.brow+=.4*a;c.gy+=.5*a},
  scratch(c,t){
    const a=bump(t,.05,.28,1.5,1.8),h=sin(t*TAU*5)
    c.rx=mix(c.rx,.26,a);c.ry=mix(c.ry,.66+.075*h,a);c.rz=mix(c.rz,.62,a);c.ly=mix(c.ly,.80,a);c.lx=mix(c.lx,.38,a);c.lz=mix(c.lz,.38,a)
    c.bend+=-.13*a;c.side+=.10*a+.012*h*a;c.hr+=-.15*a;c.hp+=-.09*a;c.happy=bump(t,.45,.55,1.35,1.45);c.mouth+=.13*a;c.sq+=.012*h*a;c.wag+=.6*h*a
  },
  dance(c,t){
    const a=bump(t,0,.2,2.45,2.75),p=t*TAU*1.72,h=sin(p),k=abs(cos(p))
    c.side+=.20*h*a;c.sway+=.13*h*a;c.twist+=.30*h*a;c.hr-=.22*h*a;c.crouch+=.42*(1-k)*a;c.y+=.10*k*a;c.sq+=.05*(k-.5)*a;c.wag+=1.4*h*a
    c.lx=mix(c.lx,.44,a);c.rx=mix(c.rx,.44,a);c.ly=mix(c.ly,1.12+.34*h,a);c.ry=mix(c.ry,1.12-.34*h,a);c.lz=mix(c.lz,.42,a);c.rz=mix(c.rz,.42,a)
    c.happy=a>.5?1:0;c.mouth+=.42*a;c.grin=a
  },
  yawn(c,t){
    const a=bump(t,.15,.75,1.45,1.9);c.mouth+=1.12*a;c.doze=bump(t,.3,.6,1.7,2.1);c.hp-=.26*a;c.sq+=.09*a;c.bend-=.10*a;c.ear+=.6*a
    c.ry=mix(c.ry,at(1.54+face0),a);c.rx=mix(c.rx,.14,a);c.rz=mix(c.rz,.80,a);c.lx+=.25*a;c.ly+=.52*a;c.lz-=.2*a;c.open=mix(c.open,.55,ease((t-1.8)/.3));c.brow+=.6*a
  },
  sleep(c,t){
    const a=ease(t/.7),b=sin(t*TAU*.33);c.lie=a;c.quad=body.four?1:a;c.doze=ease((t-.12)/.3);c.hp+=-.10*a+.025*b;c.hr+=.13*a;c.sq+=.022*b*a;c.ear+=.45*a;c.tail-=.3*a;c.ear+=.33*bump(t%5.8,3.1,3.17,3.19,3.36)*a;c.mouth+=.07*max(0,b)*a;c.puff+=.12*b*a
  },
  dizzy(c,t){
    const a=bump(t,0,.12,2.0,2.4),p=t*TAU*1.05
    c.swirl=bump(t,.02,.08,2.05,2.15);c.side+=.19*sin(p)*a;c.bend+=.15*cos(p)*a;c.hr+=.27*sin(p-.8)*a;c.hp+=.14*cos(p-.8)*a;c.sway+=.07*sin(p)*a;c.crouch+=.3*a
    c.lx+=.30*a;c.rx+=.30*a;c.ly+=(.02+.12*sin(p))*a;c.ry+=(.02-.12*sin(p))*a;c.lz-=.18*a;c.rz-=.18*a;c.mouth+=.24*a;c.ear+=.5*a;c.brow-=.4*a
    if(t>2.1)c.hy+=.45*sin((t-2.1)*TAU*5)*bump(t,2.1,2.16,2.4,2.55)
  },
  trick(c,t){ // what only this animal does
    if(body.slide){ // hop, flop on the belly, two turns, back up
      const a=bump(t,.28,.42,2.10,2.35);c.crouch+=.8*bump(t,0,.12,.16,.26);c.y+=.42*bump(t,.16,.30,.32,.44)+.22*bump(t,2.12,2.24,2.28,2.44);c.quad=a;c.slide=a
      c.spin=2*TAU*ease((t-.42)/1.55);c.happy=bump(t,.5,.6,1.9,2.05);c.mouth+=.55*a;c.grin=a;c.hp-=.2*a;c.sq-=.16*hit(t,.46,.10)
    }else if(body.four){ // turn round, bow, wiggle, look back
      const a=bump(t,.05,.45,2.2,2.6),h=sin(t*TAU*3.1);c.spin=2.8*a;c.sway+=.10*h*a;c.twist+=.34*h*a;c.side+=.13*h*a;c.wag+=2.2*h*a;c.bend+=.16*a;c.y+=.035*abs(h)*a
      c.hy-=1.35*bump(t,.7,.95,1.9,2.15);c.hr+=.16*h*a;c.happy=bump(t,1.05,1.15,1.75,1.85);c.ear+=.25*h*a;c.mouth+=.3*a
    }
  },
  type(){},talk(){}, // posed in targets(), because real input can start them at any time
  startle(c,t){
    c.open*=1-.76*bump(t,.19,.235,.25,.325)
    c.hr+=.11*bump(t,.12,.28,.32,.56);c.ear+=.64*bump(t,.24,.32,.39,.57)
    const a=bump(t,0,.05,.32,.6);c.y+=.36*bump(t,.0,.09,.12,.28);c.sq+=.18*a-.12*hit(t,.3,.08);c.wide+=1.2*a;c.brow+=1.4*a;c.ear-=1.2*a;c.lx+=.28*a;c.rx+=.28*a;c.ly+=.36*a;c.ry+=.36*a;c.mouth+=.4*a}
}
// Each close-miked call has its own 50 ms amplitude envelope. The same
// action clock drives playback and jaw motion, including the silent gaps.
const voiceLevels={"marmot-wave":[7,53,88,100,91,46,33,11,14,17,16,12,3,0],"marmot-cute":[21,82,82,29,8,99,100,45,29,18,8,0],"marmot-call":[7,9,12,16,30,42,58,60,69,72,39,71,89,86,91,94,100,78,28,20,29,43,55,38,2,0,0],"marmot-dig":[39,94,100,65,97,57,59,73,35,1,0],"penguin-wave":[5,10,53,47,100,53,24,3,1,0],"penguin-cute":[22,44,71,92,66,13,8,30,51,59,88,100,79,35,2,1,0],"penguin-call":[9,18,30,29,45,42,44,38,11,10,19,20,15,11,6,4,2,2,16,33,18,20,28,24,21,21,20,39,80,90,89,62,71,100,97,74,38,9,0,0],"penguin-dig":[24,100,73,88,60,47,46,43,59,37,2,0],"corgi-wave":[1,34,41,31,39,41,100,81,65,65,53,35,12,1,0],"corgi-cute":[5,50,100,57,42,34,26,25,19,8,1,0],"corgi-call":[5,76,87,45,8,4,1,1,15,75,98,60,11,4,2,2,1,20,52,100,65,8,2,1,0],"corgi-dig":[15,75,100,82,93,85,72,61,47,47,31,18,8,2,0]}
const voices={wave:['wave',.24],cute:['cute',.32],dig:['dig',1.64],scream:['call',.30],trick:['call',.28]}
function cueName(o){return rig.pets[o.pet].key+'-'+voices[o.kind][0]}
function voicePose(c,o){
  const cue=voices[o.kind]
  if(!cue)return
  const levels=voiceLevels[cueName(o)],pos=(o.t-cue[1]+.03)*20
  if(!levels||pos<0||pos>=levels.length-1)return
  const n=Math.floor(pos),v=mix(levels[n],levels[n+1],pos-n)/100
  if(o.kind==='scream')c.mouth*=.66+.38*v
  else if(o.kind==='trick')c.mouth=c.mouth*.48+.50*v
  else c.mouth=c.mouth*.55+.32*v
  c.puff+=.08*v;c.brow+=.10*v
}
// Target channels for this instant.
function targets(o){
  use(o.pet)
  const c=rest(),{T}=o,go=o.go,b=sin(T*TAU*.36),keys=o.kind==='type'||!o.kind&&(o.typing||T<o.until)
  if(body.rest)[c.lx,c.ly,c.lz]=[c.rx,c.ry,c.rz]=body.rest
  if(body.four){c.quad=go<.3&&(keys||sits.includes(o.kind))?0:1;if(!c.quad){c.sq-=.105;c.crouch+=.60;c.bend+=.05}}
  c.sq+=.013*b;c.ly+=.012*b;c.ry+=.012*b;c.hp+=.012*sin(T*TAU*.36-.7);c.hr+=.022*sin(T*.9);c.sway+=.012*sin(T*.73);c.wag+=.14*sin(T*1.9)
  // A glance leads the slower head turn. Keep sleep free of random head turns.
  if(o.kind!=='sleep'){
    c.gx+=o.gx;c.gy+=o.gy;c.hy+=o.gx*.20;c.hp-=o.gy*.07
    if(!o.kind&&!keys&&!o.talking&&o.pointer){
      const attention=1-go
      c.gx+=o.trackX*attention;c.gy+=o.trackY*attention
      c.hy+=.17*o.trackX*attention;c.hp-=.09*o.trackY*attention
      c.brow+=.32*hypot(o.trackX,o.trackY)*attention
    }
  }
  // waddle: hips roll over the planted foot. dash: a rolling bound
  const w=body.four?0:go*(1-o.run),r=go*o.run,p=o.phase,h=sin(p)
  c.side+=.21*h*w;c.sway+=.085*h*w;c.hr-=.13*h*w;c.twist+=.16*cos(p)*w;c.y+=.05*abs(cos(p))*w;c.bend+=.10*w;c.wag+=.7*h*w
  c.lx+=.20*w;c.rx+=.20*w;c.lz+=(-.10-.13*cos(p))*w;c.rz+=(-.10+.13*cos(p))*w;c.ly-=.06*w;c.ry-=.06*w
  c.quad=max(c.quad,o.run)
  if(body.slide){c.slide=o.run;c.y+=.26*sin(PI*clamp(o.run))*go;c.bend+=.06*sin(p*.5)*r;c.side+=.10*sin(p*.31)*r;c.hp+=(-.18+.05*sin(p*.5))*r;c.brow+=.5*r;c.grin=r;c.mouth+=.3*r}
  else{c.y+=(.10+.12*sin(p))*r;c.bend+=.34*cos(p)*r;c.hp+=-.09*cos(p-.6)*r;c.sq+=.045*sin(p-.5)*r;c.ear+=(.75+.35*cos(p))*r;c.tail+=(.15+.25*sin(p-.9))*r;c.brow+=.3*r}
  if(o.kind&&act[o.kind])act[o.kind](c,o.t,o)
  if(body.four){c.y+=.025*abs(cos(p))*go*(1-o.run);c.twist+=.055*sin(p)*go*(1-o.run)}
  if(body.slide&&o.kind==='sleep'){c.lie=c.quad=0;c.hp=.24+.04*b;c.hr=.10;c.side+=.05*sin(T*.8)} // penguins nod off standing
  const typing=keys,talking=o.kind==='talk'||!o.kind&&o.talking
  if(typing && go<.15){
    // Live presses have independent impacts. The gallery has no input source.
    const p=TAU*3.65*T+.48*sin(T*8),age=T-o.keyAt
    const live=!o.kind&&Number.isFinite(age)
    const beat=live?o.keySide*bump(age,0,.038,.072,.155):sin(p)
    c.keys=1;c.hp+=.16;c.gy=-.82;c.bend+=.055;c.hr+=.045*beat;c.brow+=.32
    c.lx=c.rx=.245+.04*sin(5*T);c.lz=c.rz=.70
    c.ly=1.05+.15*beat;c.ry=1.05-.15*beat
    c.keyL=ease((-.08-beat)/.71);c.keyR=ease((beat-.08)/.71)
    c.ear+=.18*(live?beat:cos(p));c.sq+=.018*(live?-abs(beat):cos(2*p));c.wag+=.32*sin(T*6)
  }
  if(talking){
    // Uneven syllables with a short breath at the end of each phrase.
    // The OS exposes a device-active flag only. Alternate speaking and listening
    // without pretending to measure sound, amplitude or real speech.
    const phrase=(o.voiceAge||0)%5.3,listen=o.kind?0:bump(phrase,2.8,3.09,4.92,5.28)
    const nod=bump(phrase,3.26,3.49,3.53,3.8)+.46*bump(phrase,3.7,3.93,3.96,4.25)
    const breath=ease((sin(T*2.7+.6*sin(T*1.8))+.95)*4)
    const pulse=.5+.5*sin(26*T+1.2*sin(7*T)+.32*sin(13*T))
    c.talk=1-listen;c.mouth=c.talk*breath*(.19+1.05*pulse)*(.88+.12*cos(9*T))
    c.brow+=mix(.46*sin(6*T),.35,listen)
    c.hp+=mix(.07*sin(8*T)-.05,.135*nod-.055,listen)
    c.hr+=mix(.085*sin(3*T),body.slide?.15:-.09,listen);c.puff+=.17*pulse*c.talk
    if(!typing && go<.15){
      const a=c.talk*(.5+.5*sin(4*T))
      c.rx+=.27*a;c.ry+=.29*a;c.rz+=.10*a;c.twist+=.13*sin(4*T)*c.talk;c.ear+=.22*sin(8*T)*c.talk-.18*nod
    }
  }
  // Small secondary motions have different rhythms from the main stride.
  if(body.four){
    const wag=sin(T*TAU*2.35+.4*sin(T*3))
    c.wag+=(.52+.35*go)*wag*(1-c.lie)
    c.ear+=.15*sin(p-.55)*go
  }else if(body.slide){
    c.side+=.065*h*w;c.hr-=.045*h*w
    c.lx+=.055*w*cos(p-.45);c.rx-=.055*w*cos(p-.45)
  }
  voicePose(c,o)
  if(o.blink>0)c.open*=1-o.blink
  return c
}

// ---- solver: channels -> joints -------------------------------------------------
const L=n=>len(off[n])
const matrices=new Float32Array(60*16)
function solve(c,o,record=true){
  use(o.pet);if(c.spin)o={...o,yaw:o.yaw+c.spin}
  const P=new Array(N),R=new Array(N).fill(Q),S=new Array(N).fill(null)
  const put=(n,p,q,s)=>{const i=id[n];P[i]=p;R[i]=q;if(s!==undefined)S[i]=typeof s==='number'?[s,s,s]:s}
  const child=(n,q,s)=>{const i=id[n],k=list[i].parent;put(n,add(P[k],rot(R[k],off[n])),q||R[k],s)}
  const quad=clamp(c.quad,-.05,1.08),lie=c.lie,phase=o.phase,go=o.go,run=clamp(quad)*(1-clamp(lie)),w=go*(1-run),r=go*run
  // pelvis and spine, in body space (feet on y=0, facing +Z)
  const four=body.four,sl=clamp(c.slide||0),hb=B('Hips'),pitch=quad*(1.18+(body.pitch||0))+.34*sl+lie*(four?.02:.34)
  const hq=euler(pitch+c.bend*.35,c.twist*.3,-c.side*.45)
  const hp=[c.sway,mix(hb[1]-.17*body.k*c.crouch,mix(...body.hip,lie),quad),mix(-.05*c.crouch-.10*c.bend,body.back??-.46*body.k,quad)]
  if(sl)hp[1]=mix(hp[1],body.hip[0]*.98,sl)
  put('Hips',hp,hq)
  const sq=qm(euler(c.bend*.35-.10*quad,c.twist*.35,-c.side*.35),hq);child('Spine',sq)
  const cq=qm(euler(c.bend*.35-.16*quad-.05*lie,c.twist*.35,-c.side*.35),sq);child('Chest',cq)
  child('Belly',sq);P[id.Belly]=add(P[id.Belly],rot(sq,[o.jx*.8,o.jy,o.jz*.5]))
  // the head keeps its own balance and only partly follows the trunk
  const headBase=qm(euler(0,c.twist*.5,-c.side*.35),euler(c.bend*.35+quad*.10+lie*.10,0,0))
  const nq=qm(headBase,euler(c.hp-(body.head?.34*quad*(1-lie):0),c.hy,c.hr)),neck=qm(slerp(headBase,cq,mix(1,.60,quad)),Q)
  put('Head',add(add(P[id.Chest],rot(neck,off.Head)),add(rot(headBase,[0,.0,c.hf]),[0,0,.10*lie])),nq)
  // asleep: the chin rests on the ground, whatever the trunk does
  P[id.Head][1]=mix(P[id.Head][1],B('Head')[1]-body.chin+.03*c.sq,clamp(lie))
  if(body.head)P[id.Head][1]+=max(0,B('Head')[1]-body.chin+.07-P[id.Head][1])*clamp(quad)*(1-clamp(lie)) // a big head never ploughs the ground
  if(sl){const h=P[id.Head];h[1]=mix(h[1],B('Head')[1]-body.chin+.09,sl*.85);h[2]+=.17*sl}
  const eyes=clamp(c.open),happy=clamp(c.happy),doze=clamp(c.doze),swirl=clamp(c.swirl),closed=max(happy,doze,swirl)
  const wide=1+.22*c.wide,shut=max(.07,eyes*(1-ease(closed*1.4)))
  const arc=max(happy,doze)
  for(const s of [-1,1]){
    child('Eye'+s,nq,closed>.8?0:[wide,wide*shut,1]);const e=id['Eye'+s];P[e]=add(P[e],rot(nq,[c.gx*.026,c.gy*.022,0]))
    const a=ease((arc-.45)/.45);child('Happy'+s,nq,a<.02?0:[a,(doze>happy?-1:1)*a,a]);if(doze>happy){const i=id['Happy'+s];P[i]=add(P[i],rot(nq,[s*.012,-.01,.035]))}
    const k=ease((swirl-.4)/.5);child('Swirl'+s,qm(nq,euler(0,0,-o.T*7*s)),k<.02?0:k)
    child('Brow'+s,qm(nq,euler(0,0,s*c.tilt*.3)));const b=id['Brow'+s];P[b]=add(P[b],rot(nq,[0,c.brow*.05,0]))
    child('Cheek'+s,nq,1+.13*c.puff);const k2=id['Cheek'+s];P[k2]=add(P[k2],rot(nq,[s*.035*c.puff+o.jx*.25,o.jy*.35,0]))
    child('Ear'+s,qm(nq,euler(.25*c.ear,0,-s*.42*c.ear+o.jx*1.2)))
  }
  const m=max(0,c.mouth);child('Mouth',nq,m<.035?0:[min(1.38,.55+m*.52)*(1+.15*c.grin),m,min(1,.5+m*.5)])
  // limbs
  function limb(up,low,end,target,pole,endQ,parentQ,stretch){
    const a=P[id[up]],l1=L(low),l2=L(end);let d=sub(target,a),D=len(d)||1e-4;const reach=(l1+l2)*.998
    let k=1;if(D>reach){k=min(stretch,D/reach);if(D>reach*k){d=mul(d,reach*k/D);D=reach*k}}
    const A=l1*k,Z=l2*k,u=norm(d),x=clamp((A*A+D*D-Z*Z)/(2*D),-A,A),h=sqrt(max(0,A*A-x*x))
    let v=sub(pole,mul(u,dot(pole,u)));v=norm(len(v)<1e-3?[0,0,1]:v)
    const e=add(a,add(mul(u,x),mul(v,h))),t=add(a,d)
    const q1=qm(between(rot(parentQ,off[low]),sub(e,a)),parentQ),q2=qm(between(rot(q1,off[end]),sub(t,e)),q1)
    R[id[up]]=q1;put(low,e,q2);put(end,t,endQ||q2)
  }
  for(const s of [-1,1]){
    const k=s<0?'l':'r'
    child('Arm'+s,cq)
    // hands live in chest space while upright, on the ground while running
    const cb=B('Chest'),air=add(P[id.Chest],rot(slerp(cq,headBase,.25),[s*c[k+'x']*body.arm[0],(c[k+'y']-1.22)*body.arm[1],(c[k+'z']-.03)*body.arm[2]]))
    // on all fours: diagonal pairs at a trot, front pair then back pair at a run
    const run2=clamp(o.run),stride=four?mix(.42,1,run2):1,f=four?phase+(s>0?mix(PI,.7,run2):0)+1.0:phase+(s>0?.85:0)+1.0
    const gx=s*mix(four?body.reach[0]:.27,.47,lie),ground=[gx,.135+max(0,sin(f))*.24*body.k*r*stride,four?body.reach[1]+.10*lie-.26*cos(f)*r*stride:(mix(.52,.80,lie)-.30*cos(f)*r)*body.k]
    if(sl){ground[0]=mix(ground[0],s*.66,sl);ground[1]=mix(ground[1],.40+.09*sin(phase+s),sl);ground[2]=mix(ground[2],-.06,sl)}
    if(body.head){ // hands slide around the big head instead of sinking into it
      const [hc,hr]=body.head,l=rot(inv(nq),sub(air,P[id.Head])),v=sub(l,sub(hc,B('Head'))),n=hypot(v[0]/hr[0],v[1]/hr[1],v[2]/hr[2])
      if(n<1){const w=mul(v,1/max(n,.2)-1),u=rot(nq,w);air[0]+=u[0];air[1]+=u[1];air[2]+=u[2]}
    }
    let target=lerp(air,ground,ease(quad))
    if(c.keys>.001){
      // Aim the pads at the two moving caps in keyboard coordinates. Undo
      // squash first so chest motion cannot pull the wrists through the keys.
      const press=clamp(s<0?c.keyL:c.keyR),scale=sqrt(1+c.sq)
      const keyY=.208+.092-.012-.039*press,palm=four?.092:body.slide?.074:.09
      const pos=[s*.26*scale,(keyY+palm+.147*(1-press))/(1+c.sq),(boardZ()+.08)*scale]
      target=lerp(target,pos,clamp(c.keys))
    }
    const raised=clamp(s>0?c.liftR:c.liftL),reach=clamp(s>0?c.reachR:c.reachL)
    if(four)target[2]-=.10*clamp(s>0?c.liftL:c.liftR)
    if(raised||reach){
      // Independent targets keep the palm above the renderer's clipping plane.
      const up=four?[s*.30,.34,.45]:body.slide?[s*.57,.58,.54]:[s*.34,.58,.65]
      const pad=four?[s*.28,.131,.743]:body.slide?[s*.31,.102,.75]:[s*.26,.113,.83]
      const edge=abs(c.perch)
      const overhead=ease((edge-.53)/.47)
      pad[1]+=.32*edge-.12*overhead
      pad[0]-=s*.115*overhead;pad[2]+=(four?.39:.37)*overhead
      target=lerp(lerp(target,up,raised),pad,reach)
    }
    const q=qm(between(rot(cq,off['Hand'+s]),sub(target,P[id['Arm'+s]])),cq)
    limb('Arm'+s,'Fore'+s,'Hand'+s,target,lerp([s*.85,-.65,-.25],[s*.35,.1,-1],quad),quad>.5?slerp(q,euler(-.35+.6*max(0,sin(f))*r,0,0),ease(quad*2-1)):null,cq,(1.4+.83*abs(c.perch)*reach)/body.arm[1])
    child('Leg'+s,hq)
    const fb=B('Foot'+s),wp=phase+(s>0?0:PI),lift=max(0,sin(wp)),gp=four?phase+(s>0?mix(0,.6,run2):mix(PI,0,run2))+mix(1,-1.15,run2):phase+(s>0?.65:0)-1.15
    const walk=[fb[0]*s*s,fb[1]+.15*body.k*lift*w,fb[2]-.17*body.k*cos(wp)*w],bound=[fb[0]*1.08,fb[1]+.22*body.k*max(0,sin(gp))*r,(-.42-.27*r-.50*cos(gp)*r+.16*lie)*body.k]
    if(four){bound[0]=s*body.stand[0];bound[1]=fb[1]+.18*body.k*max(0,sin(gp))*r*stride;bound[2]=body.stand[1]-.30*cos(gp)*r*stride-.10*lie}
    if(sl){bound[0]=mix(bound[0],s*.21,sl);bound[1]=mix(bound[1],.24+.05*sin(phase*1.7+s),sl);bound[2]=mix(bound[2],-.86*body.k-.24,sl)}
    const foot=lerp(walk,bound,ease(quad))
    if(c.drag>.001){
      const step=o.dragPhase+(s>0?0:PI)
      foot[1]+=.125*max(0,sin(step))*c.drag
      foot[2]-=.145*cos(step)*c.drag
    }
    limb('Leg'+s,'Shin'+s,'Foot'+s,foot,[s*.45,.15,1],euler(.45*lift*w+.75*max(0,sin(gp))*r+.35*clamp((c.y-.15)*2)*(1-r)+1.25*sl,s*(.10+.12*w),0),hq,four?2.4:1.45)
  }
  // tail hangs off the pelvis but keeps level with the ground, each link lags
  let tq=qm(euler(.30*(1-clamp(quad))-.05+.42*c.tail+c.bend*.25+o.tp*.5-.12*lie,-.45*(1-clamp(quad))-(body.tail?1.55*lie:0)+c.wag*.24+c.twist*.3+o.ty*.4,-c.side*.3),euler(quad*.08))
  if(body.tail)tq=qm(tq,euler(-.95*lie))
  child('Tail0',tq);for(let i=1;i<4;i++){tq=qm(tq,euler((body.tail?-.30*lie:0)+.10*c.tail+o.tp*(.18+.10*i)+.03*sin(o.T*2.2-i),c.wag*(.13+.05*i)+o.ty*(.16+.10*i),0));child('Tail'+i,tq)}
  // tumble turns the whole body around its middle
  if(abs(c.tumble)>1e-4){const q=euler(c.tumble),v=[0,.62,.12];for(let i=2;i<=id.Tail3;i++){P[i]=add(v,rot(q,sub(P[i],v)));R[i]=qm(q,R[i])}}
  const sy=1+c.sq,sx=1/sqrt(max(.4,sy)),yaw=euler(0,o.yaw)
  P[id.World]=[0,0,0];P[id.Root]=[0,c.y-c.sink,0];R[id.Root]=yaw;S[id.Root]=[sx,sy,sx]
  // body space -> world, through yaw and the volume preserving squash
  const cy=cos(o.yaw),ny=sin(o.yaw)
  const angle=c.perch*1.36,ca=cos(angle),sa=sin(angle)
  matrices.fill(0)
  for(let i=0;i<N;i++){
    const body=i>=2&&i<=id.Tail3,p=P[i]||[0,0,0],q=R[i],s=S[i]||[1,1,1],[x,y,z,ww]=q,j=i*16,b=list[i].bind
    if(!P[i]&&!body&&i>1){matrices[j+15]=1;continue}
    const m0=[(1-2*(y*y+z*z))*s[0],2*(x*y+z*ww)*s[0],2*(x*z-y*ww)*s[0],2*(x*y-z*ww)*s[1],(1-2*(x*x+z*z))*s[1],2*(y*z+x*ww)*s[1],2*(x*z+y*ww)*s[2],2*(y*z-x*ww)*s[2],(1-2*(x*x+y*y))*s[2]]
    const t=[p[0]-m0[0]*b[0]-m0[3]*b[1]-m0[6]*b[2],p[1]-m0[1]*b[0]-m0[4]*b[1]-m0[7]*b[2],p[2]-m0[2]*b[0]-m0[5]*b[1]-m0[8]*b[2]]
    for(let k=0;k<4;k++){
      let X=k<3?m0[k*3]:t[0],Y=k<3?m0[k*3+1]:t[1],Z=k<3?m0[k*3+2]:t[2]
      if(body){X*=sx;Y*=sy;Z*=sx;const a=cy*X+ny*Z;Z=-ny*X+cy*Z;X=a;if(k===3)Y+=c.y-c.sink
        if(abs(angle)>.001){
          const pivot=k===3?.72:0,x=X*ca+(Y-pivot)*sa
          Y=(Y-pivot)*ca-X*sa+pivot*(1+.43*abs(sa));X=x
        }
      }
      matrices[j+k*4]=X;matrices[j+k*4+1]=Y;matrices[j+k*4+2]=Z
    }
    matrices[j+15]=1
  }
  if(record)out={P,R,S}
  effects(o,c);out=null
  if(!record)return
  const local=()=>list.map((j,i)=>{
    if(i===id.Root)return {p:P[i],q:R[i],s:S[i]}
    const k=j.parent,flat=k<=id.Root,q=flat?Q:inv(R[k]);return {p:flat?P[i]:rot(q,sub(P[i],P[k])),q:qm(q,R[i]),s:(S[i]||[1,1,1]).map(v=>max(1e-4,v))}})
  return {P,R,S,local}
}

// ---- props: closed form of the action clock, always facing the camera ------------
const face=[-.29,0,0]
let out=null
function prop(n,p,s,z=0,q){
  if(out){const i=id[n],k=s<.012?1e-4:s;out.P[i]=p;out.R[i]=q||qm(euler(face[0]),euler(0,0,z));out.S[i]=typeof k==='number'?[k,k,k]:k}
  const j=id[n]*16;if(!(n in id))return
  if(s<.012){matrices.fill(0,j,j+15);matrices[j+15]=1;return}
  const [x,y,k,w]=q||qm(euler(face[0]),euler(0,0,z)),a=typeof s==='number'?[s,s,s]:s
  matrices.set([(1-2*(y*y+k*k))*a[0],2*(x*y+k*w)*a[0],2*(x*k-y*w)*a[0],0,2*(x*y-k*w)*a[1],(1-2*(x*x+k*k))*a[1],2*(y*k+x*w)*a[1],0,2*(x*k+y*w)*a[2],2*(y*k-x*w)*a[2],(1-2*(x*x+y*y))*a[2],0,...p,1],j)
}
const pop=(t,a,b)=>{const x=(t-a)/.2;return t<a||t>b?0:(x<1?1+2.2*pow(x-1,3)+1.2*pow(x-1,2):1)*(1-ease((t-b+.16)/.16))}
function jointPoint(name){
  const i=id[name],j=i*16,q=list[i].bind,m=matrices
  return [0,1,2].map(k=>m[j+k]*q[0]+m[j+4+k]*q[1]+m[j+8+k]*q[2]+m[j+12+k])
}
// Return the pad in the same ground-projected coordinates as toes(), after solving.
function padPoint(hand){
  const [x,y,z]=jointPoint('Hand'+hand)
  return [x-hand*(body.four?.035:.048),z+((body.four?.040:.071)-y*cos(.29))/sin(.29)]
}
function handMid(){const a=id['Hand-1'],b=id.Hand1,f=(i,k)=>{const j=i*16,q=list[i].bind;return matrices[j+k]*q[0]+matrices[j+4+k]*q[1]+matrices[j+8+k]*q[2]+matrices[j+12+k]};return [0,1,2].map(k=>(f(a,k)+f(b,k))/2)}
function effects(o,c){
  const k=o.kind,t=o.t,cy=cos(o.yaw),sy=sin(o.yaw)
  // solve() has already zeroed hidden matrices. Only GLB export needs local transforms.
  const none=n=>{if(out)prop(n,[0,0,0],0)}
  if(c.talk>.012)prop('Speech',[-.83-.044*c.mouth,.95+.04*sin(o.T*8),.28],c.talk*(.48+.56*c.mouth),PI)
  else none('Speech')
  if(c.keys>.012){
    const p=[sy*boardZ(),.208-.12*(1-c.keys),cy*boardZ()],q=euler(.17,o.yaw)
    prop('Keyboard',p,c.keys,0,q)
    for(const h of [-1,1]){
      const depth=.039*clamp(h<0?c.keyL:c.keyR)*c.keys
      prop('Key'+h,add(p,rot(q,[0,-depth,0])),c.keys,0,q)
    }
  }else {none('Keyboard');none('Key1');none('Key-1')}
  if(k==='munch'){
    const pause=bump(t,1.62,1.70,2.25,2.33),bite=bump(t,.21,.41,3.25,3.45)*(1-pause)
    const hand=add(handMid(),[sy*.11,body.slide?.005:.035,cy*.11])
    const lip=add(jointPoint('Mouth'),[sy*.118,-.086-.016*sin(t*TAU*6.2),cy*.118])
    const amount=(body.four?1.16:1)-.17*ease((t-.82)/.2)-.13*ease((t-1.35)/.18)-.20*ease((t-2.66)/.25)
    prop('Snack',lerp(hand,lip,.68*bite),pop(t,.055,3.41)*amount,0,qm(euler(0,o.yaw),euler(-.12,0,.12*sin(6*t))))
  }else none('Snack')
  if(k==='dig'){
    const s=ease((t-.22)/.3)*(1-ease((t-2.28)/.3)),w=1+.03*sin(t*50)*bump(t,.85,.95,1.08,1.15);prop('Hole',[0,.0,0],[max(.001,s*w),max(.001,s*(2-w)),max(.001,s*w)],0,Q)
  }else none('Hole')
  for(let i=0;i<6;i++){
    let done=false
    if(k==='dig'){
      for(const [t0,pw] of [[.28+i*.055,1],[1.62+(i%3)*.015,1.35]]){
        const u=t-t0;if(u<0||u>.62)continue
        const a=i*2.4+o.seed+(pw>1?.8:0),v=(.75+.35*sin(i*5.1))*pw,y=.1+2.7*pw*u-6.2*u*u;if(y<-.02)continue
        prop('Dirt'+i,[cos(a)*(.45+v*u),y,.2+sin(a)*(.3+v*u)],(.75+.35*cos(i*3))*(1-ease((u-.4)/.22)),i+u*9);done=true
      }
    }else if(o.run>.6&&o.go>.5){ // kicked up behind the heels
      const u=((o.T*2.1+i/6)%1),a=o.yaw+PI+sin(i*7.3+floorf(o.T*2.1+i/6)*3.1)*.7;prop('Dirt'+i,[sin(a)*(.55+.9*u),.08+1.15*u*(1-u),cos(a)*(.55+.9*u)],.62*(1-u)*min(1,u*8),i+u*5);done=true
    }
    if(!done)none('Dirt'+i)
  }
  for(let i=0;i<3;i++){
    if(k==='sleep'&&t>1){const u=((t-1)*.38+i/3)%1;prop('Zed'+i,[.50+.38*u+.07*sin(u*9+i),1.28+.6*(body.top-2.07)+.95*u,.3],(.42+.62*u)*min(1,u*7)*(1-ease((u-.8)/.2)),.16*sin(u*8+i))}else none('Zed'+i)
    if(k==='dizzy'){const a=t*TAU*.85+i*TAU/3,s=pop(t,.05+i*.05,2.2);prop('Star'+i,[cos(a)*.62,body.top+.27+.06*sin(t*6+i),sin(a)*.42],s*(.9+.14*sin(a)),t*3+i)}
    else none('Star'+i)
    const u=((o.pressAge??t)-.12)/.21,h=c.reachR>c.reachL?1:-1
    if(k==='tap'&&u>0&&u<.84){
      const [x,z]=padPoint(h),a=(i-1)*.78-.34+1.36*abs(c.perch),r=.22+.18*ease(u)
      // Keep a nonzero stroke width even on the smallest cursor. Otherwise
      // the silhouette pass breaks a fading stroke into white speckles.
      const length=sin(PI*sqrt(u/.84))
      prop('Tick'+i,[x-h*cos(a)*r,sin(a)*r+.28,z+.28*cos(.29)/sin(.29)],[.45+.70*length,.84,.84],-h*a)
    }else none('Tick'+i)
  }
  for(let i=0;i<2;i++){if(k==='cute'){const u=clamp((t-.32-i*.42)/1.15);prop('Heart'+i,[(i?.92+body.out:-.90-body.out)+.09*sin(u*8+i*2),1.62+.8*(body.top-2.07)+.78*u,.25],u<=0||u>=1?0:(.9-.2*i)*min(1,u*7)*(1-ease((u-.72)/.28)),(i?-.2:.2)+.14*sin(u*9))}else none('Heart'+i)}
  if(k==='scream'){const s=pop(t,.33,1.42),z=sin(t*TAU*16)*.018;prop('Shout',[.93+body.out*1.3+z,body.top+.11-z,.25],[s*(1+.05*sin(t*30)),s,s],-.10+z)}
  else if(k==='startle')prop('Shout',[0,0,0],0)
  else none('Shout')
}
const floorf=Math.floor

// ---- live character ---------------------------------------------------------------
function create(x=0,y=0,coat=0){
  const v={};for(const n of names)v[n]=0
  return {trackX:0,trackY:0,voiceAge:0,dragPhase:0,keyAt:-Infinity,keySide:1,x,y,tx:x,ty:y,vx:0,vy:0,T:0,c:rest(),v,kind:'',t:0,hand:1,bias:1,held:false,pressAge:0,side:1,contact:0,seed:0,phase:0,go:0,run:0,yaw:-.32,yv:0,heading:0,speed:0,idle:0,next:3.2,blinkAt:1.6,blink:0,gx:0,gy:0,gaze:1,jx:0,jy:0,jz:0,jvx:0,jvy:0,jvz:0,tp:0,ty2:0,tv:0,tw:0,ax:0,az:0,ly:0,clicks:[],turns:[],coat,sounds:[],glued:false,naps:true,last:'',until:0,pet:rig.pet[coat]}
}
function dress(s,coat){
  // Keep the pointer and momentum, but don't transfer a slide, dive or spin
  // to an animal with a different resting pose.
  if(s.pet!==rig.pet[coat]){
    s.held=false;s.contact=0;s.pet=rig.pet[coat];s.kind='';s.t=0;s.idle=0;s.c=rest()
    s.c.quad=rig.pets[s.pet].body?.four?1:s.run
    for(const n of names)s.v[n]=0
    s.clicks=[];s.sounds=[];s.turns=[];s.shake=0;s.shakeEdge=s.tx
  }
  s.coat=coat
}
// Only actual primary pointer presses may hold the pose. Animation previews remain one-shots.
function down(s,button=0,side=1){
  if(button!==0){play(s,button===2?'dig':'wave');return}
  s.side=side
  play(s,'tap')
  s.held=s.kind==='tap'
}
function up(s){
  if(s.held && s.kind==='tap' && s.c.drag>.12){s.unload=s.T;s.load=s.c.drag}
  s.held=false
}
// Once facing inward, require a little extra space before turning back.
function facing(s,margin){return margin<0?-1:margin<.15?s.side:1}
// Capture the release even over a child control. Never take pointer capture or
// prevent default: links, text selection and drag & drop belong to the page.
function releases(s,signal){
  const on=(target,type,fn,capture=true)=>target.addEventListener(type,fn,{capture,passive:true,signal})
  const release=()=>up(s)
  on(window,'pointerup',e=>{if(e.button===0&&e.isPrimary!==false)release()})
  on(window,'pointercancel',release)
  // These two events do not bubble. Capturing them would also observe
  // a child losing focus or a pointer crossing an element inside the page.
  on(window,'blur',release,false)
  on(document,'visibilitychange',release)
  on(document.documentElement,'pointerleave',release,false)
  on(window,'pointermove',e=>{if(s.held&&e.pointerType==='mouse'&&!(e.buttons&1))release()})
}
function marker(s){return 1-.96*s.contact}
function edge(s,clearance,side=1){
  s.pointer=true
  if(s.kind!=='tap')s.side=side
  const head=s.pet===1?1.02:.88
  const t=clamp((head-clearance)/(head-.14),0,1.12)
  s.edge=t+.085*sin(PI*min(1,t))
}
function wheelDelta(e){return hypot(e.deltaY,e.deltaX)*(e.deltaMode===1?22:e.deltaMode===2?100:1)}
function wheel(s,delta){
  if(s.held||['dig','scream','trick'].includes(s.kind)||s.T-(s.lastWheel??-2)<.78)return
  s.lastWheel=s.T;play(s,'hop');s.jump=.45+.55*clamp(abs(delta)/100)
}
function play(s,kind){
  if(kind==='follow'){s.held=false;s.kind='';s.idle=0;return}
  if(kind!=="double"&&!act[kind])return
  if(kind==="double"||kind==="tap"){
    s.clicks=s.clicks.filter(t=>s.T-t<1.7);s.clicks.push(s.T);s.hand=s.side
    if(['scream','trick','dig'].includes(s.kind))return
    if(s.clicks.length>=7){s.clicks=[];kind="trick"}else kind=kind==="double"?"cute":"tap" // poke him too much and he snaps
  }
  if(kind==='trick'&&rig.pets[s.pet].key==='marmot')kind='scream'
  s.jump=1;s.held=false;s.pressAge=0;s.kind=kind;s.t=0;s.idle=0;s.seed=s.T*7;s.cued=false
}
// Browser dblclick follows two pointerdowns. Both presses have already been counted.
function doubleClick(s){
  if(!['scream','trick','dig'].includes(s.kind)){play(s,'cute');s.auto=false}
}
function aim(s,x,y){
  if(x===s.tx&&y===s.ty)return
  // Measure the pointer's travel from the last extreme. A chasing pet's
  // smoothed velocity can be nearly zero just when the pointer reverses.
  if(s.shakeEdge===undefined)s.shakeEdge=s.tx
  const dx=x-s.shakeEdge
  s.tx=x;s.ty=y
  if(s.held){s.idle=0;s.shakeEdge=x;s.turns=[];return}
  if(sign(dx)===s.shake)s.shakeEdge=x
  else if(abs(dx)>=48){
    s.shake=sign(dx);s.shakeEdge=x
    s.turns=s.turns.filter(t=>s.T-t<1.15)
    s.turns.push(s.T)
    if(s.turns.length>=8&&s.kind!=='dizzy'){
      s.turns=[];s.run=0;play(s,'dizzy')
    }
  }
  s.idle=0
  if(['look','sniff','scratch','munch','yawn'].includes(s.kind)&&s.auto){s.kind='';s.auto=false}
  if(s.kind==='sleep'){play(s,'startle')}
}
function advance(s,dt,h){
  dt=clamp(dt,0,.1);if(!dt)return s
  const px=s.x,py=s.y
  s.T+=dt;s.t+=dt;s.idle+=dt
  s.voiceAge=s.talking?s.voiceAge+dt:0
  s.bias=mix(s.bias??s.side,s.side,1-exp(-dt*14))
  if(s.kind==='tap'){
    s.pressAge+=dt
    if(s.held){s.t=min(s.t,.181);s.idle=0}
  }
  if(s.glued||(s.kind==='tap'&&s.t>=.128&&s.t<=.21)){
    s.x=s.tx;s.y=s.ty;s.vx=s.vy=0
  }else{ // playground: chase the pointer with a critically damped run-up
    const w=s.kind==='tap'&&s.t<.21?47:11,k=dt*w,e=1/(1+k+.48*k*k+.235*k*k*k)
    for(const [p,q,v] of [['x','tx','vx'],['y','ty','vy']]){const d=s[p]-s[q],t=(s[v]+w*d)*dt;s[v]=(s[v]-w*t)*e;s[p]=s[q]+(d+t)*e}
  }
  const ux=(s.x-px)/dt/h,uy=(s.y-py)/dt/h,f=1-exp(-dt*16),wx=s.wx||0,wy=s.wy||0
  s.wx=mix(wx,ux,f);s.wy=mix(wy,uy,f);s.speed=hypot(s.wx,s.wy)
  if(s.speed>.25)s.heading=atan2(s.wx,s.wy)
  if(s.pointer){
    const fade=exp(-dt*7)
    s.trackX=clamp(s.trackX*fade+(s.x-px)*4.5/h,-.85,.85)
    s.trackY=clamp(s.trackY*fade-(s.y-py)*4/h,-.74,.74)
  }
  if(s.kind&&s.t>=lengths[s.kind]&&s.kind!=='sleep'){const k=s.kind;s.kind='';s.t=0;if(k==='yawn'&&s.auto&&s.naps)play(s,'sleep');else s.auto=false}
  // two gaits with hysteresis; actions in place win over feet
  const busy=s.kind==='tap'||['dig','scream','trick','dizzy','cute','startle','dance'].includes(s.kind),moving=s.speed>(s.go>.3?.22:.45)&&!busy
  // Preserve the last heading while braking instead of turning on the spot.
  if(!moving&&s.go>.66&&!s.kind){s.brakeAt=s.T;s.brakeSpeed=s.run;s.faceUntil=s.T+.18}
  const dash=moving&&s.speed>(s.run>.5?2.0:3.6)
  if(moving&&['wave','look','munch'].includes(s.kind)&&s.speed>3.6&&s.t>.1)s.kind=''
  s.go=mix(s.go,moving?1:0,1-exp(-dt*(moving?20:11)));s.run=mix(s.run,dash?1:0,1-exp(-dt*(dash?22:9)));if(s.run<.002)s.run=0
  s.phase+=dt*mix(9+min(6,s.speed*2.2),14+min(9,s.speed*.7),s.run)*(moving||s.go>.05?1:0)
  if(moving)s.faceUntil=s.T+.16
  const want=s.kind==='tap'?-s.hand*(s.pet===0?.96:s.pet===1?1:1.05):moving||(!s.kind&&s.T<s.faceUntil)?s.heading:s.kind==='sleep'?-.95:s.kind==='dig'?-.12:s.pointer?-.57*s.side:-.30
  const yf=TAU*(s.kind==='tap'?5.6:moving?2.5:1.7);let left=dt;while(left>0){const q=min(left,1/240);left-=q;const e=atan2(sin(want-s.yaw),cos(want-s.yaw));s.yv+=(e*yf*yf-2*.74*yf*s.yv)*q;s.yaw+=s.yv*q}
  // idle life
  if(s.T>s.blinkAt){const u=(s.T-s.blinkAt)/.15;s.blink=u<1?sin(PI*u):0;if(u>=1)s.blinkAt=s.T+(random()<.2?.12:1.6+random()*3)}
  if(s.T>s.gaze && s.kind!=='sleep'){s.gaze=s.T+.7+random()*2.2;const q=random();s.gx=q<.5?0:(random()*2-1)*.9;s.gy=q<.5?0:(random()*2-1)*.6}
  if(moving){s.gx=mix(s.gx,0,f);s.gy=mix(s.gy,0,f)}
  if(s.kind==='tap')s.auto=false
  if(s.typing||s.talking||s.T<s.until){
    s.idle=0
    if(s.auto||s.kind==='sleep'){s.kind='';s.auto=false}
  }
  if(!s.kind&&!moving&&s.idle>s.next){
    const pool=s.pet===1?['sniff','scratch','munch','sniff','look']:s.pet===0?['look','dance','munch','scratch','sniff']:['look','munch','sniff','scratch','look','dance']
    let k=s.naps&&s.idle>24?'yawn':pool[floorf(random()*pool.length)%pool.length]
    if(k===s.last)k=k==='sniff'?'look':'sniff'
    const i=s.idle;play(s,k);s.last=k;s.auto=true;s.idle=i;s.next=i+lengths[k]+1.6+random()*3.2
  }
  if(s.idle<.1)s.next=2.6+random()*2
  if(!s.cued && voices[s.kind] && s.t>=voices[s.kind][1]){
    s.cued=true;s.sounds.push(cueName(s))
  }
  const target=targets(s)
  if(!moving&&!s.kind&&s.brakeAt!==undefined){
    const t=s.T-s.brakeAt,r=.4+.6*s.brakeSpeed
    const stop=bump(t,0,.065,.086,.19)*r,rebound=bump(t,.10,.21,.22,.34)*r
    target.crouch+=.52*stop;target.sq+=-.095*stop+.039*rebound
    target.hp+=.113*stop-.056*rebound;target.ear+=.52*(stop-rebound)
    target.tail+=.38*bump(t,.04,.12,.16,.31)*r
  }
  if(moving)s.brakeAt=undefined
  if(s.kind==='tap'&&s.held){
    const load=ease((s.pressAge-.13)/.12)*ease((s.speed-.12)/1.7)
    s.dragPhase+=min(hypot(ux,uy)*11,17)*dt*load
    target.drag=load
    target.hr+=.075*clamp(s.wx,-1,1);target.tail+=.18*clamp(s.wy,-1,1)
    target.gx+=.58*s.trackX;target.gy+=.38*s.trackY
    target.sway+=.044*load*sin(s.dragPhase);target.brow-=.36*load
    target.sq-=.023*load;target.ear+=.28*load
  }else if(s.kind==='tap'&&s.unload!==undefined){
    const spring=s.load*bump(s.T-s.unload,0,.085,.10,.24)
    target.sq+=.043*spring;target.hp-=.085*spring;target.ear-=.38*spring
  }
  // Resolve completed turns before applying spring force. Otherwise two full
  // turns generate an enormous backwards impulse on the first idle frame.
  if(!target.spin&&abs(s.c.spin)>PI)s.c.spin-=TAU*Math.round(s.c.spin/TAU)
  // acceleration, seen from the body, pushes on trunk, belly and tail
  const ax=clamp((s.wx-wx)/dt,-45,45),ay=clamp((s.wy-wy)/dt,-45,45),cy=cos(s.yaw),sy=sin(s.yaw),fwd=ax*sy+ay*cy,lat=ax*cy-ay*sy
  const inertia=s.kind==='tap'?.12:1
  target.bend+=inertia*clamp(fwd*.016,-.35,.35);target.side+=inertia*clamp(lat*.014,-.3,.3)
  integrate(s,target,dt)
  left=dt
  while(left>0){
    const q=min(left,1/240);left-=q
    for(const n of coupled){const [,hz,z]=C[n],w=TAU*hz;s.v[n]+=((target[n]-s.c[n])*w*w-2*z*w*s.v[n])*q;s.c[n]+=s.v[n]*q}
    const J=(x,v,force,w,z)=>{s[v]+=(force-s[x]*w*w-2*z*w*s[v])*q;s[x]+=s[v]*q}
    const vy=s.v.y+s.v.sq*1.5-s.v.crouch*.17,ay2=clamp((vy-s.ly)/q,-60,60);s.ly=vy
    J('jx','jvx',-lat*.10-s.v.side*1.1-s.v.sway*2,TAU*3.6,.24);J('jy','jvy',-ay2*.35,TAU*3.8,.26);J('jz','jvz',-fwd*.08-s.v.bend*.7,TAU*3.6,.26)
    J('tp','tv',-ay2*.55+s.v.bend*3-fwd*.25,TAU*2.6,.28);J('ty2','tw',-s.yv*9-s.v.twist*4,TAU*2.4,.3)
  }
  s.jx=clamp(s.jx,-.07,.07);s.jy=clamp(s.jy,-.07,.07);s.jz=clamp(s.jz,-.07,.07);s.tp=clamp(s.tp,-.7,.7);s.ty2=clamp(s.ty2,-.8,.8)
  return s
}
let rnd=12345;const random=()=>{rnd=(rnd*1103515245+12345)&0x7fffffff;return rnd/0x7fffffff}
function draw(s,record=true){
  const result=solve(s.c,{hand:s.hand,pressAge:s.pressAge,pet:s.pet,T:s.T,t:s.t,kind:s.kind,phase:s.phase,dragPhase:s.dragPhase,go:s.go,run:s.run,yaw:s.yaw,seed:s.seed||0,jx:s.jx,jy:s.jy,jz:s.jz,tp:s.tp,ty:s.ty2},record)
  const reach=max(s.c.reachR,s.c.reachL)
  s.contact=ease((reach-.52)/.45)
  if(reach>.001||s.c.liftL>.001||s.c.liftR>.001)s.pad=padPoint(s.c.reachR>s.c.reachL?1:-1)
  return result
}
// The anchor transfers from the feet to the projected pad as the fingers land.
function toes(s){
  use(s.pet)
  const r=body.four?body.toe:mix(body.toe,.98*body.k,clamp(s.c.quad))
  let x=sin(s.yaw)*r,z=cos(s.yaw)*r
  if(s.pointer){
    x-=.20*s.bias*(1-s.go)
    // Keep the character visible without decoupling the paw from the cursor.
    z-=6.9*(s.edge||0)
  }
  if(s.pad){
    const blend=clamp(max(s.c.reachR,s.c.reachL)+.15*max(s.c.liftL,s.c.liftR))
    x=mix(x,s.pad[0],blend);z=mix(z,s.pad[1],max(s.contact,clamp(max(s.c.reachR,s.c.reachL))))
  }
  return [x,z]
}

// ---- recorded clips: gallery, icons, film and GLB all sample the same simulation ----
const cache={}
function clip(kind,pet=0){
  const key=pet+kind;if(cache[key])return cache[key]
  const keep=rnd;rnd=777
  const s=create();s.pet=pet;s.glued=true;s.naps=false;s.blinkAt=99;s.gaze=99
  const loco=kind==='waddle'||kind==='dash',v=kind==='dash'?6:1.1,dur=kind==='follow'?4:loco?1.6:lengths[kind],frames=[]
  const run=(n,on)=>{for(let i=0;i<n;i++){s.next=1e9;if(loco){s.tx+=0;s.ty+=v*100/120}advance(s,1/120,100);if(on&&i%2===1)frames.push({pet,c:{...s.c},T:s.T,t:s.t,pressAge:s.pressAge,kind:s.kind,phase:s.phase,dragPhase:s.dragPhase,go:s.go,run:s.run,seed:s.seed,jx:s.jx,jy:s.jy,jz:s.jz,tp:s.tp,ty:s.ty2})}}
  run(loco?160:kind==='sleep'?0:60,false);if(!loco&&kind!=='follow'){play(s,kind);s.auto=false}
  run(Math.round(dur*120),true);if(!loco&&kind!=='follow'&&kind!=='sleep')run(30,true)
  rnd=keep;return cache[key]=frames
}
function sample(kind,u,yaw=-.3,coat=0){const f=clip(kind,rig.pet[coat]);return solve(f[min(f.length-1,floorf(clamp(u)*f.length))].c,{...f[min(f.length-1,floorf(clamp(u)*f.length))],yaw})}
// Ground shadow in world units: x, z, radii, strength. Shrinks as he leaves the floor.
function shade(o,c){
  use(o.pet)
  const q=clamp(c.quad),h=clamp(1-c.y*.75,.35,1),k=clamp(1-c.sink*1.2),a=abs(sin(o.yaw)),b=abs(cos(o.yaw))
  const press=clamp(max(c.reachL,c.reachR)),lean=.12*q+.17*press
  return [.065+sin(o.yaw)*lean,.10+cos(o.yaw)*lean,(.70+.42*q*a+.09*press)*h*mix(1,body.k,.45),(.25+.13*q*b+.06*press)*h*mix(1,body.k,.45),(.29+.07*press)*h*k*(1-ease(abs(c.perch)*2.4))]
}
let pet
function desktop(x,y,dt,h,action,reset,naps,typing=false,talking=false,coat=0,held=false,side=1,scroll=100,clearance=2,keyPulse=false){
  if(!pet||reset){pet=create(x,y,coat);pet.glued=true}
  if(pet.coat!==coat)dress(pet,coat)
  if(!side)side=pet.side
  if(typing&&keyPulse)strike(pet)
  pet.typing=typing;pet.talking=talking
  pet.naps=naps!==false;edge(pet,clearance,side)
  aim(pet,x,y)
  if(action==='tap')down(pet,0,side)
  else if(action==='scroll')wheel(pet,scroll)
  else if(action)play(pet,action)
  if(!held)up(pet)
  advance(pet,dt,h);draw(pet,false)
  const [tx,tz]=toes(pet);return [pet.kind||'follow',tx,tz,pet.sounds.shift()||'',pet.idle,pet.contact]
}
// One JavaScriptCore call per tick. Keep the desktop() return format for
// embedders and tests, but send native numbers in one contiguous buffer.
const stats=new Float64Array(10)
function nativeStep(...args){
  const [k,x,z,sound,idle,contact]=desktop(...args)
  stats[0]=x;stats[1]=z;stats[2]=idle;stats[3]=contact;stats[4]=pet.t
  stats.set(shade(pet,pet.c),5)
  return sound?k+'|'+sound:k
}
function strike(s){
  if(s.T-s.keyAt<.05)return
  s.keyAt=s.T;s.keySide=-s.keySide
}
const press=s=>{strike(s);s.until=s.T+.85}
// The website presents the marmots first. Keep mesh indices and saved IDs stable.
const firstCoat=max(0,rig.keys?.indexOf('lemon')??0)
const styleOrder=rig.pet.map((_,i)=>(firstCoat+i)%rig.pet.length)
function preference(conf){
  const i=rig.keys.indexOf(conf.style)
  return i>=0?i:conf.coat===9?4:conf.coat>=0&&conf.coat<8?8+conf.coat:firstCoat
}
// Only the website and playground opt in. The Mac runtime has no DOM.
// Re-read the latest value on restore, including a page from the back/forward cache.
function watchStyle(apply){
  const sync=()=>{
    let saved
    try{saved=JSON.parse(localStorage.marmo)}catch{return}
    const i=rig.keys.indexOf(saved?.style)
    if(i>=0)apply(i,saved)
  }
  addEventListener('storage',e=>{if(e.key==='marmo')sync()})
  addEventListener('pageshow',sync)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
}
// Throttle only settled animation. Events still get the very next display tick.
function interval(s){
  if(s.held || s.idle<.8 || s.speed>.025 || s.go>.01 || s.typing || s.talking || s.T<s.until)return 0
  if(s.kind==='sleep'&&s.t>1.4)return 62
  if(s.kind || s.blink || s.blinkAt-s.T<.08 || s.gaze-s.T<.06)return 0
  return 39
}
function frameTime(s,ms){
  // Don't charge the last skipped sleep frames to a brand new tap.
  if(s.idle<.05 && ms>48)return 1/60
  return min(.1,ms/1000)
}
g.Kit={frameTime,facing,interval,stats,nativeStep,edge,jointPoint,down,up,wheel,wheelDelta,marker,releases,styleOrder,preference,watchStyle,dress,press,shadow:()=>shade(pet,pet.c),shade,list,id,matrices,lengths,labels,names,create,play,doubleClick,aim,advance,draw,toes,clip,sample,solve,desktop,clamp,mix,ease,actions:Object.keys(act),actionsOf:coat=>Object.keys(act).filter(k=>k!=='trick'||rig.pets[rig.pet[coat]].key!=='marmot'),label:(k,coat=0)=>rig.pets[rig.pet[coat]].words?.[k]||labels[k]}
})(globalThis)
