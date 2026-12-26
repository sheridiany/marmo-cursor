// Eyes, brows, cheeks, nose and mouth, laid onto the finished skin. Shared by every animal.
const {abs,sin,cos,PI,hypot}=Math
module.exports=(S,o)=>{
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
if(o.ear.length){const [qx,qy,qr]=o.ear;S.ball('Ear'+s,[s*(qx+.008),qy-.008,.045],[qr*.58,qr*.58,.030],19,{rot:[0,s*.2,-s*.5]})}
    }
    if(o.beak){o.beak(S,face);return face}
    const n=face(0,o.my+.045,-.004);S.ball('Head',n.p,o.nose||[.040,.027,.026],o.noseSlot??5,{rot:n.rot})
    const ly=o.my-.005;for(const s of [-1,1]){const l=[];for(let i=0;i<=10;i++){const a=i/10*PI;l.push(face(s*o.mouth*(.5-.5*cos(a))*1.0,ly-.021*sin(a)+.010*(i/10)**2,.002).p)}S.tube('Head',l,.0098,5)}
    const z=face(0,ly-.03).p[2]
    if(o.tooth){const sq=(c,r,slot)=>{const p=(v,q)=>Math.sign(v)*abs(v)**q;S.grid('Head',24,16,(u,v)=>{const a=u*2*PI,t=(v-.5)*PI,X=p(sin(a),.6)*p(cos(t),.6),Y=p(sin(t),.6),Z=cos(a)*cos(t),l=hypot(X,Y,Z)||1;return {p:[c[0]+X*r[0],c[1]+Y*r[1],c[2]+Z*r[2]],n:[X/l*.3,Y/l*.3,.95]}},slot)}
      const w=.031*o.tooth,h=.026*o.tooth;sq([0,ly-.026-h,z+.004],[w+.008,h+.008,.016],5);for(const s of [-1,1])sq([s*(w/2+.001),ly-.024-h,z+.011],[w/2-.001,h,.015],10)}
    S.bind('Mouth',[0,ly,z]);const m=(y,rx,ry,rz,dz,slot)=>S.ball('Mouth',[0,ly-y,z+dz],[rx,ry,rz],slot,{w:32,h:20})
    m(.078,.112,.090,.042,-.018,5);m(.078,.101,.079,.038,-.008,8);m(.118,.068,.036,.028,.008,9)
    return face
}
