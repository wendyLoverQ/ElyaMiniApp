# 流光谜径 · Lumen Path

Elya 解谜 Mini App（十款系列第 5 款）。旋转光路：点击组件旋转 90°，把光从光源接到所有光庭。

## 玩法

- 点击可旋转组件顺时针旋转 90°；右键（或 Ctrl+左键）反向旋转。
- 相邻两格必须彼此相对才会接通。所有光庭点亮且没有漏光才算通关；漏光处以珊瑚色虚线标出。
- 带斜纹的固定件不能旋转，只能绕行。
- 撤销逐步回退；重置回到本关开始并清空步数；提示按设计路径指出最靠近光源的错误组件。

## 关卡

- 32 个手工构造关卡，四章递进：初光（4×4 / 5×5 单终点）→ 分流（三通、固定件）→ 棱镜（双终点、三终点）→ 极光（7×7 长路、多终点、多固定件）。
- 构造方式：先生成随机网格迷宫树，取出「光源 → 全部光庭」的最小子树，按格子的连接度分配直管、弯管、三通与端点，再打乱初始朝向。
- 因此每关都自带一条真实解，绝不生成无解盘；写盘前由 `engine.mjs` 的同一套判定复核「设计解可解」与「初始未解」。
- 星级：不用提示且在目标步数 +2 内为三星；提示不超过 2 次且在 +8 内为两星；其余一星。

## 操作与可访问性

- 棋盘格是原生按钮，可 Tab 聚焦、回车 / 空格旋转、方向键在棋盘内移动焦点；`aria-label` 描述行列、管件与通光状态。
- 通光、漏光、固定件同时用亮度、虚线、斜纹和文字状态区分，不只依赖色相；设置里可开高对比。
- 拖动顶部标题栏移动窗口；游戏区域只响应点击。设置里可开「减少动效」关闭流光动画。

## 存档

- 只用 `window.elyaPet.storage`（`instance` 作用域），键为 `lumen-path.snapshot.v1`，不写 `localStorage`。
- 保存内容：当前棋盘与旋转、步数、提示次数、撤销栈、解锁进度、每关最佳成绩、最近通关记录。
- 恢复完成前棋盘保持锁定；读取失败会停在错误卡片上，可选择重试或以新进度开始；写入失败在顶部提示错误码。

## 目录

```
manifest.json       web-pet 清单（480×780，instance 存储，无权限）
index.html          入口
app.mjs             界面、交互、存档编排
engine.mjs          旋转、严格连通判定、漏光、提示与星级（纯函数）
levels.mjs          32 关数据（由 tools/build-levels.mjs 生成）
i18n.mjs            简体中文 / 繁体中文 / 英文文案
storage.mjs         快照校验与宿主存储读写
styles.css          视觉与动画
preview.png         预览图（由 tools/build-preview.mjs 生成）
tools/              关卡构造、预览生成、静态自检
```

## 开发命令

```bash
npm run build:levels   # 重新构造 32 关并复核
npm run build:preview  # 重新生成 preview.png（ImageMagick，无需浏览器）
npm run check          # 语法、清单、资源、文案、关卡与禁用 API 自检
```

## English

Lumen Path is an offline Elya Mini App: a quiet light-path rotation puzzle with 32
hand-built solvable levels, branches, multiple shrines and fixed pieces, undo,
reset, hints, move counts and star ratings. Connectivity is strict — every arm on a
lit cell must meet a matching arm, otherwise the spill is drawn as a coral dashed
stub. All business logic lives in `engine.mjs`; progress is stored only through
`window.elyaPet.storage`.
