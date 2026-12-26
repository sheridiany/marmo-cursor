// 小熊猫：橙红色，黄项圈配金铃铛，一条粗粗的环纹尾巴。
const {egg,join,crisp}=require('./shape.js'),features=require('../face.js'),{PI,sin,cos,abs,min,max,hypot}=Math
const o={ex:.265,ey:1.075,ew:.088,eh:.106,eye:'shine',brow:0,ear:[],cy:.945,bx:.440,blush:[.082,.052],my:.915,mouth:.080,nose:[.047,.031,.030],tooth:0}
const tail=[[0,.25,-.33],[0,.34,-.52],[0,.56,-.68],[0,.84,-.72]],R=[.13,.215,.235,.175]
function along(x,y,z){let best=9,at=0;for(let i=0;i<3;i++){const a=tail[i],b=tail[i+1],d=b.map((v,k)=>v-a[k]),l=d.reduce((s,v)=>s+v*v,0),u=max(0,min(1.45,((x-a[0])*d[0]+(y-a[1])*d[1]+(z-a[2])*d[2])/l)),t=i<2?min(1,u):u,q=hypot(x-a[0]-d[0]*t,y-a[1]-d[1]*t,z-a[2]-d[2]*t);if(q<best){best=q;at=i+t}}return at}
module.exports={key:'redpanda',label:'小熊猫',names:['小熊猫'],bg:['#8fd16b'],
  //          fur     belly    rings    limbs    face     ink      keys     shine    mouth    tongue   tooth    bamboo   iris     dirt     hole     star     accent   heart    blush    ear
  palettes:[['f5742e','fff1df','b5321f','5b2f2a','fff6ea','351b18','fffaf2','ffffff','a5434f','ff9f9c','fffef9','7cc043','7a3a20','8d6548','5a3d30','ffc531','ffd23c','f4766c','ff9c90','5b2f2a']],
  words:{munch:'啃竹子',trick:'举手吓人'},
  body:{k:.72,arm:[.98,.72,.86],hip:[.41,.33],top:1.60,out:.18,toe:.42,chin:.58,head:[[0,1.06,.03],[.68,.54,.60]],tail:1},
  snack(S){S.tube('Snack',[[-.17,-.02,0],[.0,0,0],[.17,.02,0]],.042,11);for(const x of [-.06,.08])S.ball('Snack',[x,x*.12,0],[.020,.052,.052],3);for(const s of [-1,1])S.ball('Snack',[.10+.05*s,.085,0],[.085,.030,.016],11,{rot:[0,0,.9*s]})},
  build(S){
    S.bind('Hips',[0,.28,-.01]);S.bind('Spine',[0,.42,0]);S.bind('Belly',[0,.33,.12]);S.bind('Chest',[0,.58,.02]);S.bind('Head',[0,.68,.02])
    S.blob('Hips',[0,.29,-.01],[.405,.275,.365],{k:.17});S.blob('Belly',[0,.34,.06],[.390,.26,.345],{k:.17});S.blob('Spine',[0,.46,0],[.355,.26,.315],{k:.19});S.blob('Chest',[0,.58,.01],[.315,.215,.28],{k:.12})
    S.blob('Head',[0,1.085,.03],[.585,.465,.500],{k:.09})
    for(const s of [-1,1]){
      S.bind('Cheek'+s,[s*.40,.93,.16]);S.blob('Cheek'+s,[s*.385,.925,.13],[.300,.215,.285],{k:.18});S.blob('Cheek'+s,[s*.600,.930,.07],[.130,.085,.105],{k:.10,rot:[0,0,s*.35]})
      S.bind('Ear'+s,[s*.38,1.40,-.02]);S.blob('Ear'+s,[s*.430,1.500,-.02],[.158,.185,.080],{k:.05,rot:[0,s*.2,-s*.42]})
      const sh=[s*.28,.56,.09],el=[s*.44,.48,.16],wr=[s*.57,.39,.22]
      S.bind('Arm'+s,sh);S.bind('Fore'+s,el);S.bind('Hand'+s,wr);S.limb('Arm'+s,sh,el,.108,.104,{k:.06});S.limb('Fore'+s,el,wr,.104,.100,{k:.04});S.blob('Hand'+s,[s*.60,.360,.235],[.104,.104,.104],{k:.04})
      const hip=[s*.20,.22,.04],kn=[s*.21,.14,.08],an=[s*.215,.065,.12]
      S.bind('Leg'+s,hip);S.bind('Shin'+s,kn);S.bind('Foot'+s,an);S.blob('Leg'+s,[s*.205,.20,.05],[.180,.16,.19],{k:.10});S.limb('Shin'+s,kn,an,.115,.11,{k:.05});S.blob('Foot'+s,[s*.220,.092,.215],[.130,.098,.165],{k:.045,rot:[0,s*.12,0]})
    }
    S.blob('Head',[0,.905,.47],[.150,.092,.105],{k:.11})
    tail.forEach((p,i)=>S.bind('Tail'+i,p));for(let i=0;i<3;i++)S.limb('Tail'+i,tail[i],tail[i+1],R[i],R[i+1],{k:.06});S.blob('Tail3',[0,.93,-.71],[.165,.20,.165],{k:.08})
    S.carve([0,-.20,.05],[1.1,.20,1.1],{k:.02})
    S.fields=(x,y,z,bone)=>{const a=abs(x),head=(y>.70&&z>-.52)||/Head|Cheek|Ear/.test(bone),tl=/Tail/.test(bone)
      const tears=egg(a,y,z,[.235+.10*max(0,.98-y),.955,.44],[.070,.185,.40])
      let face=max(join(egg(x,y,z,[0,.885,.52],[.200,.125,.30]),egg(a,y,z,[.54,.925,.14],[.285,.170,.29]),.02),egg(a,y,z,[.225,1.325,.40],[.088,.060,.26]))
      face=min(face,-tears)
      const ear=/Ear/.test(bone)&&y>1.36?.05:-1
      const rings=tl?.075*sin((along(x,y,z)+.18)*PI*1.62):-1
      const limbs=max(egg(a,y,z,[.655,.375,.24],[.255,.230,.235]),egg(a,y,z,[.215,.04,.16],[.180,.150,.27]))
      return [crisp(min(egg(x,y,z,[0,.36,.38],[.235,.30,.30]),.70-y)),tl?rings:head?tears:-1,tl?along(x,y,z)-2.95:head?-1:limbs,head&&!tl?crisp(max(face,ear)):-1]}
    S.skin({soft:.036})
    features(S,o)
    for(const s of [-1,1])S.ball('Ear'+s,[s*.432,1.480,.048],[.092,.112,.030],3,{rot:[0,s*.2,-s*.42],w:24,h:16})
    const ring=[];for(let i=0;i<=28;i++){const a=i/28*2*PI;ring.push([sin(a)*.365,.625-cos(a)*.03,.03+cos(a)*.355])}S.tube('Chest',ring,.046,16)
    S.ball('Chest',[0,.525,.440],[.098,.098,.090],15,{w:28,h:18});S.ball('Chest',[0,.535,.462],[.101,.013,.072],12);S.ball('Chest',[0,.492,.522],[.019,.019,.010],5);S.tube('Chest',[[0,.482,.522],[0,.450,.508]],.009,5)
  }}
