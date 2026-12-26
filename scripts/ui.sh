#!/bin/bash
# ui/ui.css + Basecoat -> web/ui.css and web/ui.js, without the rules no page uses
set -eu
cd "$(dirname "$0")/.."
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
npx tailwindcss -i ui/ui.css -o "$t/ui.css" --minify 2>"$t/log" || { cat "$t/log"; exit 1; }
node - "$t/ui.css" <<'JS'
const fs=require('fs'),{PurgeCSS}=require('purgecss')
;(async()=>{const [r]=await new PurgeCSS().purge({content:['web/{index,play}.html','web/{site,room}.js'],css:[process.argv[2]],safelist:{standard:['html','body',':root','dark'],deep:[/data-tooltip/,/aria-/,/^open$/,/view-transition/]}})
fs.writeFileSync('web/ui.css',r.css);console.log('ui.css',r.css.length)})()
JS
n='/*! Contains Basecoat, MIT License, Copyright (c) 2025 Ronan Berder, https://github.com/hunvreus/basecoat */'
{ echo "$n"; cat web/ui.css; } > "$t/out" && cat "$t/out" > web/ui.css
{ echo "$n"; cat node_modules/basecoat-css/dist/js/{basecoat,tabs}.min.js; } > web/ui.js; wc -c web/ui.js
