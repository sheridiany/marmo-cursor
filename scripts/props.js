// Props share the skin renderer, so they get the same sticker outline.
const cookie=S=>{
  S.ball('Snack',[0,0,0],[.155,.155,.052],11);for(const [x,y] of [[-.06,.05],[.055,.075],[.02,-.04],[-.075,-.055],[.09,-.03]])for(const s of [-1,1])S.ball('Snack',[x,y,s*.044],[.024,.021,.014],13,{w:10,h:8})
}
module.exports=(S,snack)=>{
  const {PI,sin,cos}=Math
  // Rounded mechanical keyboard, local Y points up.
  function cap(x,y,z,w,h,d,color,bone='Keyboard'){
    const pow=(x,e)=>Math.sign(x)*Math.abs(x)**e
    S.grid(bone,16,8,(u,v)=>{
      const a=u*2*PI,t=(v-.5)*PI,q=[sin(a)*cos(t),sin(t),cos(a)*cos(t)],r=[w,h,d]
      const n=q.map((f,i)=>pow(f,1.65)/r[i]),l=Math.hypot(...n)
      return {p:q.map((f,i)=>[x,y,z][i]+r[i]*pow(f,.35)),n:n.map(f=>f/l)}
    },color)
  }
  cap(0,0,0,.50,.049,.19,5)
  for(let i=-3;i<=3;i++){
    cap(i*.13,.056,-.078,.055,.036,.052,i===-3?17:6)
    if(Math.abs(i)>1)cap(i*.13,.056,.068,.055,.036,.052,i===3?15:6,Math.abs(i)===2?'Key'+Math.sign(i):'Keyboard')
  }
  cap(0,.056,.068,.184,.036,.052,6)
  for(const s of [-1,1])S.tube('Speech',[[0,.044*s,0],[.105,.099*s,0]],.028,17)
  for(let i=0;i<3;i++)S.ball('Tick'+i,[0,0,0],[.071,.022,.022],5,{w:10,h:6})
  snack?snack(S):cookie(S)
  // burrow: dark mouth, crumbly rim
  S.grid('Hole',48,4,(u,v)=>({p:[sin(u*2*PI)*.70*v,.004,cos(u*2*PI)*.60*v],n:[0,1,0]}),14)
  for(let i=0;i<17;i++){const a=i/17*2*PI,r=.085+.032*sin(i*2.7);S.ball('Hole',[sin(a)*.74,.02,cos(a)*.64],[r*1.45,r,r*1.25],13,{rot:[0,a,0],w:14,h:10})}
  for(let i=0;i<6;i++){S.ball('Dirt'+i,[0,0,0],[.085,.07,.075],13,{w:10,h:8});S.ball('Dirt'+i,[.05,.03,0],[.05,.05,.05],13,{w:8,h:6})}
  for(let i=0;i<3;i++){
    S.tube('Zed'+i,[[-.11,.13,0],[.11,.13,0],[-.11,-.13,0],[.11,-.13,0]],.035,16)
    const star=[];for(let k=0;k<10;k++){const a=k/10*2*PI+PI/2,r=k%2?.075:.155;star.push([cos(a)*r,sin(a)*r])}
    S.slab('Star'+i,star,[0,0,0],.03,15)
  }
  const heart=[];for(let k=0;k<40;k++){const a=k/40*2*PI;heart.push([.0105*16*sin(a)**3,.0105*(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))])}
  heart.reverse();for(let i=0;i<2;i++)S.slab('Heart'+i,heart,[0,0,0],.05,17)
  // hand drawn 啊！
  const w=(pts)=>S.tube('Shout',pts.map(([x,y])=>[x*.0105-.36,.30-y*.0105,0]),.027,5)
  w([[3,20],[3,40],[14,39],[14,19],[3,20]])                        // 口
  w([[21,14],[21,54]]);w([[21,14],[32,15],[26,26],[32,35],[24,39]]) // 阝
  w([[37,17],[62,15]]);w([[57,16],[57,50],[50,47]]);w([[40,26],[40,39],[50,38],[50,25],[40,26]]) // 可
  w([[74,10],[72,40]]);S.ball('Shout',[73*.0105-.36,.30-51*.0105,0],[.036,.036,.036],5)
}
