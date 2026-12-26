// 企鹅：冰蓝色，奶黄贝雷帽。胖身子，短脚，扁翅膀。
const {egg,join,crisp}=require('./shape.js'),features=require('../face.js'),{PI,sin,cos,abs,min,max}=Math
const o={ex:.225,ey:1.105,ew:.088,eh:.122,eye:'shine',brow:0,ear:[],cy:.955,bx:.385,blush:[.088,.056],my:.96}
module.exports={key:'penguin',label:'企鹅',names:['企鹅'],bg:['#ffb45c'],
  //          fur     belly    beret    orange   face     ink      keys     shine    mouth    tongue   -        fish     iris     snow     hole     star     accent   heart    blush    beak
  palettes:[['8db7ea','fff8ea','ffd24d','ff9f38','fffaf0','25304f','fffaf2','ffffff','a5434f','ff8f8f','fffef9','239eaf','4a6fae','e4f3ff','5d97c9','ffc94d','ffd24d','f4766c','ffa9ab','ff9f38']],
  words:{dash:'肚皮滑',dig:'钻冰洞',munch:'吃小鱼',scratch:'拍肚皮',trick:'转圈滑'},
  body:{k:.72,arm:[.98,.72,.80],hip:[.33,.33],top:1.62,out:.12,toe:.40,chin:.60,head:[[0,1.08,.02],[.60,.54,.56]],slide:1,rest:[.40,.80,.22]},
  snack(S){ // a small fish
    S.ball('Snack',[0,0,0],[.170,.085,.050],11);for(const s of [-1,1])S.ball('Snack',[.185,.040*s,0],[.075,.034,.024],11,{rot:[0,0,s*.7]})
    for(const s of [-1,1])S.ball('Snack',[-.095,.018,s*.040],[.017,.017,.012],5,{w:10,h:8});S.ball('Snack',[.02,-.03,0],[.11,.05,.047],6)
  },
  build(S){
    S.bind('Hips',[0,.30,0]);S.bind('Spine',[0,.44,0]);S.bind('Belly',[0,.38,.12]);S.bind('Chest',[0,.60,.01]);S.bind('Head',[0,.74,.01])
    S.blob('Hips',[0,.32,-.01],[.405,.275,.365],{k:.16});S.blob('Belly',[0,.40,.06],[.385,.27,.345],{k:.16});S.blob('Spine',[0,.50,0],[.365,.26,.32],{k:.18});S.blob('Chest',[0,.63,0],[.335,.22,.285],{k:.12})
    S.blob('Head',[0,1.10,.01],[.555,.485,.495],{k:.09})
    for(const s of [-1,1]){
      S.bind('Cheek'+s,[s*.30,.97,.18]);S.blob('Cheek'+s,[s*.29,.97,.13],[.255,.215,.285],{k:.2});S.bind('Ear'+s,[s*.4,1.4,0])
      const sh=[s*.295,.655,.03],el=[s*.425,.525,.07],wr=[s*.520,.405,.10],r=[0,s*.25,s*.62]
      S.bind('Arm'+s,sh);S.bind('Fore'+s,el);S.bind('Hand'+s,wr)
      S.blob('Arm'+s,[s*.350,.605,.045],[.070,.135,.120],{k:.07,rot:r});S.blob('Fore'+s,[s*.455,.480,.08],[.058,.135,.118],{k:.06,rot:r});S.blob('Hand'+s,[s*.530,.375,.105],[.050,.105,.092],{k:.05,rot:r})
      const hip=[s*.17,.20,.04],kn=[s*.18,.13,.08],an=[s*.185,.065,.10]
      S.bind('Leg'+s,hip);S.bind('Shin'+s,kn);S.bind('Foot'+s,an);S.blob('Leg'+s,[s*.17,.18,.05],[.15,.12,.16],{k:.10})
      S.ball('Shin'+s,[s*.183,.10,.10],[.065,.075,.065],3)
      S.ball('Foot'+s,[s*.19,.052,.185],[.115,.052,.150],3,{rot:[0,s*.14,0],w:28,h:16});for(const t of [-1,0,1])S.ball('Foot'+s,[s*.19+t*.072+s*.018,.050,.300-abs(t)*.022],[.047,.047,.075],3,{rot:[0,s*.14+t*.22,0]})
    }
    const t=[[0,.24,-.31],[0,.23,-.38],[0,.225,-.44],[0,.23,-.49]];t.forEach((p,i)=>S.bind('Tail'+i,p));S.limb('Tail0',t[0],t[1],.10,.085,{k:.08});S.limb('Tail1',t[1],t[3],.085,.040,{k:.05})
    S.carve([0,-.17,.05],[1.1,.24,1.1],{k:.02})
    S.fields=(x,y,z,bone)=>{const head=y>.76||/Head|Cheek/.test(bone)
      const face=join(join(egg(x,y,z,[-.205,1.10,.48],[.235,.255,.46]),egg(x,y,z,[.205,1.10,.48],[.235,.255,.46]),.03),egg(x,y,z,[0,.90,.44],[.40,.20,.44]),.08)
      const belly=egg(x,y,z,[0,.38,.36],[.285,.34,.32])
      return [crisp(min(belly,.76-y)),-1,-1,head?crisp(face):-1]}
    S.skin({soft:.036})
    o.beak=(S,face)=>{ // the upper half stays, the lower half is the mouth joint
      const f=face(0,1.005,0),z=f.p[2];S.ball('Head',[0,1.012,z+.030],[.108,.054,.105],3,{w:28,h:16,rot:[.10,0,0]})
      S.bind('Mouth',[0,.995,z]);S.ball('Mouth',[0,.945,z+.018],[.076,.058,.050],8,{w:24,h:16});S.ball('Mouth',[0,.925,z+.045],[.046,.026,.034],9);S.ball('Mouth',[0,.892,z+.030],[.070,.028,.066],3,{w:24,h:14})
    }
    features(S,o)
    // beret, tipped over one eye
    const rot=[-.10,0,.30],c=[-.20,1.535,-.02];S.ball('Head',c,[.350,.135,.330],2,{rot,w:40,h:24});S.ball('Head',[c[0]+.035,c[1]-.055,c[2]+.015],[.300,.085,.290],2,{rot,w:36,h:16})
    S.tube('Head',[[c[0]-.030,c[1]+.12,c[2]],[c[0]-.050,c[1]+.20,c[2]]],.027,2)
  }}
