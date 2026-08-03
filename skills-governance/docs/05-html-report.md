# 05 · HTML 报表设计（v3）

`skgov analyze` 的产出。**一页看懂全局，两次点击定位问题。**

## 1. 视觉基调

- **风格**：现代 dashboard；暗色默认，跟随系统
- **字体**：`Inter` + `JetBrains Mono`
- **主色**：`#7C3AED`
- **工具着色**：`claude-code`=琥珀、`cursor`=蓝、`copilot`=紫，其余按 hash 分配
- **origin 着色**（v3 新增）：`user`=中性灰、`plugin`=琥珀边框
- **状态色**：警告 `#F59E0B` / 错误 `#EF4444` / 成功 `#10B981`
- **零 CDN**：CSS/JS/图标全内联

## 2. 顶部头图（v3 修订）

```
┌──────────────────────────────────────────────────────────────────────┐
│ ▐ Skills Governance Report                     generated 5m ago     │
│ ▐ host: kobejia · win32 · 3 project(s) scanned                       │
│                                                                      │
│  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ │
│  │  42    │ │ claude │ │ cursor │ │copilot │ │  2 ⚠  │ │  3 ⚠  │ │
│  │ TOTAL  │ │   35   │ │   4    │ │   1    │ │SHADOW  │ │DRIFTS  │ │
│  │        │ │ 28/7 * │ │  4/0   │ │  1/0   │ │        │ │        │ │
│  └────────┘ └────────┘ └────────┘ └────────┘ └────────┘ └────────┘ │
│                          * 28 user / 7 plugin                        │
│                                                                      │
│  按工具切换：  [ All ]  [ claude-code ]  [ cursor ]  [ copilot ]     │
│  按 origin：   [ All ]  [ user ]  [ plugin ]                         │
└──────────────────────────────────────────────────────────────────────┘
```

**v3 变化**：
- 数字卡不再有 plugin 独立那张；改为工具卡内二级显示 `user/plugin` 拆分
- **SHADOW 卡上位**成为一等指标
- 顶部多一行 origin 过滤器

## 3. Section 布局

```
┌───────────────┬─────────────────────────────────────────────────────┐
│  ▸ Overview   │                                                     │
│  ▸ By Tool    │                                                     │
│  ▸ Shadowed ⚠│        selected section rendered here               │
│  ▸ Overlaps   │                                                     │
│  ▸ Drifts     │                                                     │
│  ▸ Stale      │                                                     │
│  ▸ Updates    │                                                     │
│  ▸ Structural │                                                     │
│  ▸ Semantic   │                                                     │
│  ▸ All        │                                                     │
└───────────────┴─────────────────────────────────────────────────────┘
```

新增 **Shadowed** 章节，排在 By Tool 后（提到显要位置）。

## 4. Section 逐个说明

### 4.1 Overview

- 6 张 hero 卡（TOTAL / 每工具 / SHADOWED / DRIFTS）
- 分组条形图：X=工具，Y=数量，每条按 `user`/`plugin` 堆叠
- 修改热力图（180 天）
- LLM 生成的 2-3 句健康总结

### 4.2 By Tool

每工具一个可折叠面板：

```
▼ claude-code (35 skills · 28 user · 7 plugin)
   global (30)
     [tree, plugin 用 (plugin-name) 前缀标注]
   project (5)
     [tree]

▼ cursor (4 skills · 4 user · 0 plugin)
   ...
```

行点击 → 侧滑 drawer 显示完整 `SkillRecord` + SKILL.md 内容预览。

### 4.3 Shadowed ⭐（v3 新增章节）

治理最独特的价值点。展开一条：

```
review · claude-code
─────────────────────────────────────────────
▶ active
  ~/.claude/skills/review/               [user]                        3.2 KB · 3d
  description: "Review a pull request focused on correctness"

▼ shadowed by active
  ~/.claude/plugins/pr-toolkit/skills/review/   [plugin: pr-toolkit]    2.8 KB · 30d
  description: "Review changed code for reuse, quality, efficiency"

  ⚠ description 语义差异 42%
  ⚠ shadowed skill 的功能对模型不可见

  [ diff ]   [ skgov promote plugin → keep user, backup ]   [ delete user version ]
```

