# 给下一位 Agent 的交接说明

## 项目位置与用途

- 当前项目：`C:\Users\chenj\Desktop\新增資料夾 (2)\portfolio`
- 旧位置 `C:\Users\chenj\Desktop\portfolio` 已不适用。
- 这是陈俊丞（Jax）的大学面试作品集，展示真实的摄影、合成、剪辑、VFX 和动效作品。
- 原生 HTML / CSS / JavaScript，无框架、无构建步骤。请先阅读现有实现再修改。

## 用户想要什么

1. 参考 https://activetheory.net/ 的空间浏览与滚动体验，视觉保持简约、偏数码媒体。
2. 作品区必须是 **垂直 DNA 螺旋**：绕竖直轴旋转、上下推进、有前后景深；不要改回横向轮播。
3. 首页、作品展厅、作品索引、个人介绍之间要有连续过渡；点击导航也要有切换反馈。
4. 下滑后再上滑，动画和容器位置都应还原；不能出现首页消失、空白或固定位置偏移。
5. 图片和视频保留原比例，包括横图、4:3、正方形、竖图；打开作品要有简短介绍。
6. 保留可用的视频播放、作品管理后台、中英切换和简历下载。
7. 用户明确要求 **先提供可体验的预览，看过后才决定部署**。本轮没有推送或部署，也没有获得后续部署授权。
8. 用户指定使用 `design-taste-frontend` 技能；本机路径为 `C:\Users\chenj\.codex\skills\design-taste-frontend\SKILL.md`。

## 下一位 Agent 应该做什么

- 先看实际网页并来回滚动，特别检查首页与 DNA 展厅的交接、展厅退出到索引、导航切换和手机效果。
- 根据用户接下来的具体反馈继续优化，避免仅凭代码宣布视觉完成。
- 当前入口为浅色个人标识与真实作品，展厅为深色背景，索引为白色；这些是当前预览状态，不代表用户已确认最终设计。
- 可继续收敛字体层级、加强作品介绍和章节衔接；不要编造奖项、客户、成绩或团队职责。
- 修改后提供本地预览。不要为了生成预览卡片而发布 Sites，也不要点击后台 Publish 进行测试。

## 先读这些文件

| 文件 | 作用 |
| --- | --- |
| `index.html` | 前台入口、章节结构、导航、作品详情 dialog |
| `css/fonts.css` | 本地 Archivo 字体 |
| `css/digital.css` | 基础布局与旧样式 |
| `css/exhibition.css` | 展厅和详情布局 |
| `css/scene.css` | 空间入口、螺旋尺寸、原生 sticky 容器 |
| `css/transitions.css` | 最后加载的视觉覆盖、深色展厅、章节过渡层 |
| `js/scene.js` | 首页线框与作品图、首页滚动动画 |
| `js/exhibition.js` | 垂直螺旋坐标、滚动进度、拖动与键盘导航 |
| `js/transitions.js` | 章节进入/退出、导航遮幕、快速点击打断、减少动态模式 |
| `js/main.js` | 手机菜单、基础导航、简历链接、布局刷新 |
| `js/works.js` | 作品数据、筛选、详情、视频播放与错误恢复 |
| `js/i18n.js` | 英文/繁体中文切换 |
| `data/works.json` | 在线作品数据，当前有 23 个作品 |
| `data/works.js` | 离线数据快照，需与 JSON 同步 |
| `admin.html`、`js/admin.js`、`js/github.js` | GitHub 作品管理、上传和发布 |
| `README.md` | 启动与后台操作说明 |
| `TRANSITIONS-REVIEW.md` | 最近一次技能检查、视觉评审与保留提醒 |

样式按上述 CSS 顺序层叠。修改前检查实际生效规则，避免继续堆叠互相覆盖的样式。
旧的 `css/portfolio.css`、`js/gallery.js` 等文件可能未被当前入口加载，先查 script/link 再修改。
`js/ascii-text.js`、`js/infinite-menu.js`、`js/infinite-menu-atlas.js` 是原先留在工作区的文件，不要误删；atlas 文件很大，不要整文件输出。

## 关键实现与踩过的坑

