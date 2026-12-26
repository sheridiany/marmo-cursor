#!/bin/sh
# Marmo 鼠标小队，装到 Mac 桌面。源代码 https://github.com/sheridiany/marmo-cursor
#   安装或更新  curl -fsSL https://marmo.oofy.si/i | sh
#   选择伙伴或毛色  curl -fsSL https://marmo.oofy.si/i | sh -s sky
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
    lemon) coat=0;; peach) coat=1;; mint) coat=2;; sky) coat=3;; grape) coat=4;; berry) coat=5;; orange) coat=6;; milk) coat=7;;
    penguin) coat=8;; corgi) coat=9;; redpanda) coat=10;;
    uninstall) ;;
    *) stop "不认识“$1”。伙伴和毛色可选 lemon peach mint sky grape berry orange milk penguin corgi redpanda，卸载用 uninstall。";;
  esac
  [ "$(uname -s)" = Darwin ] || stop "桌面版只支持 Mac。网页版：$site/play"
  [ -w "$apps" ] || apps="$HOME/Applications"
  app="$apps/Marmo.app"
  if [ -e "$app" ]; then ours "$app" || stop "$app 是另一个应用，没有动它。"; fi

  if [ "${1:-}" = uninstall ]; then
    [ -e "$app" ] || stop "没有找到 $app。"
    quit; rm -rf "$app"; defaults delete "$id" 2>/dev/null || true
    echo "已卸载，鼠标箭头回来了。"; return
  fi

  [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" = 1 ] || stop "需要 Apple 芯片的 Mac。网页版：$site/play"
  [ "$(sw_vers -productVersion | cut -d. -f1)" -ge 14 ] || stop "需要 macOS 14 或更新。"

  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; cd "$tmp"
  echo "正在下载鼠标小队……"
  curl -fsSL --retry 3 -O "$site/Marmo-Mac.zip.sha256"
  curl -fL --progress-bar --retry 3 -o Marmo-Mac.zip "$site/Marmo-Mac.zip?v=$(cut -c1-12 Marmo-Mac.zip.sha256)" # never an older cached copy
  shasum -a 256 -c Marmo-Mac.zip.sha256 >/dev/null 2>&1 || stop "文件没有下载完整，请再试一次。"
  ditto -x -k Marmo-Mac.zip .
  codesign --verify --deep Marmo.app || stop "应用文件已损坏，没有安装。"

  quit; mkdir -p "$apps"; rm -rf "$app"; ditto Marmo.app "$app"
  [ -z "$coat" ] || defaults write "$id" coat -int "$coat"
  open "$app"
  echo "装好了：$app"
  echo "按 ⌃⌥⌘M 随时换回箭头。伙伴、大小、声音和退出在菜单栏的小脑袋里。"
}
main "$@" # 放在最后：下载中断时什么都不会执行
