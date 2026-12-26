// Cub proportions: a big soft head on a tiny body, features small, low and wide apart.
const {hypot,min,max,abs,sin,cos,PI}=Math,features=require('../face.js')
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
    const face=features(S,o)
    if(o.extra)o.extra(S,{face,top,PI,sin,cos,o})
  }}
}
