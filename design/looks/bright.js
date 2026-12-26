// Look 2 in bright colours: lemon, cream and coral come from the oofy icon.
const cub=require('./cub.js')
const ring=(S,face,sx,y,r,slot,{PI,sin,cos})=>{const q=[];for(let i=0;i<=26;i++){const a=i/26*2*PI,p=face(sx+cos(a)*r,y+sin(a)*r).p;q.push([p[0],p[1],p[2]])}const z=Math.max(...q.map(p=>p[2]));S.tube('Head',q.map(p=>[p[0],p[1],p[2]*.45+z*.55+.035]),0.021,slot);return z}
// a small flat frame lying on the skin by the left ear
const pin=(S,{face})=>{const f=face(-.30,1.40,.034),n=f.n,l=Math.hypot(n[0],n[2]),r=[n[2]/l,0,-n[0]/l],u=[n[1]*r[2]-n[2]*r[1],n[2]*r[0]-n[0]*r[2],n[0]*r[1]-n[1]*r[0]];return {rot:f.rot,at:(x,y,z)=>f.p.map((p,i)=>p+r[i]*x+u[i]*y+n[i]*z)}}
const deco={
  glasses(S,k){const {face,o}=k,r=.178;for(const s of [-1,1]){ring(S,face,s*o.ex,o.ey,r,16,k);const a=face(s*(o.ex+r),o.ey+.02).p;S.tube('Head',[[a[0],a[1],a[2]+.075],[s*.605,o.ey+.05,.16]],.0165,16)}
    const z=face(0,o.ey+.03).p[2]+.055;S.tube('Head',[[-(o.ex-r),o.ey+.02,z],[0,o.ey+.055,z+.02],[o.ex-r,o.ey+.02,z]],.0185,16)},
  scarf(S,{PI,sin,cos}){const q=[];for(let i=0;i<=28;i++){const a=i/28*2*PI;q.push([sin(a)*.395,.585,.03+cos(a)*.385])}S.tube('Chest',q,.070,16);S.tube('Chest',[[.17,.55,.42],[.20,.43,.48],[.21,.33,.49]],.062,16)},
  flower(S,k){const {at,rot}=pin(S,k),{PI,sin,cos}=k;for(let i=0;i<5;i++){const a=i/5*2*PI+PI/2;S.ball('Head',at(cos(a)*.088,sin(a)*.088,0),[.066,.066,.030],10,{rot})}S.ball('Head',at(0,0,.026),[.050,.050,.030],16,{rot})},
  leaf(S,{top}){S.tube('Head',[[0,top-.02,.05],[.01,top+.07,.06]],.018,16);S.ball('Head',[-.085,top+.115,.06],[.100,.046,.026],16,{rot:[0,0,-.45]});S.ball('Head',[.095,top+.110,.06],[.090,.042,.026],16,{rot:[0,0,.50]})},
  berry(S,{face,o,PI,sin,cos,top}){ // strawberry crown lying on the head
    for(let i=0;i<7;i++){const a=i/7*2*PI;for(const [r,w] of [[.10,.075],[.19,.062],[.27,.036]]){const x=sin(a)*r,z=.03+cos(a)*r,y=o.hy+o.hr*Math.sqrt(Math.max(0,1-(x/o.hx)**2-((z-.03)/o.hz)**2));S.ball('Head',[x,y+.012,z],[w,.030,w],16)}}
    S.tube('Head',[[0,top,.03],[.012,top+.075,.03],[.04,top+.12,.03]],.024,16)},
  star(S,k){const {at,rot}=pin(S,k),{PI,sin,cos}=k,q=[];for(let i=0;i<40;i++){const a=i/40*2*PI+PI/2,r=.118+.031*cos(5*(a-PI/2));q.push([cos(a)*r,sin(a)*r])}S.slab('Head',q,at(0,0,.0),.045,16,{rot})},
  bow(S,k){const {at,rot}=pin(S,k);for(const s of [-1,1]){S.ball('Head',at(s*.098,.022,0),[.090,.052,.036],16,{rot:[rot[0],rot[1],s*.38]});S.ball('Head',at(s*.098,-.022,0),[.090,.052,.036],16,{rot:[rot[0],rot[1],-s*.38]})}S.ball('Head',at(0,0,.022),[.044,.050,.036],16,{rot})},
  cap(S,{top,PI,sin,cos}){S.ball('Head',[.04,top+.045,.02],[.285,.185,.262],16,{rot:[-.06,0,-.10],w:32,h:20});S.ball('Head',[.075,top+.245,.02],[.074,.074,.074],10);S.tube('Head',Array.from({length:21},(_,i)=>{const a=i/20*2*PI;return [.02+sin(a)*.285,top-.045-sin(a)*.03+cos(a)*.012,.03+cos(a)*.265]}),.050,10)}
}
// name, deco, icon background, [fur, belly, tail/back, paws, face, ear, blush, ink, accent, iris]
const C=[
 ['柠檬','glasses','#38a83b',['ffd23c','fff6da','f9a61f','ffb52e','fff4d3','ff8178','ff9d8c','3a2418','2e2220','8a4a1c']],
 ['蜜桃','scarf','#ffd84d',['ffa183','fff1e6','f26f57','ff866c','fff0e4','ff6f7f','ff8f8a','4a231f','35bfa3','8f3f2c']],
 ['薄荷','flower','#ff8f86',['78dcb4','f6fff2','35b28a','57c99f','f5fff0','ff9aa2','ffa9a4','1f3f38','ffc62e','1f7a63']],
 ['晴空','cap','#ff9a5c',['79c5ff','f3fbff','3a8fe6','57aef5','f3fbff','ff9db2','ffa6b4','1d3252','ffcc33','2a62b8']],
 ['葡萄','star','#7fe0c0',['b99cff','faf5ff','8660e6','a283f5','faf4ff','ff9fce','ffa3cf','33234f','ffd23c','6a3fc4']],
 ['草莓','berry','#8edb6a',['ff8dac','fff3f3','ee5682','fb7499','fff2f2','ff5f86','ff7f9b','4d1f30','3fb549','a83258']],
 ['橘子','leaf','#58c7f3',['ff9b38','fff5dc','ee6c17','fb8424','fff3d8','ff7d6b','ff8c74','44210f','49b84a','984012']],
 ['牛奶','bow','#ff9cb4',['fff0d8','ffffff','ffbf66','ffd492','ffffff','ff9a9a','ffab9f','43291d','ff5d6c','8a4e2a']]
]
module.exports={bg:C.map(c=>c[2]),...cub(C.map(c=>c[0]),C.map(c=>c[3]),{eye:'shine',ew:.090,eh:.110,ex:.295,ey:1.035,mask:'face',my:.905,mouth:.088,tooth:1.25,brow:1,socks:1,extra(S,k){C.forEach((c,i)=>{S.mark(i+1);deco[c[1]](S,k)});S.mark(0)}})}
