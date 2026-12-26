#!/bin/sh
# Marmo 鼠标小队，装到 Mac 桌面。https://marmo.oofy.si
#   安装或更新  curl -fsSL https://marmo.oofy.si/i | sh
#   选择伙伴或配色  curl -fsSL https://marmo.oofy.si/i | sh -s penguin-mint
#   卸载        curl -fsSL https://marmo.oofy.si/i | sh -s uninstall
set -eu
site=https://marmo.oofy.si
id=studio.marmo.cursor
apps=/Applications
stop(){ echo "Marmo: $1" >&2; exit 1; }
ours(){ [ "$(plutil -extract CFBundleIdentifier raw "$1/Contents/Info.plist" 2>/dev/null)" = "$id" ]; }
quit(){ pkill -x Marmo || return 0; n=0; while pgrep -x Marmo >/dev/null && [ $n -lt 20 ]; do sleep .2; n=$((n+1)); done; }

main(){
  coat=
  case "${1:-}" in
    '') ;;
    penguin) coat=0;; penguin-mint) coat=1;; penguin-berry) coat=2;; penguin-night) coat=3;;
    corgi) coat=4;; corgi-cocoa) coat=5;; corgi-cream) coat=6;; corgi-slate) coat=7;;
    lemon) coat=8;; peach) coat=9;; mint) coat=10;; sky) coat=11;; grape) coat=12;; berry) coat=13;; orange) coat=14;; milk) coat=15;;
    uninstall) ;;
    *) stop "不认识“$1”。伙伴和配色可选 penguin penguin-mint penguin-berry penguin-night corgi corgi-cocoa corgi-cream corgi-slate lemon peach mint sky grape berry orange milk，卸载用 uninstall。";;
  esac
  [ "$(uname -s)" = Darwin ] || stop "桌面版只支持 Mac。网页版：$site/play.html"
  [ -w "$apps" ] || apps="$HOME/Applications"
  app="$apps/Marmo.app"
  if [ -e "$app" ]; then ours "$app" || stop "$app 是另一个应用，没有动它。"; fi

  if [ "${1:-}" = uninstall ]; then
    [ -e "$app" ] || stop "没有找到 $app。"
    quit; rm -rf "$app"; defaults delete "$id" 2>/dev/null || true
    echo "已卸载，鼠标箭头回来了。"; return
  fi

  [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" = 1 ] || stop "需要 Apple 芯片的 Mac。网页版：$site/play.html"
  [ "$(sw_vers -productVersion | cut -d. -f1)" -ge 14 ] || stop "需要 macOS 14 或更新。"

  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; cd "$tmp"
  echo "正在下载鼠标小队……"
  curl -fsSL --retry 3 -O "$site/Marmo-Mac.zip.sha256"
  curl -fL --progress-bar --retry 3 -o Marmo-Mac.zip "$site/Marmo-Mac.zip?v=$(cut -c1-12 Marmo-Mac.zip.sha256)" # never an older cached copy
  shasum -a 256 -c Marmo-Mac.zip.sha256 >/dev/null 2>&1 || stop "文件没有下载完整，请再试一次。"
  ditto -x -k Marmo-Mac.zip .
  codesign --verify --deep Marmo.app || stop "应用文件已损坏，没有安装。"

  quit; mkdir -p "$apps"; rm -rf "$app"; ditto Marmo.app "$app"
  [ -z "$coat" ] || defaults write "$id" companion -int "$coat"
  open "$app"
  echo "装好了：$app"
  echo "按 ⌃⌥⌘M 随时换回箭头。伙伴、大小、声音和退出在菜单栏的小脑袋里。"
}
main "$@" # 放在最后：下载中断时什么都不会执行
