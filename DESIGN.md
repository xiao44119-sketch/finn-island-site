# DESIGN.md — 骁清 Finn · 孟乐的数字岛屿 (Paper Theatre Design System)

> 本文件是 `self.finnlink.xyz`（`finn-site`）的唯一视觉与交互设计真相源（Single Source of Truth）。任何 AI Agent 或开发者在新增页面、调整区块或精修交互前，必须严格遵守本规范。

---

## 1. 设计哲学与核心定位 (Visual North Star)

- **核心意象**：**“纸上剧场 · 数字岛屿” (Paper Theatre & Coastal Digital Island)**——融合特种棉纸手账触感、剧场拱门景深与克制的现代极客质感。
- **气质关键词**：克制内敛（Quiet Craft）、真实手触感（Tactile Paper）、高可读性（Editorial Legibility）、有温度的极客感（Warm Technical）。
- **核心受众场景**：**移动端优先（微信/即时通讯点开即看）** + 桌面端沉浸浏览（含 13 寸笔记本 1024–1280px 常见视口）。

---

## 2. 色彩语义体系 (Color Tokens)

所有界面元素必须引用 `:root` / `[data-theme="dark"]` 语义变量，**严禁在组件中硬编码亮色背景或深色文字**（复古登岛票根实物卡片除外）。

| 语义角色 | CSS 变量 | 日出白纸 (Light) | 深夜星屿 (Dark) | 使用场景 |
| :--- | :--- | :--- | :--- | :--- |
| 页面底纸 | `--paper` | `#f8f6f1` | `#0d0f13` | 全局背景、模态框主底色 |
| 卡片纸面 | `--paper-card` | `#ffffff` | `#151820` | 内容卡片、胶囊控件、弹窗控件 |
| 次级底面 | `--paper-subtle` | `#f2efe7` | `#1c202a` | 媒体容器底色、标签背景、关闭按钮 |
| 悬浮反馈 | `--paper-hover` | `#eae6dc` | `#242937` | 按钮/菜单 hover 态 |
| 主墨色 | `--ink` | `#1b1c18` | `#f0eff5` | 标题、主操作文字 |
| 次墨色 | `--ink-soft` | `#42443a` | `#c8c9d4` | 正文、导航项 |
| 弱化墨色 | `--ink-muted` | `#727469` | `#888e9e` | 辅助描述、元信息 |
| 淡化注脚 | `--ink-faint` | `#9c9e93` | `#535968` | 英文副标、时间戳 |
| 赭红点缀 | `--orange` | `#d9532f` | `#f26a44` | 品牌主强调色、激活态、焦点环 |
| 剧场鎏金 | `--theatre-gold` | `#d4a359` | `#e5b35d` | 剧场拱门、官方认证凭证徽章 |
| 结构分割线 | `--line` | `#e2ded3` | `#242a38` | 1px 细腻描边与分隔线 |

---

## 3. 排版与字体层级 (Typography Rules)

- **展示衬线体 (`--font-serif`)**：`"Cinzel", "Noto Serif SC", "Songti SC", serif` — 用于品牌标识、主标题、章节标题、凭证标题、复古英文标签。
- **正文无衬线 (`--font-sans`)**：系统原生中文字体栈（PingFang SC / Apple System / Microsoft YaHei）— 保证移动端零延迟渲染与高可读性。
- **等宽数据 (`--font-mono`)**：`"SF Mono", Menlo, Consolas, monospace` — 用于航班号、实时时钟、证书编号与技术标签。
- **排版硬规则**：
  - 所有大标题启用 `text-wrap: balance;` 避免断行头重脚轻。
  - 长段正文与卡片描述启用 `text-wrap: pretty;` 避免末尾孤字（Orphan）。
  - 所有动态变化数字（实时时钟 `#live-clock`、页码 `1 / 10`、章节编号 `.sec-num`、日期）必须启用 `font-variant-numeric: tabular-nums;` 防止宽度抖动。

---

## 4. 空间与层级阶梯 (Layout & Z-Index Scale)