- 两个场景现在都用 **CSS sticky** 保持容器位置，ScrollTrigger 只控制动画进度。此前 GSAP pin 在媒体加载/布局刷新后会缓存错误位置，导致回顶部仍然空白。不要未经验证改回旧方案。
- 首页使用明确的 from/to 状态，回到起点要恢复文字、图像和透明度。
- 展厅的滚动、按钮和拖动共用一个进度。不要让手动切换后下一次滚动跳回旧作品。
- `CCSGallery.getScrollTrigger()` / `getPosition()` / `goTo(index)` 是当前调试接口。
- `works:render` 在语言切换时也会发生；不得因此重复创建 sticky 容器或把当前滚动进度清零。
- `.chapter-arrival` 和 `.chapter-departure` 是独立动画层；不要把过渡 transform 加到 sticky 容器上。
- 横向移动整条邮箱曾造成手机页面横向溢出，现已改为纵向进入。
- 减少动态模式、短横屏和缺少 GSAP 时仍需可读可操作；普通滚动不拦截 wheel。
- 详情使用原生 dialog，注意 Escape、焦点恢复和关闭后保留滚动位置。
- 两个丢失的视频 `assets/videos/video-01.mp4`、`assets/videos/vfx-01.mp4` 已从 Git 历史恢复并转成 H.264/AAC；请保留。
- 项目路径有中文和空格；本地预览服务器已经修复文件 URL 解码，新增脚本也应正确处理这些路径。

## 本地预览

在项目目录运行：

```powershell
node tools/preview-server.mjs
```

或者双击 `preview.bat`（包含 Node 未在 PATH 时的备用查找）。

- 前台：http://127.0.0.1:8080/
- 后台：http://127.0.0.1:8080/admin.html
- 当前预览链接：http://127.0.0.1:8080/?v=chapter-transitions

已有服务时直接复用。服务支持视频 Range 请求和拖动进度，不要用不支持 Range 的临时服务误判视频故障。
本机备用 Node：`C:\Users\chenj\.workbuddy\binaries\node\versions\22.22.2-6\node.exe`。

## 修改后检查

```powershell
node --check js/transitions.js
node tools/smoke_i18n.mjs
node tools/smoke_works.mjs
python tools/check_i18n.py
git diff --check
```

`node tools/check_portfolio.mjs` 还需要预览服务与专用 Chrome CDP（默认 9333），不要连接或关闭用户自己的浏览器。
检查真实滚动、反向还原、DNA 景深、详情、8 个视频的播放/跳转、手机触摸、中英切换、减少动态模式与无脚本回退。
部分 smoke 工具使用本机已安装的 jsdom 路径；换机器后先检查依赖位置。

最近验证记录：

- 最近完整浏览器回归 104/108，四项为手机横向溢出；修正邮箱进入方向后，最终专项 13/13 通过，包含五种宽度溢出、导航遮幕、连续点击和逆向恢复。没有把这次专项冒称为重跑整个套件。
- 作品/后台 smoke 81 项通过，中英切换通过。
- 技能 inspect 最终在 1440 / 768 / 390 为 0 FAIL、3 WARN（字号数量、辅助文字颜色、首屏身份识别）；原因记录在 `TRANSITIONS-REVIEW.md`。
- 技能 scenes 检查已运行并查看桌面、手机、减少动态模式的图片。
- 直接 file:// 打开也验证了数据快照和作品呈现。

## 工作区与发布边界

工作区有大量未提交修改，其中包括用户此前留下的文件。请先 `git status`、查看差异；不要 reset、clean 或覆盖整份仓库。
`.workbuddy/`、`.taste-skill/`、`.chrome-review/` 是被忽略的本地检查资料，不应上传。历史 `DESIGN.md` 含多轮方向，当前代码和最近的评审记录更能反映现状。
先完成本地、可体验的结果，再由用户决定是否部署；仓库推送可能触发线上部署。

## 2026-10-31 本轮（新旧站合并 + 优化）

思路：旧站是"玩"，新站是"看"。把旧的性格收进**两个端点**（入口与结尾），中间展厅保持安静，避免动效互相抢戏。只搬气质层，不搬旧的结构层（旧的 About 锁定/名片已被新站的 sticky + 螺旋取代）。

已改：

