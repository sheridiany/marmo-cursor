#!/bin/bash
# Builds dist/Marmo.app (Apple silicon, ad-hoc signed). Run bake.cjs and icons.cjs first.
set -eu
cd "$(dirname "$0")/.."
app="dist/Marmo.app"; res="$app/Contents/Resources"
rm -rf "$app"; mkdir -p "$app/Contents/MacOS" "$res"
xcrun swiftc -swift-version 5 -O -target arm64-apple-macosx14.0 mac/*.swift -o "$app/Contents/MacOS/Marmo"
cp mac/Info.plist "$app/Contents/"; cp mac/Marmo.metal mac/Marmo.icns "$res/"
cp web/{joints,mesh,penguin,load,corgi,marmot,rig,view,room}.js web/{play,ui}.css web/play.html web/*.wav web/icon.png web/favicon.svg web/favicon-32.png web/coats.webp web/touch-icon.png "$res/"
mkdir -p "$res/fonts"; cp web/fonts/marmo.woff2 "$res/fonts/"
node -e '
require("./web/mesh.js");const fs=require("fs"),d=process.argv[1]
for(const p of MarmoRig.pets) require("./web/"+p.key+".js")
const meshes=marmoArrived()
meshes.forEach((mesh,i)=>{fs.writeFileSync(d+"/vertices"+i+".bin",Buffer.from(mesh.vertices.buffer));fs.writeFileSync(d+"/indices"+i+".bin",Buffer.from(Uint16Array.from(mesh.indices).buffer))})
MarmoRig.parts=meshes.map(m=>m.parts);MarmoRig.reach=meshes.map(m=>[...m.reach].map(r=>+r.toFixed(3)+.001))
fs.writeFileSync(d+"/data.js","globalThis.MarmoRig="+JSON.stringify(MarmoRig))' "$res"
codesign --force --sign - --options runtime --entitlements mac/Marmo.entitlements "$app"; codesign --verify --deep --strict "$app"
ditto -c -k --keepParent "$app" dist/Marmo-Mac.zip
du -sh "$app" dist/Marmo-Mac.zip
