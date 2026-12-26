// Cub proportions: a big soft head on a tiny body, features small, low and wide apart.
const {hypot,min,max,abs,sin,cos,PI}=Math
const pal=(fur,light,dark,sock,mask,ear,blush,ink='46291f',accent='7fa3cf',iris='7b4526')=>[fur,light,dark,sock,mask,ink,'fffaf2','ffffff','a5434f','ff9f9c','fffef9','e2a55b',iris,'8d6548','5a3d30','ffc94d',accent,'f4766c',blush,ear]
module.exports=(names,palettes,o)=>{
  o={hx:.655,hy:1.085,hr:.52,hz:.55,cheek:[.33,.265,.30],cx:.385,cy:.94,ear:[.535,1.435,.112],eye:'dot',ew:.060,eh:.074,ex:.315,ey:1.04,my:.925,mouth:.092,tooth:1.35,mask:'small',cap:0,cape:1,blush:[.095,.056],bx:.485,extra:null,flat:0,...o}
  const top=o.hy+o.hr
  return {names,palettes:palettes.map(p=>pal(...p)),
  body:{k:.70,arm:[.95,.70,.86],hip:[.40,.33],top,out:.22,toe:.42,chin:o.hy-o.hr+.02,head:[[0,o.hy-.02,.03],[o.hx+.06,o.hr+.05,o.hz+.07]]},
  build(S){
    S.bind('Hips',[0,.28,-.01]);S.bind('Spine',[0,.42,0]);S.bind('Belly',[0,.33,.12]);S.bind('Chest',[0,.58,.02]);S.bind('Head',[0,.68,.02])
    S.blob('Hips',[0,.29,-.01],[.445,.285,.395],{k:.18});S.blob('Belly',[0,.34,.07],[.43,.27,.37],{k:.18});S.blob('Spine',[0,.46,0],[.385,.27,.335],{k:.2});S.blob('Chest',[0,.58,.01],[.33,.22,.29],{k:.12})
    S.blob('Head',[0,o.hy,.03],[o.hx,o.hr,o.hz],{k:.09})
    for(const s of [-1,1]){
      S.bind('Cheek'+s,[s*o.cx,o.cy,.18]);S.blob('Cheek'+s,[s*o.cx,o.cy,.15],o.cheek,{k:.22})
      const [ex,ey,er]=o.ear;S.bind('Ear'+s,[s*(ex-.05),ey-.09,-.02]);S.blob('Ear'+s,[s*ex,ey,-.02],[er,er,.085],{k:.06,rot:[0,s*.2,-s*.5]})
      const sh=[s*.29,.56,.10],el=[s*.45,.48,.17],wr=[s*.58,.39,.23]
      S.bind('Arm'+s,sh);S.bind('Fore'+s,el);S.bind('Hand'+s,wr);S.limb('Arm'+s,sh,el,.105,.100,{k:.06});S.limb('Fore'+s,el,wr,.100,.094,{k:.04});S.ball&&S.blob('Hand'+s,[s*.61,.360,.245],[.098,.100,.098],{k:.04})
      const hip=[s*.20,.22,.04],kn=[s*.215,.14,.09],an=[s*.22,.065,.14]
      S.bind('Leg'+s,hip);S.bind('Shin'+s,kn);S.bind('Foot'+s,an);S.blob('Leg'+s,[s*.21,.20,.05],[.19,.16,.20],{k:.10});S.limb('Shin'+s,kn,an,.108,.10,{k:.05});S.blob('Foot'+s,[s*.225,.088,.235],[.130,.098,.175],{k:.045,rot:[0,s*.15,0]})
    }
    S.blob('Head',[0,o.my,.50],[.145,.085,.105],{k:.11})
    const t=[[0,.26,-.33],[0,.27,-.44],[0,.31,-.54],[0,.37,-.62]];t.forEach((p,i)=>S.bind('Tail'+i,p))
    S.limb('Tail0',t[0],t[1],.10,.135,{k:.08});S.limb('Tail1',t[1],t[2],.135,.155,{k:.05});S.limb('Tail2',t[2],t[3],.155,.14,{k:.05});S.limb('Tail3',t[3],[0,.42,-.68],.14,.10,{k:.05})
    S.carve([0,-.20,.12],[1.1,.20,1.1],{k:.02})
    const e=(x,y,z,c,r)=>(1-hypot((x-c[0])/r[0],(y-c[1])/r[1],(z-c[2])/r[2]))*min(...r),sm=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return max(a,b)+h*h*k*.25}
    S.fields=(x,y,z,bone)=>{const a=abs(x),head=y>.70||/Head|Cheek|Ear/.test(bone)
      let dark=-1,mask=-1
      if(o.cap)dark=e(x,y,z,[0,top+.10,-.12],[.62*o.cap,.36*o.cap,.66])
      if(o.stripe)dark=max(dark,e(x,y,z,[0,top-.10,.42],[.075,.21,.28]))
      if(o.cape)dark=max(dark,e(x,y,z,[0,.55,-.42],[.26,.40,.24]))
      if(o.mask==='small')mask=sm(e(x,y,z,[-.085,o.my-.005,.62],[.155,.115,.26]),e(x,y,z,[.085,o.my-.005,.62],[.155,.115,.26]),.06)
      if(o.mask==='face')mask=sm(sm(e(x,y,z,[-.27,o.ey-.03,.50],[.33,.30,.42]),e(x,y,z,[.27,o.ey-.03,.50],[.33,.30,.42]),.05),e(x,y,z,[0,o.my-.09,.50],[.42,.25,.36]),.10)
      if(o.mask==='low')mask=e(x,y,z,[0,o.my-.16,.42],[.60,.30,.48])
      return [min(e(x,y,z,[0,.32,.40],[.285,.27,.30]),.72-y),dark,max(o.socks?max(e(a,y,z,[.64,.335,.25],[.13,.13,.15]),e(a,y,z,[.225,.03,.28],[.19,.105,.22])):-1,e(x,y,z,[0,.42,-.72],[.22,.21,.17])),head?mask:min(mask,y-.62)]}
    S.skin({soft:.036})
    const face=(x,y,l=0)=>S.face(x,y,l)
    for(const s of [-1,1]){
      const f=face(s*o.ex,o.ey,-.010),r=f.rot;for(const n of ['Eye','Happy','Swirl'])S.bind(n+s,f.p)
      const put=(dx,dy,dz)=>[f.p[0]+dx+f.n[0]*dz,f.p[1]+dy+f.n[1]*dz,f.p[2]+f.n[2]*dz],{ew,eh}=o
      const arc=(w,h,dy,n=12)=>{const q=[];for(let i=0;i<=n;i++){const a=i/n*PI;q.push(face(s*o.ex+cos(a)*w,o.ey+dy+sin(a)*h,.010).p)}return q}
      if(o.eye==='smile')S.tube('Eye'+s,arc(.082,.060,-.02),.0185,5)
      else{
        S.ball('Eye'+s,put(0,0,.010),[ew,eh,.036],5,{rot:r,w:32,h:20})
        if(o.eye==='shine'){S.ball('Eye'+s,put(0,-eh*.40,.024),[ew*.70,eh*.42,.026],12,{rot:r});S.ball('Eye'+s,put(-ew*.28,eh*.34,.044),[ew*.36,eh*.31,.008],7,{rot:r});S.ball('Eye'+s,put(ew*.36,-eh*.30,.046),[ew*.17,eh*.14,.008],7,{rot:r})}
        else S.ball('Eye'+s,put(-ew*.26,eh*.36,.042),[ew*.33,eh*.28,.008],7,{rot:r})
        if(o.lash)for(const [a,b] of [[.78,.42],[.55,.80]])S.tube('Eye'+s,[put(s*ew*a,eh*b,.022),put(s*ew*(a+.42),eh*(b+.30),.016)],.0095,5)
      }
      S.tube('Happy'+s,arc(.080,.062,-.03),.0175,5)
      const sw=[];for(let i=0;i<=20;i++){const a=i*.56,q=.010+i*.0037;sw.push(face(s*o.ex+cos(a)*q,o.ey+sin(a)*q,.014).p)}S.tube('Swirl'+s,sw,.0125,5)
      const b=face(s*o.ex*.92,o.ey+.19,.004);S.bind('Brow'+s,b.p);if(o.brow){const q=[];for(let i=0;i<=5;i++){const u=i/5-.5;q.push(face(s*(o.ex*.92+u*.07),o.ey+.19+.010*cos(u*PI)-u*.022,.004).p)}S.tube('Brow'+s,q,.0135,o.browSlot??2)}
      const c=face(s*o.bx,o.cy-.005,-.002);S.ball('Cheek'+s,c.p,[...o.blush,.014],18,{rot:c.rot})
      const [qx,qy,qr]=o.ear;S.ball('Ear'+s,[s*(qx+.008),qy-.008,.045],[qr*.58,qr*.58,.030],19,{rot:[0,s*.2,-s*.5]})
    }
    const n=face(0,o.my+.045,-.004);S.ball('Head',n.p,[.040,.027,.026],o.noseSlot??5,{rot:n.rot})
    const ly=o.my-.005;for(const s of [-1,1]){const l=[];for(let i=0;i<=10;i++){const a=i/10*PI;l.push(face(s*o.mouth*(.5-.5*cos(a))*1.0,ly-.021*sin(a)+.010*(i/10)**2,.002).p)}S.tube('Head',l,.0098,5)}
    const z=face(0,ly-.03).p[2]
    if(o.tooth){const sq=(c,r,slot)=>{const p=(v,q)=>Math.sign(v)*abs(v)**q;S.grid('Head',24,16,(u,v)=>{const a=u*2*PI,t=(v-.5)*PI,X=p(sin(a),.6)*p(cos(t),.6),Y=p(sin(t),.6),Z=cos(a)*cos(t),l=hypot(X,Y,Z)||1;return {p:[c[0]+X*r[0],c[1]+Y*r[1],c[2]+Z*r[2]],n:[X/l*.3,Y/l*.3,.95]}},slot)}
      const w=.031*o.tooth,h=.026*o.tooth;sq([0,ly-.026-h,z+.004],[w+.008,h+.008,.016],5);for(const s of [-1,1])sq([s*(w/2+.001),ly-.024-h,z+.011],[w/2-.001,h,.015],10)}
    S.bind('Mouth',[0,ly,z]);const m=(y,rx,ry,rz,dz,slot)=>S.ball('Mouth',[0,ly-y,z+dz],[rx,ry,rz],slot,{w:32,h:20})
    m(.078,.112,.090,.042,-.018,5);m(.078,.101,.079,.038,-.008,8);m(.118,.068,.036,.028,.008,9)
    if(o.extra)o.extra(S,{face,top,PI,sin,cos,o})
  }}
}