| 文件 | 改动 |
| --- | --- |
| `css/identity.css`（新） | 章节跑马灯、正方形准星光标样式、页脚巨字标、滚动条细化、入口平面视差变量 |
| `index.html` | 引入 `identity.css` / `marquee.js` / `target-cursor.js`；入口与展厅之间加 `.ticker` 跑马灯带，遮住明暗硬切 |
| `css/digital.css` | `.card` 改 `display:block`（修多列基线错位）、缩略图 `object-fit:cover`、发丝描边、启用编号与两句作品简介 |
| `js/exhibition.js` | 螺旋聚焦层次：当前作品独占亮度，邻件压到 0.15–0.4；移动端纵向间距 .31→.38，桌面 .32，减少堆叠感 |
| `js/scene.js` | 平面图包一层 `.scene-plane__inner`，按指针写 `--px/--py` 做分层视差（不动滚动时间线） |
| `js/target-cursor.js` | 目标选择器换成新站结构；拖拽/弹窗时挂起；触屏直接不初始化 |

验证：`check_portfolio.mjs` 108/108、`smoke_works.mjs` 81/81、`smoke_i18n.mjs` 全过、`check_i18n.py` 0 未匹配；桌面/手机各滚一遍无异常、无横向溢出。

未搬、待用户决定：旧站的物理掉落词（`js/skill-fall.js`，依赖 `matter.min.js`）与 ASCII 涟漪（`js/ascii-ripple.js`）。建议只在结尾或入口局部出现，全域铺开会破坏画廊的静。

> 后续：ASCII 涟漪已按"只在接缝处局部出现"的思路落地，见下一节；物理掉落词仍未搬。


## 2026-10-31 第二轮（接缝系统 + 涟漪落地）

用户诉求：涟漪要做；翻到下一页要有真正的过程（元素是"过渡下去"而不是硬切）；弱化分界线；多用风格化的东西。

核心判断：**问题不在"加过渡"，在"分界线本身存在"**。之前四个色面（纸 `#f0f1ed`/`#f5f5f3`、白 `#fff`/`#fdfdfb`、炭 `#202421`/`#242c2b`/`#202724`）是硬碰硬相接，任何动画都只是给一条线加戏。所以先把"接缝"当独立构件造出来，让两个色面永远不经由一条线相接。

### 接缝的三层结构

| 层 | 元素 | 职责 |
| --- | --- | --- |
| 底层 | `.seam` 自身 `background-image` | 渐变，从上一段的底色到下一段的底色，`background-size: 100% var(--seam-fade)`，只占顶部，其余是 `background-color` 的单色底 |
| 中层 | `.seam__canvas`（`z-index: 0`） | ASCII 涟漪字符场，`mask-image` 上浓下透，让字符沉进纸里 |
| 上层 | `.seam__slate`（`z-index: 2`） | 等宽字排的排版板：章节号 + 名称 + 发丝线 + 跑马灯 |

关键约束（用户提的层级问题就出在这里）：**渐变必须是 `.seam` 自己的背景，不能用伪元素**。用伪元素做渐变时，要么 `z-index` 压住子元素，要么得给每个子元素单独 `position`，两边都会打架。把渐变写进 `background-image` 后，子元素天然画在它上面，涟漪就稳稳在最底层。

同一约束也写进了入口：`.entrance__field` = 0（`mix-blend-mode: multiply`，让字符真正"印"在纸上）、`.entrance__scene` = 1、`.entrance__identity` = 2、`.entrance__foot` = 3。

三种变体：

- `.seam--strip`：纸→炭，`--seam-fade: clamp(62px, 10vh, 152px)`。放在入口与展厅之间，取代原来的 `.ticker`。
- `.seam--wash`：炭→白，`clamp(150px, 21vh, 264px)`。放在展厅与作品列表之间，是落差最大的一处，涟漪在这里最明显。
- `.seam--flush[data-tone]`：两个浅色面之间只做极窄的色阶过渡，不画任何东西（作品→关于、关于→联络）。

配套：`.section:has(+ .seam)` 收底部 padding、`.seam + .section` 收顶部 padding，接缝吃掉两边的留白，页面上不存在"一段结束、一段开始"的位置。

### 连续性装置（弱化分界线的另一半）

分界线不只是颜色，还有"段落感"。这几件东西是跨章节不中断的，滚动时它们把页面缝成一条：