- **容器最大宽度**：`1240px`，桌面左右留白 `28px`，移动端（`<= 768px`）左右留白 `20px`。
- **导航栏防折行断层策略**：
  - 全导航元素必须强制 `white-space: nowrap; flex-shrink: 0;`。
  - `<= 1220px`：隐藏副标题 `.brand-sub` 与分隔符，收紧导航间距。
  - `<= 1040px`：收起票根上的航线代码（`QD ➔ HZ/SZ`），保留精致的“登岛票根”。
  - `<= 768px`：隐藏主导航链接组，保持单行紧凑工具栏（品牌 + 票根 + 听海 + 核心图标 + CTA）。
  - `<= 420px`：收起辅助图标以防窄屏溢出，确保 360px 屏幕零横向滚动。
- **Z-Index 严格层级（严禁乱写魔法数字）**：
  - `0`：Canvas 潮汐星尘背景 (`#bg-canvas`)
  - `100`：吸顶毛玻璃导航栏 (`.site-header`)
  - `900`：特种纸微纤维颗粒滤镜 (`.paper-grain-overlay`)
  - `950`：顶部 GPU 合成阅读进度条 (`.reading-progress`)
  - `2000`：一级模态框（登岛票根、微信二维码、官方认证凭证展台）
  - `2200`：二级全屏预览灯箱（证书高清大图 Lightbox）
  - `9999`：全局 Toast 提示与无障碍 Skip Link

---

## 5. 动效与微交互工程准则 (Motion & Tactile Craft)

严格遵循 Emil Kowalski Design Engineering 动效原则：

1. **自定义物理缓动曲线**：
   - `--ease-out: cubic-bezier(0.23, 1, 0.32, 1);` — 通用入场、悬停、状态切换（**严禁在 UI 交互中使用 `ease-in`**）。
   - `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);` — 屏幕内元素平滑位移。
   - `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);` — 模态框与画廊抽屉展开。
   - `--ease-spring: cubic-bezier(0.16, 1, 0.3, 1);` — 轻量微弹性反馈。
2. **速度红线与非对称时长**：
   - 按钮按压 / 徽章切换：`120ms – 200ms`。
   - 卡片浮起 / 颜色变换：`200ms – 260ms`。
   - 模态框 / 灯箱：**入场 `280ms var(--ease-drawer)`，离场 `180ms var(--ease-out)`**，缩放幅度控制在 `0.96 -> 1`（绝不使用 `scale(0)`）。
3. **性能铁律**：
   - **严禁 `transition: all`**——必须明确列出过渡属性（优先仅动画 `transform` 和 `opacity`）。
   - 顶部阅读进度条必须使用 `transform: scaleX(...)`，禁止修改 `width` 触发回流。
4. **触屏与无障碍规范**：
   - 所有位移/放大类 `:hover` 必须包裹在 `@media (hover: hover) and (pointer: fine)` 中，防止手机端点击后 hover 粘滞。
   - 交互元素设置 `-webkit-tap-highlight-color: transparent; touch-action: manipulation;` 并配 `:active { transform: scale(0.97); }`。
   - 打开模态框必须锁定底层 `body` 滚动并设置容器 `overscroll-behavior: contain`，关闭时自动归还键盘焦点。
   - 全站统一 `:focus-visible` 双环焦点态，并完整支持 `@media (prefers-reduced-motion: reduce)`（CSS 与 JS 动画双降级）。

---

## 6. Do's & Don'ts (反 AI 味禁区清单)

- **Do（坚持做）**：
  - 坚持暖米纸底色与 1px 细腻边框，通过留白、字阶和微纤维噪点塑造高级感。
  - 新模块优先采用“首页克制入口 → 点击沉浸展开”的层次策略（如凭证柜、登岛票根）。
  - 每次大改版必须通过真实浏览器验收桌面端（1280px & 1080px）、移动端（375px）与暗黑模式。
- **Don't（绝对禁止）**：
  - ❌ 禁止引入冷色调紫蓝渐变、赛博霓虹发光或廉价 3D 图标。
  - ❌ 禁止卡片套卡片的过度圆角嵌套（除必要的图文预览框）。
  - ❌ 禁止写死亮色/暗色导致另一主题下对比度崩坏。
  - ❌ 禁止在无浏览器截图验收的情况下宣布界面修改完成。
