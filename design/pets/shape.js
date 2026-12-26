// Helpers for colour patches: signed distances in skin space, >0 inside.
const {hypot,min,max,abs}=Math
const egg=(x,y,z,c,r)=>(1-hypot((x-c[0])/r[0],(y-c[1])/r[1],(z-c[2])/r[2]))*min(...r)
const join=(a,b,k=.06)=>{const h=max(k-abs(a-b),0)/k;return max(a,b)+h*h*k*.25}
const crisp=v=>max(-1,min(1,v*9)) // the shader blends belly and face over a few hundredths; nine times the slope is a clean edge
module.exports={egg,join,crisp}