- `.rail`：右侧固定章节导轨，`mix-blend-mode: difference`，所以它在纸上是深字、在炭上是浅字，永远可读。只在 ≥1180px 且 `hover: hover` 时出现。
- `.grain`：全屏 `feTurbulence` data URI，`mix-blend-mode: overlay`，`opacity: .15`，≤900px 关掉。
- `data-kicker`（`/ Index`、`/ Biography`、`/ Correspondence`）：章节头的小编号标签，把"新的一段"翻译成"同一本书的下一页"。
- `.section__head::after`：章节头下的发丝线，`transform: scaleX(var(--head-rule))`，由 GSAP 随滚动从 0 长到 1——线是"长出来"的，不是"画好的"。

### 过渡编舞（`js/seam.js` → `choreograph()`）

包在 `gsap.matchMedia().add("(prefers-reduced-motion: no-preference)")` 里，减少动态模式自动整体失效。

- 章节标题 `h2`：`clip-path: inset(0% 0% 100% 0%) → inset(0% 0% 0% 0%)` 加 `yPercent 20 → 0`，`start: "top 96%", end: "top 64%", scrub: .5`。标题是"从下面升上来并擦开"，和"元素过渡下去"是同一套方向语言。
- 章节头的其余子元素（`.kicker`、段落）：只做短距离上浮，**不加遮罩**。曾经给整块加 `clip-path`，中途截图里一段文字被横切成两半（`r6-m-work-pre.png`），读起来像渲染故障，不像动效。
- 接缝自己的进出：`.seam__slate` 从 `y: -13` 落下、`.seam__rule` `scaleX 0 → 1` 拉开、`.seam__canvas` `yPercent -7 → 0` 且 `opacity .55 → 1`。接缝是"被压下去又浮起来"的一层膜。
- 正文与 `.footer__name`（`yPercent: 34` 上升）同属一条时间线，页脚巨字标最后落位。

`js/transitions.js` 相应瘦身，只留遮幕与展品退场；退场方向从"缩小"改成"推近"（`yPercent: -5, scale: 1.055, opacity: .22`），展品说明比画面更早更远地退出（`y: -56`），制造景深。

### 涟漪本身

`js/ascii-ripple.js` 是 FDTD 波动方程 + 等宽字形画布，之前躺在仓库里但 `index.html` 从未引用——所以"想做"却一直没出现。这一轮接入，并调了参数：

| 位置 | 参数要点 |
| --- | --- |
| 入口 `.entrance__field` | `text-opacity .048`、`resolution 2`、`sensitivity 3.1`、`refraction 7`、`drag-strength .55`、`scramble .5`、`garble-alpha .55`、`noise 0`、`vignette .7`、`max-dpr 1.5` |
| 入口→展厅 `.seam--strip` | `chars="·.,:"`、`text-opacity .16`、`noise 0`、`drag-strength 0`（只做氛围，不响应拖拽） |
| 展厅→作品 `.seam--wash` | `text-opacity .26`、`noise .02`、`scramble .55`、`garble-alpha .72`、`vignette .85` |

调参过程：一开始 `opacity .055 / sensitivity 2.2`，实测峰值只有 0.024，等于看不见。提到上表后峰值 0.036–0.044，在纸面上是"隐约有水"的程度。静止噪声（`data-noise`）必须给 0 或 0.02，否则纸面看起来像发霉。

`debug()` 确认生命周期：静止时 `{peak: 0, run: false}`，能量归零即停帧，不空转烧 CPU；`resize()` / `destroy()` 都在。

### 一个真实 bug：字符场的行尾溢出

现象：涟漪在宽度大于文字长度时，右侧出现一排零散的浅色字符，像脏点。

定位靠 1.6 倍裁切截图（`z-rest.png`），追到 `flat[base + c] = c < rotated.length ? rotated.charAt(c) : lightest;`——`cols` 比句子长时，`charAt(c)` 返回空串，回退到最浅字形，于是每一行尾部都被"补"上了空格点。

修法（`js/seam.js` → `padFields()`）：初始化后把句子自我重复到覆盖整行，再 `resize()`。

