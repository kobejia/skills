# 06 · 落地路线（v3）

## 里程碑总览

```
v0.1  CLI 骨架 + list（跨工具、树状、plugin 检测、shadowing）    2 周
  │
v0.2  analyze + diff + HTML 报表 8 个 section                    2-3 周
  │
v0.3  promote + sync                                              1-2 周
  │
v0.4  update（上游拉取）                                          1-2 周
  │
v0.5  Skill 外壳（LLM 语义环节）                                  1 周
  │
v0.6  restore / CI 集成 / 配置化                                  1 周
  │
v1.0  工具矩阵扩容                                                按需
```

**v3 关键调整**：
- `promote` 从 v2 未列 → 提前到 **v0.3**（主流写场景）
- shadowing 检测 → **v0.1 就必须做**（Claude Code adapter 里必备）
- `sync` 依赖 promote 铺路，一起放 v0.3

## v0.1 · CLI 骨架 + list（含 shadowing）⭐

**要交付**
- `bin/skgov`（Node 单文件，可选 `yaml` 依赖）
- `ToolAdapter` 抽象 + adapters：`claude-code` / `cursor` / `copilot`
- Claude Code adapter 实现：
  - 4 级路径发现
  - 扫 4 处：user-skills / project-skills / user-plugins / project-plugins
  - plugin 检测走 `.claude-plugin/plugin.json` manifest
  - skills-directory plugin（skills/ 下带 manifest 的目录）识别
  - 优先级排序 → shadowing 计算
- `skgov list` 树状输出（含 `[user]` / `[plugin: xxx]` / `⚠ shadowed` 标签）
- `skgov list --summary`
- `skgov list --debug-paths`
- fixture + Windows/macOS/Linux CI

**不做**
- 任何写操作
- LLM 语义环节
- HTML 渲染

**验收**
- `skgov list` 输出符合 [04-spec.md §2.1](04-spec.md) 示例
- 能在样例 fixture 中正确标出至少一个 shadowed skill
- 三平台 CI 通过

## v0.2 · analyze + diff + HTML

**要交付**
- `skgov analyze`（scan→parse→detect→render；detect 阶段完成 shadowing/dup/drift/stale/structural）
- `skgov diff`（跨工具、按 name 自动找端；含 `--all-shadowed`）
- HTML 8 个 section（除 Updates 和 Semantic）
- `--fail-on shadowed,drifts,duplicates,structural`

**验收**
- `skgov analyze --output report.html` 生成完整报表
- **Shadowed section 独立可见并给出 promote 建议**
- `skgov diff review` 找出所有端并输出翻译后的 diff

## v0.3 · promote + sync ⭐

**要交付**
- `skgov promote <id-or-name>` 完整实现
  - 默认目标 global
  - `--rename` 支持并存
  - frontmatter 追加 `promoted_from` / `promoted_at`
  - dry-run 默认；`--apply` 才写
- `skgov sync`
  - 三种策略：`overwrite` / `merge-frontmatter` / `refuse-if-diff`
  - 自动 backup 到 `<root>/.trash/`
  - 写入 plugin 目录时要求 `--i-know-what-im-doing`
  - 工具间翻译（Claude → Cursor / Copilot）

**验收**
- promote 一个 plugin skill 到 user，观察 list 中原 plugin 版本变成 shadowed
- sync project → global 正确工作
- 试图写入 plugin 目录默认拒绝，加 flag 后可覆盖

## v0.4 · update

**要交付**
- `skgov update -name` / `-all`
- 数据源：frontmatter `source` + `registry.yaml`
- 冲突策略：`refuse-if-local-diff` / `overwrite` / `fork-local` / `skip`
- Plugin origin 的 skill 不改 plugin 目录，改为提示走 `/plugin update` 或 `promote`
- HTML 报表新增 Updates section

**验收**
- `skgov update -all --tool claude-code` 正确探测上游、跳过本地有改动的、给出汇总
- plugin origin skill 得到正确的引导提示，不误改 plugin 目录

## v0.5 · Skill 外壳

**要交付**
- `SKILL.md`：触发描述 + 会话内流程
- LLM 语义环节：
  - Semantic section
  - shadowing 时的"语义差异比例"评估（当前用 body diff 百分比，v0.5 加 LLM 校准）
- 交互式向导：`promote` / `sync` 前逐条确认

**验收**
- 用户在 Claude Code 会话里说"帮我治理下 skills" 能触发 skill、跑完 analyze、拿到含 Semantic 章节的 HTML

## v0.6 · 生态完善

- `skgov sync --restore` / `skgov promote --undo`
- `~/.skgov/config.yaml` 全字段支持
- pre-commit hook 模板：拦下 project skill 的漂移
- GitHub Actions 示例

## v1.0 · 更多工具

优先级：Cline → Continue → Aider → Windsurf / Cody / Zed 按呼声。

**注意**：目前只有 Claude Code 有 plugin 分发机制。新增 adapter 时 `supportsPluginOrigin = false` 是默认。

## 反目标

- ❌ skill 生成器（`skill-creator`）
- ❌ 触发效果评测
- ❌ 对接 plugin marketplace 做安装/卸载
- ❌ 云同步

## 开工前需拍板

1. **CLI 语言**：Node（推荐） vs Python
2. **shadowing 检测**是否必须（推荐是，这是核心价值点之一）
3. **写操作默认 dry-run**（推荐强制）
4. **promote 默认目标 scope**：global（推荐） vs 询问用户

默认按推荐执行，无异议直接进 v0.1。

## 风险与缓解

| 风险 | 影响 | 缓解 |
|------|------|------|
| Claude Code plugin 目录规则变动 | adapter 失效 | 4 级路径发现 + manifest 检测 + adapter 版本化 |
| Windows 路径差异 | 用户跑不起来 | 全走 `path.resolve`；三平台 CI |
| skills-directory plugin 与普通 skill 混淆 | 分类错误 | 严格走 manifest 检测，测例覆盖 |
| plugin 升级引起 shadowing 状态突变 | 用户困惑 | analyze 时展示 shadowing 变化历史（v0.6 加 diff-against-last） |
| `sync` 覆盖用户改动 | 数据丢失 | 自动 backup + `--restore` |

## 项目度量

**两个数字判定项目是否健康**：

1. **新增一个工具 adapter 的 PR 大小**：<500 行（Claude Code 除外，因 plugin 复杂）
2. **`skgov analyze` 首次运行到打开 HTML 的时长**：<5 秒（100 个 skill 以内）

**外加一个 v3 特有的**：

3. **shadowing 检测的假阳/假阴率**：在 fixture 上 100% 准确（后续再看真实机器）
