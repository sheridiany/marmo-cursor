// Marmo skeleton. Bind pose stands upright, +Y up, +Z towards the viewer,
// soles on y=0. Positions are absolute; every bind rotation is identity.
// A character file may move any joint (S.bind) before the mesh is baked.
(function(g){
'use strict'
const list=[],id={}
function add(name,parent,x,y,z){id[name]=list.length;list.push({name,parent:parent===null?-1:id[parent],bind:[x,y,z]})}
add('World',null,0,0,0)
add('Root','World',0,0,0)
add('Hips','Root',0,.46,0)
add('Spine','Hips',0,.80,0)
add('Chest','Spine',0,1.12,.02)
add('Head','Chest',0,1.46,.05)
add('Belly','Spine',0,.68,.2)
for(const s of [-1,1]){
  add('Ear'+s,'Head',s*.40,2.02,.02)
  add('Eye'+s,'Head',s*.235,1.79,.52)      // open eye
  add('Happy'+s,'Head',s*.235,1.79,.53)    // curved closed eye, hidden by default
  add('Swirl'+s,'Head',s*.235,1.79,.53)    // dizzy eye, hidden by default
  add('Brow'+s,'Head',s*.235,1.97,.47)
  add('Cheek'+s,'Head',s*.33,1.60,.34)
}
add('Mouth','Head',0,1.545,.60)            // open mouth, scales from 0
for(const s of [-1,1]){
  add('Arm'+s,'Chest',s*.36,1.18,.08)
  add('Fore'+s,'Arm'+s,s*.56,.99,.14)
  add('Hand'+s,'Fore'+s,s*.68,.78,.22)
  add('Leg'+s,'Hips',s*.25,.40,.04)
  add('Shin'+s,'Leg'+s,s*.31,.24,.15)
  add('Foot'+s,'Shin'+s,s*.31,.07,.06)
}
add('Tail0','Hips',0,.34,-.36)
add('Tail1','Tail0',0,.31,-.56)
add('Tail2','Tail1',0,.32,-.75)
add('Tail3','Tail2',0,.37,-.92)
// Props, built by props.js. All hidden (scale 0) unless an action shows them.
add('Snack','World',0,0,0);add('Hole','World',0,0,0)
for(let i=0;i<6;i++)add('Dirt'+i,'World',0,0,0)
for(let i=0;i<3;i++)add('Zed'+i,'World',0,0,0)
for(let i=0;i<3;i++)add('Star'+i,'World',0,0,0)
for(let i=0;i<2;i++)add('Heart'+i,'World',0,0,0)
add('Shout','World',0,0,0)
add('Keyboard','World',0,0,0)
add('Speech','World',0,0,0)
// Keys travel separately from the case. Three little contact rays share the sticker outline.
for(const s of [-1,1])add('Key'+s,'World',0,0,0)
for(let i=0;i<3;i++)add('Tick'+i,'World',0,0,0)
g.Joints={list,id}
})(globalThis)