```js
function padFields() {
  Array.prototype.forEach.call(document.querySelectorAll("canvas[data-ascii-ripple]"), function (canvas) {
    var inst = canvas.__asciiRipple;
    if (!inst || !inst.text) return;
    if (inst.cols <= inst.text.length + 2) return;
    var sentence = String(inst.text), padded = sentence;
    while (padded.length < inst.cols + 10) padded += sentence;
    inst.text = padded; inst.resize();
  });
}
```

### 卡片入场

`html.reveal-ready .card.reveal:not(.is-visible)` 才有 `opacity: 0 / translateY(26px)`，`.is-entered` 由 `seam.js` 自己的 IntersectionObserver 加（`threshold .06`、`rootMargin "0px 0px -8% 0px"`）。`works.js` 只在数据/语言变化时重建网格、筛选时不重建，所以对 `#workGrid` 挂了一个 MutationObserver 重新扫描。减少动态模式下不加 `reveal-ready`，卡片直接可见。

### 验证

- `check_portfolio.mjs` **108/108**。其中减少动态那条断言原本硬编码 `work.offsetTop == hero.offsetTop + hero.offsetHeight`，加了接缝后必然失败，改成先量 `.seam--wash` 的高度再算，断言重新成立（也顺带证明了接缝高度确实是 hero 与 work 之间唯一的东西）。
- `smoke_works.mjs` **81/81**、`smoke_i18n.mjs` 全过、`check_i18n.py` 0 未匹配。
- 层级用脚本实测而非目测：`{"entranceField":"0","scene":"1","identity":"2","foot":"3","seamCanvas":"0","slate":"2","seamBg":"linear-gradient(rgb(32, 39, …","seamBgSize":"100% 189px"}`。
- 手机：`.rail` 为 `display: none`，`overflowX: 0`，接缝高度 `[85, 178, 98, 98]`。
- 减少动态：`revealReady: false`，卡片 `opacity: 1`。
- 全程无 JS 异常。

### 新增 / 改动文件

| 文件 | 说明 |
| --- | --- |
| `css/seam.css`（新，~330 行） | 接缝三层、三种变体、导轨、颗粒、章节头发丝线、卡片入场、入口层级 |
| `js/seam.js`（新，~250 行） | `padFields()`、`buildRail()`/`syncRail()`、`armCards()`、`choreograph()` |
| `index.html` | 引入 `seam.css`（最后）、`ascii-ripple.js`、`seam.js`；`.ticker` 换成 `.seam--strip`；新增两处接缝；补 `data-chapter` / `data-kicker` |
| `js/transitions.js` | 只留遮幕与展品退场；退场改"推近"；导航点击同时匹配 `.rail a[href^="#"]` |
| `css/identity.css` | 删掉 `.ticker` 与跑马灯实现，注释指向 `seam.css` |
| `js/i18n.js` | 新增 `chapter.exhibition / work / about / contact` |
| `tools/check_portfolio.mjs` | 减少动态断言改为接缝感知 |

### 发布（2026-10-31 18:10）

- 提交 `bad2628`「Rebuild the site as a spatial gallery, joined by seams」，44 文件、+5210/−1025，推送 `fe18579..bad2628` 到 `origin/main`。
- 新增 `.vercelignore`：内部笔记（`AGENT_HANDOFF.md` / `DESIGN.md` / `IDEA.md` / `RECONSTRUCTION.md` / `TRANSITIONS-REVIEW.md` / `README.md`）、开发工具（`tools/`、`preview.bat`、`sync.bat`）与本地缓存目录不进线上。**仍留在仓库**，只是不被 Vercel 发布；`admin.html` 与 `data/works.json` 是运行时依赖，不要加进这个名单。
- 线上核对：`/AGENT_HANDOFF.md`、`/tools/preview-server.mjs` 均 404；首页引用的 25 个静态资源全部 200；`admin.html`、`data/works.json` 200。
- 线上实测（`node tools/audit_shots.mjs https://resume-coral-iota.vercel.app http://127.0.0.1:9333`）：8 件展品、23 张卡片、桌面与手机 `overflowX: 0`、无控制台报错、滚回顶部能还原（`desk restored {"y":0,...}`、`phone restored`）。
- 注意：`Page.navigate` 到 `#work` 这种哈希地址不会滚到目标（入口场景拦了），要截深处画面得用 `audit_shots.mjs` 按滚动位置取，别用 URL hash。
