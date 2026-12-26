#!/bin/bash
# scripts/font.sh ResourceHanRoundedCN-Heavy.ttf -> web/fonts/marmo.woff2 with only the characters in our headings
set -eu
cd "$(dirname "$0")/.."
chars=$(node -e '
const fs=require("fs"),h=["index","play","404","try"].map(f=>fs.readFileSync("web/"+f+".html","utf8")).join(""),t=[...h.matchAll(/<h[123][^>]*>([\s\S]*?)<\/h[123]>/g)].map(m=>m[1].replace(/<[^>]*>/g,"")).join("")
const js=fs.readFileSync("web/room.js","utf8").match(/const worlds=.*/)?.[0].replace(/[ -~]/g,"")||"";require("./web/joints.js");require("./web/mesh.js");require("./web/rig.js")
console.log([...new Set(t+js+MarmoRig.pets.flatMap(p=>Object.values(p.words||{})).join("")+MarmoRig.names.join("")+Object.values(Kit.labels).join("")+"鼠标小队土拨它睡着了。，Marmo0123456789 ")].join(""))')
uvx --quiet --from 'fonttools[woff]' pyftsubset "$1" --text="$chars" --flavor=woff2 --layout-features='*' --output-file=web/fonts/marmo.woff2
ls -l web/fonts
