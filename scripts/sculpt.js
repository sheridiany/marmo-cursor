// Sculpting kit. Blobs melt into one continuous skin (signed distance field
// -> surface nets), so shoulders, neck and hips have no visible seams.
// Vertex: pos3 normal3 joints4 weights4 slot1 fields4 = 19 floats.
//
// S.blob(bone,[x,y,z],[rx,ry,rz],{k,rot:[x,y,z]})   ellipsoid, k = melt radius
// S.limb(bone,[a],[b],ra,rb,{k})                    tapered capsule
// S.carve([x,y,z],[rx,ry,rz],{k,rot})               soft dent
// S.fields = (x,y,z,bone)=>[light,dark,sock,mask]   signed distances, >0 inside.
//     Drawn as razor sharp colour patches, order: fur, dark, sock, light, mask
// S.skin()                                          call once, after the above
// Then loose parts, each rigidly attached to one bone, flat coloured by slot:
// S.ball(bone,c,r,slot,{rot,w,h}) S.tube(bone,points,r,slot) S.slab(bone,outline2d,c,depth,slot,{rot})
// S.face(x,y,lift) -> {p,n,rot} point on the front of the skin, for placing parts
// S.bind(joint,[x,y,z])                             move a joint pivot
'use strict'
const {PI,sin,cos,sqrt,hypot,max,min,abs,exp,atan2,asin}=Math
const STRIDE=19
const clamp=(x,a=0,b=1)=>max(a,min(b,x))
function matrix([x,y,z]=[0,0,0]){ // YXZ euler, column vectors in rows
  const a=cos(x),b=sin(x),c=cos(y),d=sin(y),e=cos(z),f=sin(z)
  return [c*e+d*b*f,-c*f+d*b*e,d*a, a*f,a*e,-b, -d*e+c*b*f,d*f+c*b*e,c*a]
}
const apply=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]]
const unit=v=>{const l=hypot(...v)||1;return v.map(x=>x/l)}
function sculptor(Joints,{cell=.026}={}){
  const {list,id}=Joints,prims=[],verts=[],tris=[]
  const smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25}
  function ell(o,x,y,z){
    x-=o.c[0];y-=o.c[1];z-=o.c[2]
    if(o.m){const m=o.m,X=m[0]*x+m[3]*y+m[6]*z,Y=m[1]*x+m[4]*y+m[7]*z;z=m[2]*x+m[5]*y+m[8]*z;x=X;y=Y}
    const r=o.r,a=x/r[0],b=y/r[1],c=z/r[2],k0=sqrt(a*a+b*b+c*c)
    if(k0<1e-6)return -min(...r)
    const e=a/r[0],f=b/r[1],h=c/r[2]
    return k0*(k0-1)/sqrt(e*e+f*f+h*h)
  }
  function lim(o,x,y,z){
    const a=o.a,d=o.d,px=x-a[0],py=y-a[1],pz=z-a[2],t=clamp((px*d[0]+py*d[1]+pz*d[2])/o.l)
    return hypot(px-d[0]*t,py-d[1]*t,pz-d[2]*t)-(o.ra+(o.rb-o.ra)*t)
  }
  const dist=(o,x,y,z)=>o.r?ell(o,x,y,z):lim(o,x,y,z)
  function sdf(x,y,z){
    let v=1e3
    for(const o of prims)v=o.carve?-smin(-v,dist(o,x,y,z),o.k):smin(v,dist(o,x,y,z),o.k)
    return v
  }
  function grad(x,y,z,e=.004){return unit([sdf(x+e,y,z)-sdf(x-e,y,z),sdf(x,y+e,z)-sdf(x,y-e,z),sdf(x,y,z+e)-sdf(x,y,z-e)])}
  function check(bone){if(!(bone in id))throw Error('No joint '+bone);return id[bone]}
  let mark=0 // loose parts made while mark is n are only drawn for coat n
  function push(p,n,j,w,slot,f=[mark,0,0,0]){verts.push(...p,...n,...j,...w,slot,...f);return verts.length/STRIDE-1}
  const S={
    joints:Joints,sdf,normal:grad,clamp,
    mark(n){mark=n;return S},
    bind(name,p){list[check(name)].bind=p.slice()},
    at(name){return list[check(name)].bind.slice()},
    blob(bone,c,r,{k=.12,rot}={}){prims.push({bone:check(bone),c,r,k,m:rot&&matrix(rot)})},
    limb(bone,a,b,ra,rb,{k=.08}={}){const d=b.map((v,i)=>v-a[i]);prims.push({bone:check(bone),a,b,d,l:d.reduce((s,v)=>s+v*v,0)||1,ra,rb,k})},
    carve(c,r,{k=.06,rot}={}){prims.push({carve:true,c,r,k,m:rot&&matrix(rot)})},
    fields:()=>[-1,-1,-1,-1],
    face(x,y,lift=0){
      let z=1.6
      for(let i=0;i<120;i++){const d=sdf(x,y,z);if(d<.0008)break;z-=d*.7;if(z<-1)throw Error('face() missed at '+x+','+y)}
      const n=grad(x,y,z)
      return {p:[x+n[0]*lift,y+n[1]*lift,z+n[2]*lift],n,rot:[-asin(clamp(n[1],-1,1)),atan2(n[0],n[2]),0]}
    },
    skin({soft=.07}={}){
      const lo=[-1.35,-.12,-1.5],size=[2.7,2.8,2.9].map(v=>Math.ceil(v/cell)+1),[nx,ny,nz]=size
      const val=new Float32Array(nx*ny*nz)
      for(let k=0,i=0;k<nz;k++)for(let j=0;j<ny;j++)for(let q=0;q<nx;q++,i++)val[i]=sdf(lo[0]+q*cell,lo[1]+j*cell,lo[2]+k*cell)
      const step=[1,nx,nx*ny],index=new Int32Array(val.length).fill(-1)
      const solid=prims.filter(o=>!o.carve)
      for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let q=0;q<nx-1;q++){
        const i=q+j*nx+k*nx*ny;let inside=0
        for(let c=0;c<8;c++)if(val[i+(c&1)+(c>>1&1)*nx+(c>>2)*nx*ny]<0)inside++
        if(!inside||inside===8)continue
        let n=0,s=[0,0,0]
        for(let c=0;c<8;c++)for(let a=0;a<3;a++){
          if(c>>a&1)continue
          const d=c|1<<a,u=val[i+(c&1)+(c>>1&1)*nx+(c>>2)*nx*ny],v=val[i+(d&1)+(d>>1&1)*nx+(d>>2)*nx*ny]
          if(u<0===v<0)continue
          const t=u/(u-v),e=[c&1,c>>1&1,c>>2];e[a]+=t;n++;s=s.map((x,m)=>x+e[m])
        }
        let p=[q,j,k].map((v,a)=>lo[a]+(v+s[a]/n)*cell),nn
        for(let r=0;r<3;r++){nn=grad(...p);const d=sdf(...p);p=p.map((v,a)=>v-nn[a]*d*.8)}
        nn=grad(...p)
        const infl=new Map();let near=1e3,bone=0
        for(const o of solid){const d=dist(o,...p);if(d<near){near=d;bone=o.bone}}
        for(const o of solid){const w=exp(-(dist(o,...p)-near)/soft);infl.set(o.bone,max(infl.get(o.bone)||0,w))}
        const top=[...infl].sort((a,b)=>b[1]-a[1]).slice(0,4);while(top.length<4)top.push([0,0])
        const sum=top.reduce((a,b)=>a+b[1],0)
        index[i]=push(p,nn,top.map(a=>a[0]),top.map(a=>a[1]/sum),0,S.fields(...p,list[bone].name))
      }
      for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let q=1;q<nx-1;q++){
        const i=q+j*nx+k*nx*ny
        for(let a=0;a<3;a++){
          const u=val[i]<0,v=val[i+step[a]]<0;if(u===v)continue
          const b=step[(a+1)%3],c=step[(a+2)%3],f=[index[i-b-c],index[i-c],index[i],index[i-b]]
          if(!u)f.reverse();tris.push(f[0],f[1],f[2],f[0],f[2],f[3])
        }
      }
      return S
    },
    grid(bone,w,h,fn,slot){
      const j=[check(bone),0,0,0],base=verts.length/STRIDE
      for(let b=0;b<=h;b++)for(let a=0;a<=w;a++){
        const {p,n}=fn(a/w,b/h);push(p,n,j,[1,0,0,0],slot)
        if(a<w&&b<h){const z=base+b*(w+1)+a;tris.push(z,z+1,z+w+1,z+1,z+w+2,z+w+1)}
      }
      return S
    },
    ball(bone,c,r,slot,{rot,w=20,h=12}={}){
      if(typeof r==='number')r=[r,r,r]
      const m=matrix(rot)
      return S.grid(bone,w,h,(u,v)=>{
        const a=u*2*PI,t=(v-.5)*PI,q=[sin(a)*cos(t),sin(t),cos(a)*cos(t)]
        return {p:apply(m,q.map((x,i)=>x*r[i])).map((x,i)=>x+c[i]),n:unit(apply(m,q.map((x,i)=>x/r[i])))}
      },slot)
    },
    tube(bone,pts,r,slot){
      pts.forEach((p,i)=>{
        S.ball(bone,p,r,slot,{w:8,h:4});if(!i)return
        const a=pts[i-1],d=unit(p.map((v,k)=>v-a[k])),up=abs(d[1])<.95?[0,1,0]:[1,0,0]
        const x=unit([d[1]*up[2]-d[2]*up[1],d[2]*up[0]-d[0]*up[2],d[0]*up[1]-d[1]*up[0]]),y=[d[1]*x[2]-d[2]*x[1],d[2]*x[0]-d[0]*x[2],d[0]*x[1]-d[1]*x[0]]
        S.grid(bone,8,1,(u,v)=>{const s=sin(u*2*PI),c=cos(u*2*PI),n=x.map((q,k)=>q*c+y[k]*s);return {p:n.map((q,k)=>a[k]+(p[k]-a[k])*v+q*r),n}},slot)
      });return S
    },
    slab(bone,outline,c,depth,slot,{rot}={}){ // star-shaped outline, softly domed
      const m=matrix(rot),j=[check(bone),0,0,0],place=q=>apply(m,q).map((x,i)=>x+c[i])
      for(const s of [1,-1]){
        const n=apply(m,[0,0,s]),mid=push(place([0,0,s*depth]),n,j,[1,0,0,0],slot)
        const ring=outline.map(([x,y])=>push(place([x,y,0]),n,j,[1,0,0,0],slot))
        ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length];s>0?tris.push(mid,a,b):tris.push(mid,b,a)})
      }
      return S
    },
    done(){return {vertices:new Float32Array(verts),indices:new Uint32Array(tris),stride:STRIDE}}
  }
  return S
}
module.exports={sculptor,STRIDE}
