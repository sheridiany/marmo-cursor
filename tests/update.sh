#!/bin/bash
# bash tests/update.sh -> runs the self-update against copies in a temporary folder. Never touches the real app, its settings or its key.
set -u
cd "$(dirname "$0")/.."; root=$PWD; T=$(mktemp -d); trap 'chmod -R u+w "$T"; rm -rf "$T"' EXIT
new=$(plutil -extract CFBundleVersion raw dist/Marmo.app/Contents/Info.plist)
node -e '
const c=require("crypto"),fs=require("fs");for(const n of ["good","evil"]){const k=c.generateKeyPairSync("ed25519").privateKey
fs.writeFileSync(process.argv[1]+"/"+n,k.export({format:"der",type:"pkcs8"}).toString("base64"));fs.writeFileSync(process.argv[1]+"/"+n+".pub",c.createPublicKey(k).export({format:"der",type:"spki"}).subarray(-32).toString("base64"))}' "$T"
ditto dist/Marmo.app "$T/old.app"; plutil -replace CFBundleVersion -string 1 "$T/old.app/Contents/Info.plist"; codesign --force --sign - "$T/old.app" 2>/dev/null
# room <name>: a private place with an installed old copy and stand-ins for the commands that would leave it
room(){ D=$T/$1; mkdir -p "$D/bin" "$D/apps"; ditto "$T/old.app" "$D/apps/Marmo.app"; A=$D/apps/Marmo.app; Z=$root/dist/Marmo-Mac.zip; K=good; X=; alive=1; }
stubs(){
  printf '#!/bin/sh\necho "open $*" >> "%s/log"\nb=$(plutil -extract CFBundleVersion raw "$1/Contents/Info.plist")\n[ %s = 1 ] && echo $b > "%s/goodBuild"\nexit 0\n' "$D" $alive "$D" > "$D/bin/open"
  printf '#!/bin/sh\n[ "$1" = read ] && exec cat "%s/$3"\necho "$4 $5" > "%s/$3"\n[ "$4" = -int ] && echo "$5" > "%s/$3"\n' "$D" "$D" "$D" > "$D/bin/defaults"
  printf '#!/bin/sh\necho "pkill $*" >> "%s/log"\n' "$D" > "$D/bin/pkill"; printf '#!/bin/sh\nexec /bin/sleep .02\n' > "$D/bin/sleep"; chmod +x "$D"/bin/*; }
feed(){ MARMO_SIGNING_KEY=$(cat "$T/$K") MARMO_ZIP=$Z MARMO_ZIP_URL=file://$Z MARMO_RELEASE=$X node scripts/release.cjs "$D/update.json" >/dev/null; }
run(){ out=$(MARMO_UPDATE_KEY=$(cat "$T/good.pub") PATH="$D/bin:$PATH" dist/Marmo.app/Contents/MacOS/Marmo --update "file://$D/update.json" "$A" 2>&1); code=$?; }
has(){ [ "$(plutil -extract CFBundleVersion raw "$A/Contents/Info.plist")" = "$1" ] && codesign --verify --deep --strict "$A" 2>/dev/null && [ "$(ls "$D/apps")" = Marmo.app ]; }
check(){ if eval "$2"; then echo "PASS $1"; else echo "FAIL $1 :: $code $out"; touch "$T/bad"; fi; }
repack(){ ditto dist/Marmo.app "$D/x/Marmo.app"; eval "$1"; ditto -c -k --keepParent "$D/x/Marmo.app" "$D/x.zip"; Z=$D/x.zip; }

(room ok;    stubs; feed; run; check 'a signed newer version replaces the old one and opens' '[ $code = 0 ] && has $new && grep -q "^open $A" "$D/log" && [ ! -e "$D/badBuild" ]') &
(room same;  stubs; X='{"build":1}'; feed; run; check 'the same build is left alone' '[ $code = 0 ] && [ "$out" = current ] && has 1 && [ ! -e "$D/log" ]') &
(room older; stubs; X='{"build":0}'; feed; run; check 'an older build is never installed' '[ "$out" = current ] && has 1') &
(room later; stubs; X='{"system":"99.0"}'; feed; run; check 'a release for a newer macOS is skipped' '[ "$out" = current ] && has 1') &
(room fake;  stubs; K=evil; feed; run; check 'a feed signed by someone else is refused' '[ $code = 3 ] && [[ $out == *签名* ]] && has 1 && [ ! -e "$D/log" ]') &
(room edit;  stubs; feed; node -e 'const fs=require("fs"),f=process.argv[1],j=JSON.parse(fs.readFileSync(f));const r=JSON.parse(Buffer.from(j.payload,"base64"));r.build++;j.payload=Buffer.from(JSON.stringify(r)).toString("base64");fs.writeFileSync(f,JSON.stringify(j))' "$D/update.json"; run; check 'an edited feed is refused' '[ $code = 3 ] && [[ $out == *签名* ]] && has 1') &
(room zip;   stubs; cp "$Z" "$D/z.zip"; Z=$D/z.zip; feed; printf X | dd of="$Z" bs=1 seek=90000 conv=notrunc 2>/dev/null; run; check 'a changed download is refused' '[ $code = 3 ] && [[ $out == *完整，稍后* ]] && has 1') &
(room cut;   stubs; cp "$Z" "$D/z.zip"; Z=$D/z.zip; feed; head -c 900000 "$D/z.zip" > "$D/y" && mv "$D/y" "$D/z.zip"; run; check 'a cut-off download is refused' '[ $code = 3 ] && [[ $out == *完整，稍后* ]] && has 1') &
(room other; stubs; repack 'plutil -replace CFBundleIdentifier -string com.example.other "$D/x/Marmo.app/Contents/Info.plist"; codesign --force --sign - "$D/x/Marmo.app" 2>/dev/null'; feed; run; check 'a different app is refused' '[ $code = 3 ] && [[ $out == *文件不完整* ]] && has 1') &
(room seal;  stubs; repack 'echo "// extra" >> "$D/x/Marmo.app/Contents/Resources/rig.js"'; feed; run; check 'an app with a broken seal is refused' '[ $code = 3 ] && [[ $out == *文件不完整* ]] && has 1') &
(room dead;  alive=0; stubs; feed; run; check 'a version that does not start is rolled back and remembered' '[ $code = 2 ] && has 1 && [ "$(cat "$D/badBuild")" = $new ] && [ $(grep -c "^open" "$D/log") -ge 2 ]') &
(room lock;  stubs; feed; chmod a-w "$D/apps"; run; chmod u+w "$D/apps"; check 'a folder without write access is reported, not half changed' '[ $code = 3 ] && [[ $out == *没有权限* ]] && has 1') &
(room http;  stubs; MARMO_SIGNING_KEY=$(cat "$T/good") MARMO_ZIP=$Z MARMO_ZIP_URL=http://127.0.0.1:9/x.zip node scripts/release.cjs "$D/update.json" >/dev/null; run; check 'an unencrypted download address is refused' '[ $code = 3 ] && [[ $out == *不安全* ]] && has 1') &
wait; [ ! -e "$T/bad" ]
