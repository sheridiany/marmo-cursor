// web/marmo.js: everything a web page needs in one file. Adds a single global, Marmo.
const fs=require('fs'),path=require('path'),web=path.join(__dirname,'../web'),read=f=>fs.readFileSync(path.join(web,f+'.js'),'utf8')+'\n;'
fs.writeFileSync(web+'/marmo.js',`/*! Marmo 鼠标小队 | MIT | https://github.com/sheridiany/marmo-cursor */
(function(root){
if(root.Marmo)return
const tag=document.currentScript
const Marmo=(function(globalThis){
${read('joints')}
${read('mesh').replace(/palettes:MarmoRig\.palettes/,'palettes:g.MarmoRig.palettes')}
${read('penguin')}
${read('corgi')}
${read('redpanda')}
${read('rig')}
${read('view')}
const {Kit,MarmoRig,MarmoMesh,marmotRenderer}=globalThis
${read('embed')}
return Marmo})({atob})
root.Marmo=Marmo
if(!tag||tag.dataset.manual!==undefined)return
const {coat,size,mode,target,cursor}=tag.dataset,start=()=>{try{Marmo.pet=Marmo.create({coat,size,mode,target,cursor})}catch(e){console.warn('Marmo:',e.message)}}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start):start()
})(window)
`)
