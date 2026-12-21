# Ginno Animation Gallery

三个可以离线使用的 Three.js 互动场景。所有角色均为模拟数据，页面不依赖 Ginno 客户端、API 或外部素材服务。

## 打开画廊

在 [单文件版本](docs/index.html) 页面点击 **Download raw file**，保存后用支持 WebGL 2 的浏览器打开。默认展示自行车赛道，在地址末尾加 `#orbit` 可直达暮金星环，`#tidal-lanterns` 打开潮汐灯海。

点击编号选中角色，右下角可以切换 3、6、9 或 12 个角色。三个场景共用播放状态，并遵循系统的减少动态效果设置。

### 01 · 自行车赛道

三车道微缩自行车场。骑手按速度和间距变道，车轮和脚踏随行驶距离转动。

![自行车赛道](docs/cycling.jpg)

### 02 · 暮金星环

侧光照亮行星云带和尘埃环。飞行器和停靠的角色分轨排列，选中角色后可以进入飞船近景。

![暮金星环](docs/orbit.jpg)

### Kestrel · 隼式运输艇

点击「飞船近景」，拖动旋转，滚轮缩放。暂停后仍可手动观察船体。返回轨道可以继续查看编队。

![飞船近景](docs/kestrel.jpg)

### 03 · 潮汐灯海 · Tidal Lanterns

深海斜光下，水母收伞、滑行、舒展触须。选中编号会点亮金色光环。查看 [安装与开发说明](plugins/tidal-lanterns/README.md)。

![潮汐灯海全景](docs/tidal-lanterns.jpg)

将 [manifest.json](plugins/tidal-lanterns/manifest.json) 和 [scene.mjs](plugins/tidal-lanterns/scene.mjs) 的原始文件放在 `${GINNO_HOME:-$HOME/.ginno}/scenes/tidal-lanterns/`，重开「今日会话」并选择「潮汐灯海」。需要支持外部 WebGL 场景的 Ginno。

## 作为 Ginno 插件安装

`plugins/cycling/` 与 `plugins/tidal-lanterns/` 都是可直接安装的 Ginno 场景插件。把需要的目录放进 Ginno 的场景目录，然后打开「今日会话」弹窗，在右上角的下拉框里选择。

```sh
mkdir -p ~/.ginno/scenes
cp -R plugins/cycling ~/.ginno/scenes/
cp -R plugins/tidal-lanterns ~/.ginno/scenes/
```

场景在 Ginno 的沙箱里运行。Worker 中没有页面、存储和网络，只有坐标和画面回到宿主。星环目前仍是 Ginno 的内置场景，不在这个仓库里分发。

## 本地开发

建议使用 Node.js 22.12+ 和 pnpm 9.15.1。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

`src/main.ts` 管理场景切换、角色数据与时钟。自行车模型和运动逻辑在 `raceScene.ts` 与 `raceTrack.ts`。星系渲染在 `orbitThree.ts`，飞船模型在 `courier.ts`，近景控制在 `inspectCourier.ts`。

## 验证与生成单文件

```sh
pnpm test
pnpm build
```

`pnpm build:plugin` 重新生成自行车插件，`pnpm build:tidal` 重新生成潮汐灯海插件。构建生成 `dist/index.html`。要刷新截图，在本机 Python 虚拟环境安装 Playwright 后运行以下命令。测试在 Chromium 离线模式下打开构建文件，覆盖三个场景、暂停播放、近景旋转缩放和窄屏布局。

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/gallery.py
cp dist/index.html docs/index.html
TIDE_SHOTS=1 python tests/tidal.py
```

## 来源与许可

动画源自 [Ginno](https://github.com/robscc/ginno)，保留原 MIT 许可。Three.js 及其附加模块的许可见 [THREE-LICENSE](THREE-LICENSE)。
