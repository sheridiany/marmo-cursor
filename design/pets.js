// A coat changes the fur, accessory, eye detail and interaction accent together.
// Keep the stable public key next to its palette. First coat is the default.
function dressed(model,looks){
  const base=model.palettes[0]
  return {...model,keys:looks.map(x=>x[0]),names:looks.map(x=>x[1]+model.label),bg:looks.map(x=>x[2]),
    palettes:looks.map(([key,name,bg,fur,trim,iris,face,ink])=>{
      const p=base.slice()
      p[0]=fur;p[2]=p[16]=trim;p[12]=iris
      if(face)p[1]=p[4]=face
      if(ink)p[5]=ink
      return p
    })}
}
const marmot=require('./character.js')
module.exports=[
  dressed(require('./pets/penguin'),[
    ['penguin','冰蓝','#89c9ff','8db7ea','ffd24d','4a6fae'],
    ['penguin-mint','薄荷','#5cdbbf','57cbb8','ff805e','25796f','fffced','173841'],
    ['penguin-berry','莓果','#f29abb','f090ad','8858bb','994969','fff5ed','4c233d'],
    ['penguin-night','极夜','#999de4','344874','ff876a','6f92cf','f1f8ff','182449']
  ]),
  dressed(require('./pets/corgi'),[
    ['corgi','黄油','#ffc16a','f5a94a','28b18a','8a4a22'],
    ['corgi-cocoa','可可','#e6ad92','96583e','ffbb34','673322','ffebcf','351f1e'],
    ['corgi-cream','奶油','#f7d681','ffdb93','538eea','9a532c','fffdf4'],
    ['corgi-slate','烟灰','#97b3d5','596780','ff6d64','303443','fff4df','262130']
  ]),
  {...marmot,key:'marmot',label:'土拨鼠',keys:['lemon','peach','mint','sky','grape','berry','orange','milk'],
    names:marmot.names.map(name=>name+'土拨鼠'),words:{trick:'尖叫'}}
]
