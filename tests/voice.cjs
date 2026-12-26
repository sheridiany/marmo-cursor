// Validate the actual shipped WAV samples and trigger times, not only file names.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
for(const name of ['joints','mesh','rig'])require('../web/'+name+'.js')
const clips=new Set(),audio=new Set()
let count=0,maxPeak=0
for(const [coat,k] of MarmoRig.pet.entries()){
 const animal=MarmoRig.pets[k].key
 const events=[['wave','wave',.24],['cute','cute',.32],['dig','dig',1.64],[k===2?'scream':'trick','call',k===2?.30:.28]]
 for(const [action,name,start] of events){
   const key=animal+'-'+name
   const file=fs.readFileSync(path.resolve(__dirname,'../web/'+key+'.wav'))
   assert.equal(file.toString('ascii',0,4),'RIFF')
   assert.equal(file.toString('ascii',8,12),'WAVE')
   assert.equal(file.readUInt16LE(20),1)
   assert.equal(file.readUInt16LE(22),1)
   assert.equal(file.readUInt32LE(24),32000)
   assert.equal(file.readUInt16LE(34),16)
   const length=(file.length-44)/64000
   assert.ok(length>.25&&start+length<Kit.lengths[action])
   let peak=0
   for(let i=44;i<file.length;i+=2)peak=Math.max(peak,Math.abs(file.readInt16LE(i))/32768)
   assert.ok(peak>.10&&peak<.72)
   assert.ok(Math.abs(file.readInt16LE(44))<4&&Math.abs(file.readInt16LE(file.length-2))<4)
   maxPeak=Math.max(maxPeak,peak)
   clips.add(key);audio.add(file.toString('base64'))
   const s=Kit.create(0,0,coat);Kit.play(s,action)
   const cues=[]
   let low=2,high=0
   for(let i=0;i<Math.round(Kit.lengths[action]*60);i++){
     Kit.advance(s,1/60,84)
     if(s.sounds.length)cues.push([s.sounds.shift(),s.t])
     if(s.t>=start&&s.t<=start+length){low=Math.min(low,s.c.mouth);high=Math.max(high,s.c.mouth)}
   }
   assert.equal(cues.length,1);assert.equal(cues[0][0],key);assert.ok(Math.abs(cues[0][1]-start)<.018)
   assert.ok(high-low>.06,key+' mouth envelope');count++
 }
 for(const kind of ['tap','type','talk','sleep']){
   const s=Kit.create(0,0,coat);Kit.play(s,kind)
   for(let i=0;i<120;i++)Kit.advance(s,1/60,84)
   assert.equal(s.sounds.length,0)
 }
}
assert.equal(clips.size,12);assert.equal(audio.size,12)
console.log('PASS',count,'voice cues & jaw envelopes,',audio.size,'distinct files, peak', (20*Math.log10(maxPeak)).toFixed(1),'dBFS')
console.log('PASS 16 coats keep ordinary taps, typing, mic gestures and sleep silent')
