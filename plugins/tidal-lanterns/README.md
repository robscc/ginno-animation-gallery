# 潮汐灯海 · Tidal Lanterns

12 只水母共享一张参数网格。顶点着色器把网格展开成十二瓣伞缘、内腔、四条褶边口腕和十六条细触须。收缩波从伞缘向下传播，片元着色器按表面法线叠加边缘光、径向脉络和珠点。水面光束、悬浮颗粒与远处海岭形成纵深。金环表示选中。

| 状态 | 识别方式 |
| --- | --- |
| running | 青蓝或粉色，收伞推进，侧倾漂游 |
| waiting | 琥珀色，触须半展，轻微上下浮动 |
| finished | 薰衣草色，口腕收短，触须向外开成花冠 |
| failed | 珊瑚红，侧倒、缩须，弱收缩 |
| idle | 灰蓝色，触须垂拢，静止 |

宿主暂停或开启减少动态效果时，静态姿态仍区分状态。没有运行会话时，宿主可以停帧。

![五种状态](../../docs/tidal-states.jpg)
![小屏满载](../../docs/tidal-mobile.jpg)
![隔离宿主](../../docs/host.png)

## 安装

需要支持 `webgl` 的 Ginno 和 WebGL 2。只复制同目录的两个文件。在 Gallery 仓库根目录执行以下命令，新目录已存在时先自行检查旧版本。

```sh
target="${GINNO_HOME:-$HOME/.ginno}/scenes/tidal-lanterns"
mkdir -p "$(dirname "$target")" && mkdir "$target" && cp plugins/tidal-lanterns/{manifest.json,scene.mjs} "$target/"
```

重开「今日会话」，从场景菜单选择「潮汐灯海」。离线预览可打开 `docs/index.html#tidal-lanterns`。插件和 Gallery 都调用 `tide.ts`，`source.ts` 只负责注册。Three.js 许可见 [THREE-LICENSE](../../THREE-LICENSE)。

## 回归

在仓库根目录安装锁定依赖后，用 `pnpm build:tidal` 重建单文件。`pnpm build` 同时检查类型并生成离线页面。更新 `docs/index.html` 后运行 `pnpm test` 和 `python tests/tidal.py`。后者在 Chromium Worker 中执行打包文件，并在四种窗口下验证离线页面。设置 `TIDE_SHOTS=1` 可更新截图。

宿主回归依赖独立的 Ginno 源码检出、已构建的 `apps/web/out`、uv 和 Chromium。设置 `GINNO_REPO` 指向该检出，从 Gallery 根目录运行下列命令。测试会使用脚本化模型驱动真实会话，只向临时目录安装插件。

```sh
gallery="$PWD"
cd "$GINNO_REPO/packages/runtime" || exit 1
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$HOME/Library/Caches/ms-playwright}"
export UV_CACHE_DIR="$(uv cache dir)" UV_PYTHON_INSTALL_DIR="$(uv python dir)"
sandbox="$(mktemp -d)" || exit 1
HOME="$sandbox" GINNO_HOME="$sandbox/.ginno" PYTHONPATH="$PWD/tests/e2e" \
GINNO_E2E_RUNTIME=source GINNO_E2E_STRICT=1 uv run --locked --group test --extra docs \
pytest -c pyproject.toml -q tests/e2e/test_packaged_ui_session_race.py "$gallery/tests/tidal_host.py"
```

Linux 请预先设置 `PLAYWRIGHT_BROWSERS_PATH` 为本机浏览器缓存目录。`TIDE_OUTPUT` 可指定宿主截图的输出目录，默认保存在测试临时目录中。
