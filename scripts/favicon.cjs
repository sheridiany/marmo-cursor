// web/favicon.svg -> favicon-32.png for older browsers; the 3D penguin, square to the edge -> touch-icon.png for phone home screens.
const path=require('path'),fs=require('fs'),web=path.join(__dirname,'../web'),{chromium}=require('playwright-core')
;(async()=>{const b=await chromium.launch({channel:'chrome'});try{const svg=fs.readFileSync(web+'/favicon.svg','utf8')
 const p=await b.newPage({viewport:{width:32,height:32}});await p.setContent('<style>*{margin:0}svg{display:block;width:32px}</style>'+svg);await p.screenshot({path:web+'/favicon-32.png',omitBackground:true})
 const q=await b.newPage({viewport:{width:180,height:180}}),src='data:image/png;base64,'+fs.readFileSync(web+'/icon.png').toString('base64')
 await q.setContent(`<body style="margin:0;background:linear-gradient(#66ceb9,#227e97);overflow:hidden"><img src="${src}" style="position:absolute;width:224px;left:-22px;top:-22px">`);await q.waitForTimeout(300);await q.screenshot({path:web+'/touch-icon.png'})
 await q.setViewportSize({width:256,height:256});await q.setContent('<style>body{margin:0}</style><img width="256" src="'+src+'">');await q.screenshot({path:web+'/icon-256.png',omitBackground:true})
}finally{await b.close()}})()
