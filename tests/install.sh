#!/bin/bash
# bash tests/install.sh [base url] -> runs web/i against a temporary folder. Never touches the real app or its settings.
set -u
cd "$(dirname "$0")/.."; base=${1:-file://$PWD/site}; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; bad=0
mkdir -p "$T/bin" "$T/apps"
for c in pkill pgrep open defaults; do printf '#!/bin/sh\necho "%s $*" >> "%s/log"\n[ %s != pgrep ]\n' $c "$T" $c > "$T/bin/$c"; done; chmod +x "$T"/bin/*
if [ -n "${1:-}" ]; then curl -fsSL "$base/i" -o "$T/raw" || exit 1; else cp web/i "$T/raw"; fi
sed "s#^site=.*#site=$base#;s#^apps=.*#apps=$T/apps#" "$T/raw" > "$T/i"
run(){ : > "$T/log"; out=$(HOME="$T" PATH="$T/bin:$PATH" sh -s "$@" < "$T/i" 2>&1); code=$?; }
check(){ if eval "$2"; then echo "PASS $1"; else echo "FAIL $1 :: $code $out"; bad=1; fi; }
A=$T/apps/Marmo.app
run red;       check 'unknown colour is refused' '[ $code = 1 ] && [ ! -e $A ] && [ ! -s $T/log ]'
run uninstall; check 'uninstall without an app says so' '[ $code = 1 ] && [ ! -s $T/log ]'
run penguin-night;       check 'installs, sets the colour, opens' '[ $code = 0 ] && codesign --verify --deep $A && grep -q "companion -int 3" $T/log && grep -q "^open $A" $T/log'
check 'installed app draws' '"$A/Contents/MacOS/Marmo" --render >$T/r 2>&1 && ! grep -q FAIL $T/r'
for pair in penguin:0 penguin-mint:1 penguin-berry:2 penguin-night:3 corgi:4 corgi-cocoa:5 corgi-cream:6 corgi-slate:7 lemon:8 peach:9 mint:10 sky:11 grape:12 berry:13 orange:14 milk:15; do
  run "${pair%:*}"; check "select ${pair%:*}" "[ \$code = 0 ] && grep -q 'companion -int ${pair#*:}' \$T/log"
done
touch "$A/old"; run; check 'update replaces it and keeps the colour' '[ $code = 0 ] && [ ! -e $A/old ] && ! grep -q "defaults write" $T/log'
run uninstall; check 'uninstall removes it' '[ $code = 0 ] && [ ! -e $A ]'
mkdir -p "$A/Contents"; echo mine > "$A/Contents/keep"; run penguin-night; check 'another app with that name is left alone' '[ $code = 1 ] && [ -e $A/Contents/keep ] && [ ! -s $T/log ]'
rm -rf "$A"; head -c $(($(wc -c < "$T/i")*3/4)) "$T/i" > "$T/half"; : > "$T/log"; out=$(PATH="$T/bin:$PATH" sh < "$T/half" 2>&1); code=$?; check 'a cut-off script does nothing' '[ ! -e $A ] && [ ! -s $T/log ]'
if [ -z "${1:-}" ]; then mkdir "$T/bad"; head -c 5000 site/Marmo-Mac.zip > "$T/bad/Marmo-Mac.zip"; cp site/Marmo-Mac.zip.sha256 "$T/bad/"; sed -i '' "s#^site=.*#site=file://$T/bad#" "$T/i"; run penguin-night; check 'a damaged download is refused' '[ $code = 1 ] && [ ! -e $A ] && [ ! -s $T/log ]'; fi
exit $bad
