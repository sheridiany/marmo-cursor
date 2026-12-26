#!/bin/bash
# Assembles site/, ready for any static web server. Run bake, build.sh and glb.cjs first.
set -eu
cd "$(dirname "$0")/.."
rm -rf site; mkdir -p site/fonts
node scripts/embed.cjs
cp web/{joints,mesh,penguin,load,corgi,marmot,rig,view,room,site,ui,embed,marmo}.js web/{site,play,ui}.css web/{index,play,try,404}.html web/hero.webp web/llms.txt web/i web/*.wav web/favicon.svg web/favicon-32.png web/coats.webp web/touch-icon.png web/icon-256.png web/icon.png web/og.png site/
cp web/fonts/{marmo.woff2,OFL.txt} site/fonts/; cp dist/Marmo-Mac.zip dist/Marmo.glb site/
cp dist/Marmo.glb site/penguin.glb
node -e 'require("./web/mesh.js");MarmoRig.keys.slice(1).forEach((key,i)=>require("child_process").execFileSync(process.execPath,["scripts/glb.cjs","site/"+key+".glb",String(i+1)]))'
(cd site && shasum -a 256 Marmo-Mac.zip > Marmo-Mac.zip.sha256)
# The CDN caches an unversioned embed independently of the landing page.
# New snippets and Agent installs always refer to the exact bundle we ship.
embed=$(shasum -a 256 site/marmo.js | cut -c1-12)
sed -i '' "s/marmo\.js/marmo.js?v=$embed/g" site/site.js site/llms.txt
# marmo.oofy.si/ai: the same guide as a page, because hosts serve files without an extension as downloads
{ echo '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Marmo 鼠标小队：写给 AI Agent 的说明</title><pre style="white-space:pre-wrap;font:15px/1.7 ui-monospace,monospace;max-width:80ch;margin:2em auto;padding:0 1em">'
  sed 's/&/\&amp;/g;s/</\&lt;/g;s/>/\&gt;/g' site/llms.txt; echo '</pre></html>'; } > site/ai.html
# Stable model URLs survive updates to behaviour, animation or text.
node <<'HASH'
const fs=require('fs'),crypto=require('crypto'),versions={}
for(const file of ['penguin.js','corgi.js','marmot.js','coats.webp','site.js','room.js'])
  versions[file]=crypto.createHash('sha256').update(fs.readFileSync('site/'+file)).digest('hex').slice(0,12)
const p='site/load.js'
fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace('const versions={}','const versions='+JSON.stringify(versions)))
HASH
v=$(cat site/*.js site/*.css | shasum | cut -c1-8) # new content, new address: caches never go stale
sed -i '' -E "s/(src|href)=\"([a-z]+\.(js|css))\"/\1=\"\2?v=$v\"/g" site/*.html
sed -i '' "s/Marmo-Mac.zip\"/Marmo-Mac.zip?v=$(cut -c1-12 site/Marmo-Mac.zip.sha256)\"/" site/{index,play}.html
for f in site/*.js site/*.css site/*.html site/*.txt site/*.glb; do gzip -9kf "$f"; done
du -sh site; ls -la site | awk '{print $5,$NF}'
