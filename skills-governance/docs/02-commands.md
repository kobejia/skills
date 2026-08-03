# 02 · 命令规格

## 8 个命令

| 命令 | 一句话 | 写操作 |
|------|--------|--------|
| `analyze` | 全景分析所有工具，输出 HTML 报表 | 否 |
| `list` | 树状列出当前工具的 skills | 否 |
| `diff` | 对比两个工具的差异 | 否 |
| `install` | 从平台搜索并安装 skill | **是** |
| `remove` | 卸载 skill | **是** |
| `pull` | 更新已装 skill 到上游最新版 | **是** |
| `sync` | 把当前工具的 skills 推到指定另一工具 | **是** |
| `sync-all` | 一键广播到所有其他工具（零参数） | **是** |

## 统一 flag 词汇

所有命令共用同一套 flag，含义与核心概念严格对齐：

| flag | 对应概念 | 取值 | 语义 |
|------|---------|------|------|
| `--tool <name>` | tool | claude-code / cursor / … | 操作哪个 AI 工具（默认：当前工具） |
| `--scope <s>` | scope | global / project / all | 只看/只改哪个作用域（默认：all） |
| `--skills <list>` | 过滤 | s1,s2,… | 只作用于指定 skill 名（默认：全部） |
| `--target <name>` | 关系型 | 目标工具名 | `diff` / `sync` 的另一端 |
| `-g` | scope 简写 | flag | 作用于 global（`install` / `remove` 专用） |
| `-a` | scope 简写 | flag | 同时作用于 global + project（`install` / `remove` 专用） |
| `--from <src>` | install 专用 | 路径 / URL | 跳过平台搜索，直接从来源装 |
| `--platform <name>` | install 专用 | 平台名 | 只在指定平台搜索（消除多平台命中歧义） |
| `--dry-run` / `-n` | 通用 | flag | 预览会改什么，不真的动 |
| `-o <path>` | 通用 | 文件路径 | `analyze` 报表输出路径 |

> **`install` / `remove` 的作用域约定**：不同于其他命令（默认 `--scope all`），这两个是**写操作**、必须落到具体位置，所以默认**当前项目**；`-g` 落到 global；`-a` 两处都装/卸。

## 命令语义边界

`install` / `remove` / `pull` / `sync` 四个写命令容易混，一表说清：

| 命令 | 变更类型 | 来源 |
|------|----------|------|
| `install` | 新增 | **上游平台**（搜索 / `--from` 指定） |
| `remove` | 删除 | — |
| `pull` | 更新已有 | **上游平台**（沿装机时记的来源） |
| `sync` / `sync-all` | 新增 / 更新 | **另一个本地工具** |

## 每个命令详解

### `analyze`

全景分析所有已识别的 AI 工具 × global/project 组合下的 skills，输出 HTML。

- flag：`-o <path>`（默认 `./skills-analyze-<ts>.html`）
- 输出的 HTML 报表 section 见 [06-html-report.md](06-html-report.md)

### `list`

当前工具的树状清单。

```
claude-code
  global
    ├── aaa
    └── bbb
  project
    ├── aaa            ← shadows global/aaa
    └── ccc
```

- flag：`--tool <name>` `--scope global|project|all`
- 默认：当前工具 + all scope
- shadowing 用箭头显式标出

### `diff`

对比两个工具的 skills 差异：谁多、谁少、同名内容是否漂移。

- flag（必填）：`--target <name>`
- flag（可选）：`--scope`（限定范围）`--skills`（限定 skill）

### `install`

在配置的平台链上搜索 skill 名，命中即装到当前工具；未命中报错。

- flag（必填）：`--skills <name>[,name2]`
- flag（可选）：
  - `--tool` 装到指定工具（默认当前）
  - 作用域：默认 project；`-g` global；`-a` 两处都装
  - `--from <path|url>` 跳过搜索、直接从来源装
  - `--platform <name>` 只在指定平台搜（消歧）
  - `--dry-run` 只显示会装什么
- 装机时会记录 `origin_platform` + `source_ref` 到 skill 元数据，供 `pull` 使用

平台链、搜索策略见 [03-platform-registry.md](03-platform-registry.md)。

### `remove`

从当前工具移除指定 skill。写操作前自动快照，可回滚。

- flag（必填）：`--skills <name>[,name2]`
- flag（可选）：`--tool` `-g` / `-a`（默认卸当前 project）`--dry-run`

### `pull`

更新已装 skill 到上游最新版。**不新增、不删除**。

- flag：`--tool` `--scope` `--skills` `--dry-run`
- 每个 skill 沿装机时记录的 `origin` 拉取；若已失联（源端删除），报警并跳过

### `sync`

把当前工具的 skills 复制/更新到目标工具。**必须**带 `--target`。

- flag（必填）：`--target <name>`
- flag（可选）：`--scope` `--skills` `--dry-run`
- 冲突策略见 [05-engineering.md](05-engineering.md#冲突策略)

### `sync-all`

**零参数**。把当前工具的所有 skills 广播到所有已识别的其他 AI 工具。

- 一键操作，无过滤、无 target
- 内部相当于对每个其他工具依次做 `sync --target <t>`
- 有交互式确认（首次执行）
- 只对 `detect() = installed` 的工具广播

## 示例

```bash
# 全景分析，出 HTML 报表
skills-governance analyze -o report.html

# 当前工具的 project 层清单
skills-governance list --scope project

# cursor vs claude-code 谁多谁少
skills-governance diff --target cursor

# 装一个 skill（默认到当前 project）
skills-governance install --skills code-review

# 装到 global
skills-governance install -g --skills code-review

# global + 当前项目 都装
skills-governance install -a --skills code-review

# 本地开发中的 skill 直接装
skills-governance install --skills my-skill --from ./my-skill/

# 卸载：默认从当前项目
skills-governance remove --skills old-skill

# 卸载：两处都卸
skills-governance remove -a --skills old-skill

# 把 cursor 的 global s1,s2 同步到 claude-code
skills-governance sync --tool cursor --target claude-code --scope global --skills s1,s2

# 一键：广播到所有其他 AI 工具
skills-governance sync-all

# 更新当前工具 project 层的所有 skill
skills-governance pull --scope project
```
