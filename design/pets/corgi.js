// 柯基：黄油吐司色，绿领巾。四条短腿站着，要用手的时候才坐起来。
const {egg,join,crisp}=require('./shape.js'),features=require('../face.js'),{PI,sin,cos,abs,min,max}=Math
const o={ex:.205,ey:1.425,ew:.080,eh:.100,eye:'shine',brow:1,browSlot:12,ear:[],cy:1.285,bx:.340,blush:[.078,.050],my:1.255,mouth:.085,nose:[.068,.045,.042],tooth:0}
module.exports={key:'corgi',label:'柯基',names:['柯基'],bg:['#59b8f0'],
  //          fur     belly    scarf    paws     face     ink      keys     shine    mouth    tongue   tooth    bone     iris     dirt     hole     star     accent   heart    blush    ear
  palettes:[['f5a94a','fff6e6','28b18a','fff3e0','fff8ec','3a231a','fffaf2','ffffff','a5434f','ff8c96','fffef9','fff1d6','8a4a22','a9784f','6b4632','ffc94d','28b18a','f4766c','ff9f98','ff9fa0']],
  words:{waddle:'小跑',dash:'狂奔',dig:'刨坑',munch:'啃骨头',trick:'扭屁股'},
  body:{k:.80,arm:[.74,.70,.92],hip:[.50,.30],top:1.98,out:.10,toe:.44,chin:1.10,head:[[0,1.38,.08],[.52,.44,.50]],four:1,pitch:.22,reach:[.205,.34],stand:[.205,-.49],back:-.42},
  snack(S){S.tube('Snack',[[-.10,0,0],[.10,0,0]],.040,11);for(const x of [-1,1])for(const y of [-1,1])S.ball('Snack',[x*.125,y*.040,0],[.055,.052,.046],11)},
  build(S){
    S.bind('Hips',[0,.34,-.02]);S.bind('Spine',[0,.56,0]);S.bind('Belly',[0,.50,.12]);S.bind('Chest',[0,.82,.01]);S.bind('Head',[0,1.02,.05])
    S.blob('Hips',[0,.33,-.03],[.370,.310,.355],{k:.16});S.blob('Belly',[0,.50,.04],[.330,.28,.315],{k:.18});S.blob('Spine',[0,.63,0],[.325,.28,.31],{k:.18});S.blob('Chest',[0,.86,.02],[.315,.25,.305],{k:.12})
    S.blob('Head',[0,1.40,.05],[.485,.400,.420],{k:.10})
    for(const s of [-1,1]){
      S.bind('Cheek'+s,[s*.27,1.29,.20]);S.blob('Cheek'+s,[s*.265,1.275,.16],[.245,.190,.265],{k:.20})
      S.bind('Ear'+s,[s*.27,1.66,-.02]);S.blob('Ear'+s,[s*.345,1.845,-.02],[.158,.300,.072],{k:.06,rot:[0,s*.25,-s*.30]});S.blob('Ear'+s,[s*.285,1.69,-.01],[.150,.135,.085],{k:.08,rot:[0,s*.2,-s*.2]})
      const sh=[s*.225,.80,.09],el=[s*.355,.63,.14],wr=[s*.415,.47,.20]
      S.bind('Arm'+s,sh);S.bind('Fore'+s,el);S.bind('Hand'+s,wr);S.limb('Arm'+s,sh,el,.120,.108,{k:.07});S.limb('Fore'+s,el,wr,.108,.100,{k:.04});S.blob('Hand'+s,[s*.425,.435,.225],[.106,.098,.118],{k:.04})
      const hip=[s*.19,.25,.05],kn=[s*.21,.155,.09],an=[s*.215,.070,.12]
      S.bind('Leg'+s,hip);S.bind('Shin'+s,kn);S.bind('Foot'+s,an);S.blob('Leg'+s,[s*.20,.235,.04],[.165,.165,.190],{k:.10});S.limb('Shin'+s,kn,an,.110,.102,{k:.05});S.blob('Foot'+s,[s*.215,.085,.205],[.108,.086,.145],{k:.04})
    }
    S.blob('Head',[0,1.265,.42],[.165,.115,.150],{k:.12})
    const t=[[0,.42,-.33],[0,.45,-.40],[0,.47,-.45],[0,.49,-.49]];t.forEach((p,i)=>S.bind('Tail'+i,p));S.blob('Tail0',[0,.44,-.37],[.10,.10,.09],{k:.06});S.blob('Tail2',[0,.475,-.445],[.108,.108,.108],{k:.05})
    S.fields=(x,y,z,bone)=>{const a=abs(x),head=y>1.04||/Head|Cheek|Ear/.test(bone)
      const muzzle=join(egg(x,y,z,[0,1.225,.46],[.31,.150,.36]),egg(a,y,z,[.24,1.19,.26],[.21,.125,.30]),.08),face=join(muzzle,egg(x,y,z,[0,1.52,.36],[.066+.05*max(0,1.45-y),.42,.34]),.07)
      const belly=egg(x,y,z,[0,.62,.42],[.225,.50,.36]),X=a/.31,Y=(.05-z)/.31,heart=min(.40-y,-.31*(X+Y>1?Math.hypot(X-.25,Y-.75)-.3536:Math.min(Math.hypot(X,Y-1),Math.hypot(X-.5*max(X+Y,0),Y-.5*max(X+Y,0)))*Math.sign(X-Y)))
      const paws=max(egg(a,y,z,[.43,.415,.225],[.165,.112,.185]),/Foot|Shin/.test(bone)?.13-y:-1)
      return [crisp(min(max(belly,heart),1.03-y)),-1,paws,head&&!/Ear/.test(bone)?crisp(face):-1]}
    S.skin({soft:.036})
    const face=features(S,o)
    for(const s of [-1,1])S.ball('Ear'+s,[s*.350,1.835,.034],[.098,.215,.030],19,{rot:[0,s*.25,-s*.30],w:28,h:18})
    const z=face(0,1.19).p[2];S.ball('Head',[.022,1.165,z+.012],[.050,.066,.026],9,{rot:[.25,0,.10],w:24,h:14}) // tongue out, always
    const ring=[];for(let i=0;i<=30;i++){const a=i/30*2*PI;ring.push([sin(a)*.315,1.035-cos(a)*.035,.035+cos(a)*.315])}S.tube('Head',ring,.055,2) // hangs from the head, so it is upright on two legs and on four
    S.grid('Head',20,12,(u,v)=>{const w=(u-.5)*2,h=v,y=1.03-.27*h,wide=.250*(1-h*.96);const x=w*wide,zz=.355+.055*(1-w*w)+.035*h;return {p:[x,y,zz],n:[w*.4,.1,.9]}},2)
    S.ball('Head',[-.21,1.00,.29],[.052,.052,.045],2);for(const k of [0,1])S.ball('Head',[-.285-.02*k,.945-.075*k,.285],[.080,.036,.024],2,{rot:[0,.3,.5+.55*k]})
  }}
