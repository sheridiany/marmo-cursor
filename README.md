# Marmo 鼠标小队

**给你的鼠标挑个小伙伴。**

Marmo（中文名「鼠标小队」）是一款 3D 交互式鼠标伙伴应用。轻点时它伸爪按下，按住拖动它会一直跟着，松开再收爪。你移动鼠标，它跟着跑。你敲键盘，它也跟着敲。可以在浏览器里试玩、装到 Mac，或嵌入自己的网站。

[官网](https://marmo.oofy.si/) · [在线试玩](https://marmo.oofy.si/play.html) · [Agent 接入指南](https://marmo.oofy.si/ai)

Marmo 的灵感来自 [Cat cursor](https://cat-cursor-xi.vercel.app/)。喜欢那只追着鼠标跑的小猫，欢迎[前往原作官网购买](https://www.catcursor.space/)，支持原作者继续创作。

- 桌面版：macOS 14 以上，Apple 芯片。`⌃⌥⌘M` 随时暂停并恢复箭头。
- 你打字，它也敲键盘；你用麦克风，它也动嘴，不出声。只看按键次数和麦克风开没开，不读内容，不录音，菜单栏里可以关。
- 网页版：任何支持 WebGL 2 的浏览器。


## 菜单栏与叫声

菜单栏显示当前伙伴的头像。点击头像，可在「伙伴与配色」中查看 16 个小头像，在「叫声与音量」中选静音、轻声、适中或响亮。试听只播放一次，不改变静音设置。

土拨鼠、企鹅和柯基各有招手、撒娇、招牌动作、探头四段叫声。原声由豆包 Seed Audio 1.5 生成，经过分段、均衡和音量调整。应用和试玩页直接播放打包的音频，无需 API 密钥。打开麦克风和普通点击依然不会发出叫声。

### 1.3 的小变化

- 光标挪一点，它会先朝那边看。按住拖动时，前爪按在落点，后脚交替跟上。靠近屏幕边缘时轻微晃动，身体会保持朝向。
- 实际打字时，敲击节奏取决于输入间隔。麦克风开启后，它会在说话和歪头倾听之间切换。动作按时间编排，应用不读取语音或键入的内容。
- 首页和试玩页按需加载当前伙伴。自托管的单文件嵌入包仍包含全部伙伴，使用时才解码选中的模型。
- Mac 端只保留当前动物的模型缓冲区。打盹时减少绘制，移动或点击会立即恢复跟随。使用 `node tests/life.cjs` 检查这些行为。

## 小队成员

官网首次访问默认选中柠檬土拨鼠，再次访问时记住上次选择。土拨鼠八种配色，企鹅和柯基各四种。点名字直接试玩，连点七下或按 `2` 看拿手好戏。

| 伙伴 | 招牌动作 | 零食 | 配色参数 |
|---|---|---|---|
| [柠檬土拨鼠](https://marmo.oofy.si/play.html?pet=lemon) | 尖叫 | 饼干 | `lemon` |
| [蜜桃土拨鼠](https://marmo.oofy.si/play.html?pet=peach) | 尖叫 | 饼干 | `peach` |
| [薄荷土拨鼠](https://marmo.oofy.si/play.html?pet=mint) | 尖叫 | 饼干 | `mint` |
| [晴空土拨鼠](https://marmo.oofy.si/play.html?pet=sky) | 尖叫 | 饼干 | `sky` |
| [葡萄土拨鼠](https://marmo.oofy.si/play.html?pet=grape) | 尖叫 | 饼干 | `grape` |
| [草莓土拨鼠](https://marmo.oofy.si/play.html?pet=berry) | 尖叫 | 饼干 | `berry` |
| [橘子土拨鼠](https://marmo.oofy.si/play.html?pet=orange) | 尖叫 | 饼干 | `orange` |
| [牛奶土拨鼠](https://marmo.oofy.si/play.html?pet=milk) | 尖叫 | 饼干 | `milk` |
| [冰蓝企鹅](https://marmo.oofy.si/play.html?pet=penguin) | 转圈滑 | 小鱼 | `penguin` |
| [薄荷企鹅](https://marmo.oofy.si/play.html?pet=penguin-mint) | 转圈滑 | 小鱼 | `penguin-mint` |
| [莓果企鹅](https://marmo.oofy.si/play.html?pet=penguin-berry) | 转圈滑 | 小鱼 | `penguin-berry` |
| [极夜企鹅](https://marmo.oofy.si/play.html?pet=penguin-night) | 转圈滑 | 小鱼 | `penguin-night` |
| [黄油柯基](https://marmo.oofy.si/play.html?pet=corgi) | 扭屁股 | 骨头 | `corgi` |
| [可可柯基](https://marmo.oofy.si/play.html?pet=corgi-cocoa) | 扭屁股 | 骨头 | `corgi-cocoa` |
| [奶油柯基](https://marmo.oofy.si/play.html?pet=corgi-cream) | 扭屁股 | 骨头 | `corgi-cream` |
| [烟灰柯基](https://marmo.oofy.si/play.html?pet=corgi-slate) | 扭屁股 | 骨头 | `corgi-slate` |

![鼠标小队](web/og.png)

## 放进你的网站

把这句话发给你的 Agent：

> 请阅读 https://marmo.oofy.si/ai ，把 Marmo 鼠标小队加到我的网站：选择冰蓝企鹅（penguin），大小 92，跟着鼠标走。

或者自己贴一行：

```html
<script src="https://marmo.oofy.si/marmo.js?v=416b56067042" data-coat="penguin" data-size="92" data-mode="follow" defer></script>
```

玩法有三种：`follow` 跟着鼠标，`corner` 站在右下角，`inline` 站在页面里。全部选项见 [`web/llms.txt`](web/llms.txt)。

## 装到 Mac

```sh
curl -fsSL https://marmo.oofy.si/i | sh            # 安装或更新
curl -fsSL https://marmo.oofy.si/i | sh -s corgi-cream     # 选择伙伴或毛色
curl -fsSL https://marmo.oofy.si/i | sh -s uninstall
```

参数见上表。脚本是 [`web/i`](web/i)，会核对 SHA-256，不需要管理员密码。

1.4 起会自动更新：后台下载并核对新版，等你离开电脑三分钟再替换，伙伴、配色和设置都保留。可以在菜单栏关掉“自动更新”，改用“检查更新”。1.3.1 和更早的版本要先用上面的命令更新一次。

或者发给你的 Agent：

> 请阅读 https://marmo.oofy.si/ai ，帮我把 Marmo 鼠标小队装到这台 Mac，选择冰蓝企鹅（penguin）。

也可以从 [官网](https://marmo.oofy.si/#get) 下载，解压后拖进“应用程序”。应用没有付费的苹果签名，这样装的第一次打开要到“系统设置 → 隐私与安全性”点“仍要打开”。

## 目录

| 位置 | 内容 |
|---|---|
| `design/pets/` | 企鹅和柯基的模型与骨骼参数 |
| `design/looks/bright.js` | 土拨鼠的八种配色和配饰 |
| `design/pets.js` | 小队成员与企鹅、柯基的配色，想改样子从这里开始 |
| `web/rig.js` | 全部动作：通道、弹簧、骨骼解算。网页和桌面用同一份 |
| `web/view.js`、`mac/Marmo.metal` | 渲染：贴纸描边、地面阴影 |
| `web/index.html`、`web/play.html` | 官网、模拟页 |
| `ui/ui.css` | 界面组件和颜色，用 `scripts/ui.sh` 生成 `web/ui.css` |
| `web/embed.js`、`web/llms.txt` | 给别的网站用的 `marmo.js`；写给 Agent 的说明，网址 `/ai` |
| `web/i` | 一行命令的安装脚本，网址 `/i` |
| `mac/` | 桌面版，Swift + Metal；`mac/Updater.swift` 是自动更新 |

## 自己动手

需要 Node 20、Google Chrome，桌面版还需要 Xcode 命令行工具。

```sh
npm install
npm run bake   # 由代码生成模型和图标
npm run app    # 生成 dist/Marmo.app
npm run site   # 生成 site/，放到任意静态服务器即可
npm test
```

发布新版：改 `mac/Info.plist` 的版本号和构建号、`mac/NOTES` 的更新说明，再依次运行 `app` 和 `site`。`site/update.json` 是签过名的更新清单，私钥只在维护者的钥匙串里（`marmo-update-key`），公钥写在 `mac/Updater.swift`。自己发布分支版本时，用 `node scripts/release.cjs --new-key` 换成自己的密钥，并改掉 `mac/Updater.swift` 里的清单地址。

调整配色时，修改 `design/pets.js` 中对应的颜色值，再运行 `npm run bake`。

桌面版用了一个系统未公开的接口在后台隐藏箭头（见 `mac/Cursor.swift`）。接口不可用时会自动保留系统箭头。

标题字体是资源圆体 CN Heavy 的子集，采用 SIL Open Font License 1.1。界面组件来自 [Basecoat](https://basecoatui.com)（MIT）。
