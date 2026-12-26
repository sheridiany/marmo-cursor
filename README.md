# Marmo 鼠标小队

**给你的鼠标挑个小伙伴。**

Marmo（中文名「鼠标小队」）是一款免费开源的 3D 交互式鼠标伙伴应用。你移动鼠标，它跟着跑。你敲键盘，它也跟着敲。可以在浏览器里试玩、装到 Mac，或嵌入自己的网站。

[官网](https://marmo.oofy.si/) · [在线试玩](https://marmo.oofy.si/play.html) · [Agent 接入指南](https://marmo.oofy.si/ai) · [MIT 许可](LICENSE)

- 桌面版：macOS 14 以上，Apple 芯片。`⌃⌥⌘M` 随时暂停并恢复箭头。
- 你打字，它也敲键盘；你用麦克风，它也动嘴，不出声。只看按键次数和麦克风开没开，不读内容，不录音，菜单栏里可以关。
- 网页版：任何支持 WebGL 2 的浏览器。

## 小队成员

默认伙伴是戴圆眼镜的柠檬土拨鼠，可选 8 种毛色。冰蓝企鹅戴着黄色贝雷帽，柯基系着绿领巾，小熊猫挂着金铃铛。点击下表中的名字直接试玩，连点七下或按 `2` 看它的招牌动作。

| 伙伴 | 招牌动作 | 投喂 | 安装参数 / data-coat |
| --- | --- | --- | --- |
| [柠檬土拨鼠](https://marmo.oofy.si/play.html?pet=marmot) | 尖叫 | 饼干 | `lemon` |
| [冰蓝企鹅](https://marmo.oofy.si/play.html?pet=penguin) | 转圈滑 | 小鱼 | `penguin` |
| [绿领巾柯基](https://marmo.oofy.si/play.html?pet=corgi) | 扭屁股 | 骨头 | `corgi` |
| [金铃铛小熊猫](https://marmo.oofy.si/play.html?pet=redpanda) | 举手吓人 | 竹子 | `redpanda` |

![鼠标小队](web/og.png)

## 放进你的网站

把这句话发给你的 Agent：

> 请阅读 https://marmo.oofy.si/ai ，把 Marmo 鼠标小队加到我的网站：选择柠檬土拨鼠（lemon），大小 92，跟着鼠标走。

或者自己贴一行：

```html
<script src="https://marmo.oofy.si/marmo.js" data-coat="lemon" data-size="92" data-mode="follow" defer></script>
```

玩法有三种：`follow` 跟着鼠标，`corner` 站在右下角，`inline` 站在页面里。全部选项见 [`web/llms.txt`](web/llms.txt)。

## 装到 Mac

```sh
curl -fsSL https://marmo.oofy.si/i | sh            # 安装或更新
curl -fsSL https://marmo.oofy.si/i | sh -s sky     # 选择伙伴或毛色
curl -fsSL https://marmo.oofy.si/i | sh -s uninstall
```

伙伴和毛色：`penguin` `corgi` `redpanda` `lemon` `peach` `mint` `sky` `grape` `berry` `orange` `milk`。脚本是 [`web/i`](web/i)，会核对 SHA-256，不需要管理员密码。

或者发给你的 Agent：

> 请阅读 https://marmo.oofy.si/ai ，帮我把 Marmo 鼠标小队装到这台 Mac，选择柠檬土拨鼠（lemon）。

也可以从 [官网](https://marmo.oofy.si/#get) 下载，解压后拖进“应用程序”。应用没有付费的苹果签名，这样装的第一次打开要到“系统设置 → 隐私与安全性”点“仍要打开”。

## 目录

| 位置 | 内容 |
|---|---|
| `design/looks/cub.js` | 身体、脸和比例 |
| `design/pets/` | 企鹅、柯基和小熊猫的模型与骨骼参数 |
| `design/looks/bright.js` | 8 种颜色和配饰，想改样子从这里开始 |
| `web/rig.js` | 全部动作：通道、弹簧、骨骼解算。网页和桌面用同一份 |
| `web/view.js`、`mac/Marmo.metal` | 渲染：贴纸描边、地面阴影 |
| `web/index.html`、`web/play.html` | 官网、模拟页 |
| `ui/ui.css` | 界面组件和颜色，用 `scripts/ui.sh` 生成 `web/ui.css` |
| `web/embed.js`、`web/llms.txt` | 给别的网站用的 `marmo.js`；写给 Agent 的说明，网址 `/ai` |
| `web/i` | 一行命令的安装脚本，网址 `/i` |
| `mac/` | 桌面版，Swift + Metal |

## 自己动手

需要 Node 20、Google Chrome，桌面版还需要 Xcode 命令行工具。

```sh
npm install
npm run bake   # 由代码生成模型和图标
npm run app    # 生成 dist/Marmo.app
npm run site   # 生成 site/，放到任意静态服务器即可
npm test
```

加一种颜色：在 `design/looks/bright.js` 的 `C` 里加一行，再运行 `npm run bake`。

桌面版用了一个系统未公开的接口在后台隐藏箭头（见 `mac/Cursor.swift`）。接口不可用时会自动保留系统箭头。

标题字体是资源圆体 CN Heavy 的子集，采用 SIL Open Font License 1.1。界面组件来自 [Basecoat](https://basecoatui.com)（MIT）。
