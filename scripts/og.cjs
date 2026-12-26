// The preview picture shown when the site is shared.
const path=require('path'),{chromium}=require('playwright-core'),web=path.join(__dirname,'../web')
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--allow-file-access-from-files']}),p=await b.newPage({viewport:{width:1200,height:630}});await p.goto('file://'+web+'/index.html');await p.addStyleTag({content:'header,.cta,.fine,#moves,#coats,#get,footer{display:none!important}.hero{min-height:630px;padding:0}'});await p.waitForTimeout(3300);await p.screenshot({path:web+'/og.png'});await b.close()})()
