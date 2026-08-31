---
name: skills-governance
description: Audit and synchronize Agent Skills across Claude Code and Cursor, including global/project inventory, shadowing, drift, installation sources, project copying, and cross-tool sync. Use for multi-tool or multi-scope skill governance such as "audit my skills", "compare Claude and Cursor skills", or "sync project skills to Cursor". Do not use for an unrelated one-off Codex skill installation that does not need governance.
---

# skills-governance

治理 Claude Code 与 Cursor skills 资产的元 skill。围绕 9 个动词：

`analyze / list / diff / install / remove / pull / copy / sync / sync-all`

## 何时启动

- 用户想看某工具/项目下装了哪些 skill
- 用户想在工具之间对比 / 同步 skill
- 用户想从 GitHub 安装、卸载、更新 skill
- 用户想把 A 项目的 skill 复制到 B 项目
- 用户想审计所有 AI 工具的 skill 家底

## 执行工作流

1. 先运行只读的 `list`、`diff` 或 `analyze`，确认工具、作用域和冲突范围。
2. 同时检测到多个工具时显式传 `--tool`，不要替用户猜源工具。
3. 写操作先运行 `--dry-run` 并摘要新增、覆盖、跳过和冲突数量；用户已明确要求直接执行时可省略预览。
4. Claude Code 插件 skill 使用 `plugin:skill` 命名空间，只读纳入治理；不要用本工具删除、pull、copy 或 sync 插件内容。
5. 写操作后报告退出码、变更数量和快照 ID。部分失败的退出码非零，不要描述成成功。

默认冲突策略是 skip。用户明确要求覆盖时使用 `--overwrite`；需要逐项确认时使用 `--interactive`；需要按目录修改时间选择时使用 `--policy newest`。

## 如何使用

CLI 入口：

```bash
node <SKILL_DIR>/bin/skills-governance.js <command> [flags]
```

`<SKILL_DIR>` 是本 skill 的绝对路径（例如 `~/.claude/skills/skills-governance/` 或用户项目里的对应位置）。

### 命令一览

| 命令 | 用途 |
|------|------|
| `analyze` | 全景 HTML 报表 |
| `list` | 当前工具清单（可 `--json`） |
| `diff --target <tool>` | 两工具对比（`--format text\|json\|markdown`） |
| `install --skills <name>` | 搜索并安装（GitHub topic `claude-skill`） |
| `remove --skills <name>` | 卸载（写前自动快照） |
| `pull` | 更新到上游最新版 |
| `copy --to <path>` | 同工具跨项目复制 |
| `sync --target <tool>` | 跨工具点对点同步 |
| `sync-all` | 广播到所有其他工具（零参数） |

详细规格：[`docs/02-commands.md`](docs/02-commands.md)。

### 典型调用

```bash
# 当前工具的 project 层清单
node bin/skills-governance.js list --scope project

# 全景 HTML 报表
node bin/skills-governance.js analyze -o report.html

# 装一个 skill
node bin/skills-governance.js install --skills code-review

# 装到 global
node bin/skills-governance.js install -g --skills code-review

# 从本地路径装
node bin/skills-governance.js install --skills my-skill --from ./my-skill/

# 卸载（写前自动快照）
node bin/skills-governance.js remove --skills old-skill

# 更新到上游
node bin/skills-governance.js pull

# 复制到另一个项目
node bin/skills-governance.js copy --to /path/to/other-project

# 广播到所有其他工具
node bin/skills-governance.js sync-all
```

## 运行时依赖

- **Node.js ≥ 18**（内置 fetch / crypto / fs 就够）
- **`git`** 在 PATH 中（`install --from <url>` 与 `pull` 靠 `git clone` 拉源码）
- 可选：`GITHUB_TOKEN` 环境变量提升 GitHub API 限速

## 验证

修改实现后运行：

```bash
npm test
node --check src/cli.js
```

测试使用隔离 HOME，不会读写用户真实的 skill、日志或快照。

## 代码结构

```
bin/skills-governance.js       # CLI 入口（node shebang）
src/
  cli.js                       # 命令派发
  args.js                      # flag 解析
  adapters/
    base.js                    # ToolAdapter 接口文档
    claude-code.js             # standalone + installed plugin skills
    cursor.js                  # .cursor/skills + .agents/skills
    index.js                   # adapter 注册 + detectCurrent()
  core/
    conflict.js                # skip / overwrite / interactive / newest
    fs-util.js                 # 递归读取 / 原子目录替换
    hash.js                    # 内容 hash（用于 drift 检测）
    log.js                     # JSONL 日志
    search.js                  # GitHub topic 搜索
    fetch-skill.js             # 本地 / URL / github: 拉取
    snapshot.js                # 写前自动快照
  commands/                    # 9 个命令实现
  report/html.js               # analyze HTML 渲染
docs/                          # 设计文档
evals/                         # 典型治理场景
prompts/                       # 原始需求
test/                          # 隔离 HOME 的 CLI / adapter 回归测试
```

## 落盘位置

- 快照：`~/.skills-governance/snapshots/<yyyy-mm-ddTHH-MM-SS>/`
- 日志：`~/.skills-governance/log.jsonl`
- 装机元数据：每个 skill 目录下 `.skills-governance.json`（供 `pull` 沿此回上游）

## 设计文档索引

- [`docs/README.md`](docs/README.md) — 索引
- [`docs/01-problem.md`](docs/01-problem.md) — 问题与核心概念
- [`docs/02-commands.md`](docs/02-commands.md) — 命令详规
- [`docs/03-tool-adapters.md`](docs/03-tool-adapters.md) — Adapter 机制
- [`docs/04-engineering.md`](docs/04-engineering.md) — 工程约束
- [`docs/05-html-report.md`](docs/05-html-report.md) — HTML 报表
- [`docs/06-roadmap.md`](docs/06-roadmap.md) — 路线图 & 开放问题
