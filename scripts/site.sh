#!/bin/bash
# Assembles site/, ready for any static web server. Run bake, build.sh and glb.cjs first.
set -eu
cd "$(dirname "$0")/.."
rm -rf site; mkdir -p site/fonts
node scripts/embed.cjs
cp web/{joints,mesh,rig,view,room,site,marmo}.js web/{site,play}.css web/{index,play,try}.html web/llms.txt web/*.wav web/favicon.svg web/favicon-32.png web/touch-icon.png web/icon-256.png web/icon.png web/og.png site/
cp web/fonts/title.ttf site/fonts/; cp dist/Marmo-Mac.zip dist/Marmo.glb site/
(cd site && shasum -a 256 Marmo-Mac.zip > Marmo-Mac.zip.sha256)
v=$(cat site/*.js site/*.css | shasum | cut -c1-8) # new content, new address: caches never go stale
sed -i '' -E "s/(src|href)=\"([a-z]+\.(js|css))\"/\1=\"\2?v=$v\"/g" site/*.html
for f in site/*.js site/*.css site/*.html site/*.txt site/*.glb site/fonts/*.ttf; do gzip -9kf "$f"; done
du -sh site; ls -la site | awk '{print $5,$NF}'