按钮生成命令并复制到剪贴板。**HTML 只读，不触发写操作。**

### 4.4 Overlaps —— 跨工具同名/近义

```
NAME       APPEARS IN                                IDENTICAL?  ACTIONS
review     claude-code:global#user,                  ✗ (format   [diff]
           cursor:project                              differs)   [sync claude → cursor]
init       claude-code:global#user,                  ✓           —
           claude-code:global#plugin:starter                     ⚠ but shadowed
```

跨工具的比对做过**规范化后**的 body_hash 比较。

### 4.5 Drifts —— 工具内同名不同内容

沿用 v2，加 origin 列。

### 4.6 Stale —— 长期未动

表格：`tool · scope · origin · name · age · last edited · size`。

### 4.7 Updates —— 上游有新版本

```
NAME           TOOL/SCOPE               ORIGIN       INSTALLED   UPSTREAM     ACTION
review         claude-code:global       user         2026.05.01  2026.08.01   [skgov update review]
scaffold       claude-code:global       plugin:      —           —            [/plugin update starter]
                                        starter                                (走 Claude Code 内建)
```

**plugin origin 的 skill 不给 `skgov update` 按钮**，改为提示走 `/plugin update` 或 `skgov promote`。

### 4.8 Structural —— 结构合规

按 tool + origin 分组。error 码附带修复模板。

### 4.9 Semantic —— 语义重叠（LLM）

跨 tool / origin 的等价 skill 聚类：

```
Cluster A · "PR review" family, similarity ~92%
├── claude-code:global:review#user             "Review a pull request"        [active]
├── claude-code:global:review#plugin:pr-toolkit "Review changed code..."      [shadowed]
├── claude-code:project:pr-audit#user          "Audit a PR diff"
├── cursor:project:review.mdc                   "Review changed code for..."
└── copilot:project (instruction #3)            "For code reviews, prefer..."

建议：
  - 以 claude-code:global:review#user 为权威
  - 考虑 promote pr-toolkit 版本另存为 review-pr-toolkit 保留其独特点
  - 收窄各自 description 触发词，减少歧义
```

### 4.10 All

- 表头：`Tool · Scope · Origin · Name · Description · Model · Tools · Size · mtime · Source?`
- Origin 列渲染为 chip：`user` 灰色 / `plugin: xxx` 琥珀色
- Shadowed 行末尾一个小图标 🚫
- 全客户端搜索 + 排序 + Tool/Scope/Origin 三 filter chip
- 每行 "open in explorer" `file://` 链接

## 5. HTML 单文件结构

```html
<!DOCTYPE html>
<html lang="zh" data-theme="auto">
<head>
  <meta charset="utf-8">
  <title>Skills Governance Report · 2026-08-03</title>
  <style>/* ~5KB CSS inline */</style>
</head>
<body>
  <script id="report-data" type="application/json">
    { /* GovernanceReport JSON 内嵌 */ }
  </script>
  <header>…</header>
  <aside class="sidebar">…</aside>
  <main>
    <section id="overview" class="active">…</section>
    <section id="by-tool" hidden>…</section>
    <section id="shadowed" hidden>…</section>
    <!-- ... -->
  </main>
  <script>/* ~9KB JS inline */</script>
</body>
</html>
```

## 6. 模板引擎

字符串拼接，`bin/skgov render` 里。保留 `templates/report.html.tmpl` 骨架 + `{{placeholder}}`。

## 7. 无障碍 / 可打印

- 语义标签，键盘 1-9 切 section
- `@media print`：sidebar 折叠、section 全展开

## 8. 高保真视觉

需要时用 `fireworks-tech-graph` 画 SVG mockup。
