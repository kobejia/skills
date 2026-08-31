# 02 · 命令规格

`skills-governance` 提供 9 个动词命令，围绕 skill 生命周期的 6 类操作：

- **读**：`analyze` / `list` / `diff`
- **装**：`install`
- **卸**：`remove`
- **更**：`pull`
- **迁**：`copy`（同工具跨项目）/ `sync`、`sync-all`（跨工具）

## 一览表

| 命令 | 一句话 | 写操作 | 必需关系 flag |
|------|--------|--------|---------------|
| `analyze` | 全景分析所有工具，输出 HTML | — | — |
| `list` | 树状列出当前工具的 skills | — | — |
| `diff` | 对比两个工具的差异 | — | `--target` |
| `install` | 搜索并安装 skill | ✓ | — |
| `remove` | 卸载 skill | ✓ | — |
| `pull` | 更新已装 skill 到上游最新版 | ✓ | — |
| `copy` | 同工具跨项目复制 | ✓ | `--to` |
| `sync` | 跨工具点对点同步 | ✓ | `--target` |
| `sync-all` | 一键广播到所有其他工具 | ✓ | —（零参数） |

## 统一 flag 词汇（速查）

所有命令共用同一套 flag，含义与核心概念严格对齐。每个命令支持哪些 flag，详见后文各命令小节。

| flag | 用途 | 取值 | 说明 |
|------|------|------|------|
| `--tool <name>` | tool | claude-code / cursor / … | 操作哪个 AI 工具（默认：当前工具，由 cwd 自动检测） |
| `--scope <s>` | scope | `global` / `project` | 只看/只改哪个作用域（不指定 = 两层都看/改） |
| `--skills <list>` | 过滤 | s1,s2,… | 只作用于指定 skill 名（默认：全部） |
| `--target <name>` | 关系型 | 目标工具名 | `diff` / `sync` 的另一端 |
| `--to <path>` | `copy` 专用 | 目标项目根目录 | `copy` 目标项目路径（**必填**） |
| `--from <src>` | `install` / `copy` | 路径 / URL | `install`：跳过搜索直接从此装；`copy`：源项目路径（默认 cwd） |
| `-g` | scope 简写 | flag | `install` / `remove` 落到 **global** |
| `-a` | scope 简写 | flag | `install` / `remove` 同时落到 **global + project** |
| `--overwrite` | 冲突策略 | flag | `sync` / `copy` 强制覆盖同名不同内容 |
| `--interactive` | 冲突策略 | flag | `sync` / `copy` 逐个提示 y/n/d(iff) |
| `--policy newest` | 冲突策略 | value | `sync` / `copy` 按 skill 目录 mtime 选择较新版本 |
| `--dry-run` / `-n` | 通用 | flag | 只显示会改什么，不写盘 |
| `--force` | 通用 | flag | `remove` 遇不存在的 skill 时静默跳过 |
| `--tools <list>` | `analyze` 专用 | 工具名列表 | 只报告指定工具（默认：所有已识别的） |
| `--json` | `list` 专用 | flag | 输出 JSON 而非树状文本（便于管道） |
| `--format <fmt>` | `diff` 专用 | `text` / `json` / `markdown` | `diff` 输出格式（默认 `text`） |
| `-o <path>` | 通用 | 文件路径 | `analyze` 报表输出路径 |

> **写操作的作用域默认**：
> `install` / `remove` 是**写操作**、必须落到具体位置，所以默认 **project**；`-g` 落 global；`-a` 两处都装/卸。
> 其他命令不指定 `--scope` 时，同时作用于 global + project 两层。

## 命令语义边界（消歧）

`install` / `remove` / `pull` / `copy` / `sync` 五个写命令容易混，一表说清：

| 命令 | 变更类型 | 来源 | 覆盖范围 |
|------|---------|------|---------|
| `install` | 新增 | **上游**（GitHub topic 搜索 / `--from` 显式） | 单工具 |
| `remove` | 删除 | — | 单工具 |
| `pull` | 更新已有（不新增/删除） | **上游**（沿装机元数据） | 单工具 |
| `copy` | 新增 / 更新 | **另一个本地项目**（同工具、跨项目） | 单工具、双项目 |
| `sync` | 新增 / 更新 | **另一个本地工具**（跨工具） | 双工具 |
| `sync-all` | 新增 / 更新 | 当前工具 → 其余所有工具 | 全部 |

---

## `analyze` — 全景分析

生成 HTML 报表，一眼看**所有已识别 AI 工具**的 skills 家底。**只读**。

### 参数

| flag | 必填 | 默认 | 说明 |
|------|-----|------|------|
| `-o <path>` | 否 | `./skills-analyze-<yyyymmdd-HHMMSS>.html` | 报表输出路径 |
| `--tools <list>` | 否 | 所有已识别工具 | 只报告指定工具（逗号分隔） |

### 行为

1. 依次调用所有 adapter 的 `detect()` 找已安装工具（若给了 `--tools` 则只用交集）
2. 对每个工具枚举 global + project 两层的所有 skill
3. 计算 shadowing / drift / orphan 集合（详见 [05-html-report.md](05-html-report.md)）
4. 渲染为带完整 Inventory、搜索和矩阵下钻的单文件 HTML（内联 CSS + JS）

### 示例

```bash
# 默认：当前目录 + 时间戳文件名
skills-governance analyze
# → ./skills-analyze-20260804-093000.html

# 指定输出路径
skills-governance analyze -o ~/reports/skills-audit.html

# 只报告指定工具（日常巡检 / 单工具审计）
skills-governance analyze --tools claude-code
skills-governance analyze --tools claude-code,cursor -o /tmp/cc-cursor.html
```

### 报错

- 未检测到任何 AI 工具（或 `--tools` 交集为空）→ 报错，列出已注册的 adapter
- `--tools` 指定的工具未安装 → 报错
- 输出路径无写权限 → 报错

---

## `list` — 当前工具清单

树状列出**当前 AI 工具**下的 skills，按 global / project 两层组织。**只读**。

### 参数

| flag | 必填 | 默认 | 说明 |
|------|-----|------|------|
| `--tool <name>` | 否 | 当前工具（cwd 自动检测） | 指定工具 |
| `--scope <s>` | 否 | 不指定 = global + project 两层 | `global` / `project` |
| `--json` | 否 | — | 输出 JSON（每行一条 skill 记录的数组） |

### 输出格式

**默认（树状文本）**：

```
claude-code
  global
    ├── code-review
    └── pr-writer
  project
    ├── code-review           ← shadows global/code-review
    └── team-conventions
```

- 树状展示 global / project 两层
- 同名 shadowing 显式用 `← shadows global/<name>` 标出

**`--json`**：稳定结构的 JSON 数组，每条 skill 一个对象。

```json
[
  {
    "tool": "claude-code",
    "scope": "global",
    "name": "code-review",
    "description": "...",
    "path": "/Users/x/.claude/skills/code-review",
    "source_ref": "github:foo/code-review@a1b2c3d",
    "shadowed_by": null
  },
  {
    "tool": "claude-code",
    "scope": "project",
    "name": "code-review",
    "description": "...",
    "path": "/repo/.claude/skills/code-review",
    "source_ref": null,
    "shadowed_by": null
  }
]
```

被 shadowed 的 global 条目，`shadowed_by` 指向屏蔽它的 project skill 路径。

### 示例

```bash
# 当前工具，所有作用域
skills-governance list

# 只看 project 层
skills-governance list --scope project

# 只看 global 层
skills-governance list --scope global

# 看指定工具（自动切换 adapter）
skills-governance list --tool cursor

# 看指定工具的 project 层
skills-governance list --tool cursor --scope project

# JSON 输出（脚本管道）
skills-governance list --json

# 用 jq 过滤所有 project 层的 skill 名
skills-governance list --json | jq -r '.[] | select(.scope=="project") | .name'

# 按 scope 分组统计
skills-governance list --json | jq 'group_by(.scope) | map({scope: .[0].scope, count: length})'

# 组合：指定工具 + JSON
skills-governance list --tool cursor --json
```

### 报错

- `--tool` 指定的工具未安装 → 报错，提示已识别的工具列表
- 无 `--tool` 且 cwd 下检测不到任何工具 → 要求显式 `--tool`

---

## `diff` — 两工具对比

对比**两个 AI 工具**之间的 skill 差异：谁多、谁少、同名是否漂移。**只读**。

### 参数

| flag | 必填 | 默认 | 说明 |
|------|-----|------|------|
| `--target <name>` | **✓** | — | 对比另一端的工具名 |
| `--tool <name>` | 否 | 当前工具 | 指定"这一端" |
| `--scope <s>` | 否 | 不指定 = global + project 两层 | `global` / `project` |
| `--skills <list>` | 否 | 全部 | 限定对比的 skill 名 |
| `--format <fmt>` | 否 | `text` | 输出格式：`text` / `json` / `markdown` |

### 输出

三种格式，语义相同、外观不同：

- **`text`（默认）**：人读，彩色分节
  - **only in A / only in B**：某方独有
  - **same**：同名同内容（默认折叠）
  - **drift**：同名不同内容（展开 hash 差异）
- **`json`**：稳定结构，供脚本消费
  ```json
  {
    "a": "claude-code",
    "b": "cursor",
    "only_in_a": [{"scope":"global","name":"code-review",...}],
    "only_in_b": [...],
    "same":     [...],
    "drift":    [{"scope":"global","name":"pr-writer","a_hash":"...","b_hash":"..."}]
  }
  ```
- **`markdown`**：可直接贴 PR / issue，四个 `## Section` + 表格

### 示例

```bash
# 人读格式（默认）
skills-governance diff --target cursor

# 只对比 project 作用域
skills-governance diff --target cursor --scope project

# 只对比几个特定 skill
skills-governance diff --target cursor --skills code-review,pr-writer

# 反向：把 cursor 当基准，对比到 claude-code
skills-governance diff --tool cursor --target claude-code

# JSON 输出，脚本消费
skills-governance diff --target cursor --format json | jq '.drift'

# Markdown 输出，贴 PR
skills-governance diff --target cursor --format markdown > diff.md

# 只看 global 层的漂移（结合 jq 精确提取）
skills-governance diff --target cursor --scope global --format json \
  | jq -r '.drift[] | "\(.name): \(.a_hash) vs \(.b_hash)"'
```

### 报错

- `--target` 与 `--tool` 相同 → 报错（自己 diff 自己无意义）
- 任一端未安装 → 报错

---

## `install` — 搜索并安装

在**上游**搜索指定 skill 并装到当前工具；未命中报错。

### 参数

| flag | 必填 | 默认 | 说明 |
|------|-----|------|------|
| `--skills <list>` | **✓** | — | 要装的 skill 名（可多个逗号分隔） |
| `--tool <name>` | 否 | 当前工具 | 明确目标工具；多工具环境建议显式指定 |
| `-g` | 否 | — | 装到 global |
| `-a` | 否 | — | 装到 global + project 两处 |
| `--from <src>` | 否 | — | 跳过搜索，直接从路径/URL 装 |
| `--dry-run` / `-n` | 否 | — | 预览会装什么 |

> 默认作用域是 **project**（不是"两层都装"）。`-g` 和 `-a` 互斥。

### 搜索来源

两种路径：

1. **`--from <path\|url>` 显式来源**：跳过搜索，直接从指定的本地路径或 Git URL 装
2. **默认搜索**：在 GitHub topic `claude-skill` 下搜精确匹配 skill name 的仓库；命中即装，未命中报错

### 装机元数据

`install` 完成后，在 skill 目录内写 `.skills-governance.json`：

```json
{
  "installed_at": "2026-08-04T09:30:00Z",
  "source": "github:foo/code-review@a1b2c3d",
  "installed_by": "skills-governance install --skills code-review"
}
```

`pull` 沿这份元数据回上游拉最新版。

### 示例

```bash
# 装到当前项目（默认作用域）
skills-governance install --skills code-review

# 装到 global
skills-governance install -g --skills code-review

# global + 当前项目 都装（一次调用两处生效）
skills-governance install -a --skills code-review

# 一次装多个
skills-governance install --skills code-review,pr-writer,security-review

# 本地开发中的 skill 直接装（跳过搜索）
skills-governance install --skills my-skill --from ./my-skill/

# 从 Git URL 直接装
skills-governance install --skills my-skill --from https://github.com/foo/my-skill

# 从 Git URL + 指定分支/tag（借助 Git 语法）
skills-governance install --skills my-skill --from https://github.com/foo/my-skill#v1.2

# 预览：会装什么
skills-governance install --skills code-review --dry-run
```

### 报错

- `--skills` 未提供 → 报错
- 搜索未命中且未指定 `--from` → 报错，提示可用 `--from` 显式指定
- `--from` 路径 / URL 不可达 → 报错
- 目标位置已有同名 skill → 报错，提示先 `remove` 或改用 `pull`
- `-g` 与 `-a` 同时提供 → 报错（互斥）
- **Claude Code**：`install` 只写 `skills/`，绝不写 `plugins/`

---

## `remove` — 卸载

从当前工具移除指定 skill。**写操作前自动快照**，必要时可按快照手工恢复。

### 参数

| flag | 必填 | 默认 | 说明 |
|------|-----|------|------|
| `--skills <list>` | **✓** | — | 要卸的 skill 名 |
| `--tool <name>` | 否 | 当前工具 | 明确目标工具 |
| `-g` | 否 | — | 卸 global |
| `-a` | 否 | — | 卸 global + project 两处 |
| `--dry-run` / `-n` | 否 | — | 预览会卸什么 |
| `--force` | 否 | — | 遇不存在的 skill 静默跳过 |

### 示例

```bash
# 从当前项目卸
skills-governance remove --skills old-skill

# 从 global 卸
skills-governance remove -g --skills old-skill

# 从 global + 当前项目 都卸
skills-governance remove -a --skills old-skill

# 一次卸多个
skills-governance remove --skills old-a,old-b,legacy

# 预览：会动哪些文件？
skills-governance remove -a --skills old-skill --dry-run

# 批处理：跳过不存在的
skills-governance remove --skills maybe-here,maybe-not --force
```

### 报错与保护

- 要卸的 skill 不存在且未 `--force` → 报错
- `-g` 与 `-a` 同时提供 → 报错（互斥）
- **Claude Code**：若 skill 位于 `plugins/`（plugin 装的），**拒绝**卸载，提示走 `/plugin uninstall`
- 快照自动保存到 `~/.skills-governance/snapshots/<ts>/`，见 [04-engineering.md#自动快照](04-engineering.md#自动快照)

---

## `pull` — 更新到上游最新版

对已装 skill，沿装机时记录的 `source_ref` 回上游拉最新版。**不新增、不删除**。

### 参数

| flag | 必填 | 默认 | 说明 |
|------|-----|------|------|
| `--scope <s>` | 否 | 不指定 = global + project 两层 | 只更新指定作用域 |
| `--tool <name>` | 否 | 当前工具 | 明确目标工具 |
| `--skills <list>` | 否 | 全部 | 只更新指定 skill |
| `--dry-run` / `-n` | 否 | — | 预览会更新哪些 |

### 行为

1. 遍历目标 skill，读 `.skills-governance.json`
2. 按 `source_ref` 检查上游是否有新版本
3. 有更新 → 快照 + 覆盖；无更新 → 静默跳过
4. `source_ref` 失联（源仓库删了等）→ 报警但不 fail，继续其他

### 示例

```bash
# 更新当前工具的所有 skill（global + project）
skills-governance pull

# 只更新 project 层
skills-governance pull --scope project

# 只更新几个 skill
skills-governance pull --skills code-review,pr-writer

# 预览：谁需要更新？
skills-governance pull --dry-run

# 组合：global 层里的 code-review
skills-governance pull --scope global --skills code-review
```

### 报错与警告

- 无 `source_ref` 元数据（手动放进目录 / 非 `install` 装的）→ **警告并跳过**
- 上游访问失败（网络 / 401 等）→ 单个 skill 失败不影响其他
- **Claude Code**：plugin skill 静默跳过（有独立的 `/plugin update`）

---

## `copy` — 同工具跨项目复制

把 skills 从**一个项目**复制到**同一 AI 工具的另一个项目**。**跨项目、不跨 agent**。

### 参数

| flag | 必填 | 默认 | 说明 |
|------|-----|------|------|
| `--to <path>` | **✓** | — | 目标项目根目录 |
| `--tool <name>` | 否 | 当前工具 | 明确同工具复制所用 adapter |
| `--from <path>` | 否 | 当前 cwd | 源项目根目录 |
| `--skills <list>` | 否 | 全部 | 只复制指定 skill |
| `--dry-run` / `-n` | 否 | — | 预览会复制什么 |
| `--overwrite` | 否 | — | 冲突时覆盖 |
| `--interactive` | 否 | — | 冲突时逐个提示 |
| `--policy newest` | 否 | — | source mtime 较新时覆盖，否则跳过 |

### 行为约束

- **只操作 project 作用域**：global 是用户级共享，跨项目 copy global 无意义（若真要，走 `sync`）
- 冲突策略与 `sync` 一致：默认 skip + 报告；`--overwrite` 覆盖；`--interactive` 逐个决策；`--policy newest` 仅在来源较新时覆盖
- 目标项目若不存在对应工具的 project 目录（如 `.claude/skills/`）→ **自动创建**

### 示例

```bash
# 当前项目所有 skills 复制到另一个项目
skills-governance copy --to /path/to/other-project

# 明确源和目标
skills-governance copy --from ~/repos/team-a --to ~/repos/team-b

# 只复制几个 skill
skills-governance copy --to ~/repos/team-b --skills code-review,pr-writer

# 预览：会写哪些文件？
skills-governance copy --to ~/repos/team-b --dry-run

# 冲突时逐个决策
skills-governance copy --to ~/repos/team-b --interactive

# 强制覆盖（快照兜底）
skills-governance copy --to ~/repos/team-b --overwrite
```

### 报错

- `--to` 未提供 → 报错
- `--to` 路径不存在（不是目录）→ 报错（不自动创建仓库根，仅自动创建 skills 子目录）
- `--from` 与 `--to` 是同一项目 → 报错
- `--overwrite`、`--interactive`、`--policy` 任意两个同时提供 → 报错（互斥）
- **Claude Code**：plugin skill 静默跳过

---

## `sync` — 跨工具点对点同步

把**当前工具**的 skills 复制/更新到**指定另一个工具**。**必须**带 `--target`。

### 参数

| flag | 必填 | 默认 | 说明 |
|------|-----|------|------|
| `--target <name>` | **✓** | — | 目标工具名 |
| `--tool <name>` | 否 | 当前工具 | 明确源工具 |
| `--scope <s>` | 否 | 不指定 = global + project 两层 | 限定 scope |
| `--skills <list>` | 否 | 全部 | 限定 skill |
| `--dry-run` / `-n` | 否 | — | 预览 |
| `--overwrite` | 否 | — | 冲突覆盖 |
| `--interactive` | 否 | — | 冲突逐个决策 |
| `--policy newest` | 否 | — | source mtime 较新时覆盖，否则跳过 |

### 冲突策略

`sync` 遇到目标端已有同名但内容不同的 skill：

| 策略 | 触发 | 行为 |
|------|------|------|
| skip（默认） | 无 flag | 跳过 + 记入报告 |
| overwrite | `--overwrite` | 强制覆盖（快照保护） |
| interactive | `--interactive` | 逐个 y/n/d(iff) |
| newest | `--policy newest` | 来源目录 mtime 更新时覆盖，否则跳过 |

见 [04-engineering.md#冲突策略](04-engineering.md#冲突策略)。

### 示例

```bash
# 当前工具（比如 claude-code）→ cursor，所有 skills
skills-governance sync --target cursor

# 只同步 global
skills-governance sync --target cursor --scope global

# 只同步几个 skill
skills-governance sync --target cursor --skills code-review,pr-writer

# 预览：哪些会跳过（冲突），哪些会写？
skills-governance sync --target cursor --dry-run

# 强制覆盖冲突
skills-governance sync --target cursor --overwrite

# 交互式决策
skills-governance sync --target cursor --interactive

# 组合：把 project 层的 code-review 覆盖到 cursor
skills-governance sync --target cursor --scope project --skills code-review --overwrite
```

### 报错

- `--target` 未提供 → 报错
- `--target` 与当前工具相同 → 报错
- 任一端未安装 → 报错
- `--overwrite`、`--interactive`、`--policy` 任意两个同时提供 → 报错（互斥）
- **Claude Code**（源）：plugin skill 静默跳过

---

## `sync-all` — 一键广播

**零参数**。把**当前工具**的**所有 skills** 广播到**所有已识别的其他 AI 工具**。

### 参数

无。设计上**不接受任何 flag** —— 追求"一把梭"的确定性。要精细控制走 `sync`。

### 行为

1. 检测所有 adapter 的 `detect()`，选出**已安装**的其他工具（当前工具不算目标）
2. 对每个目标依次做 `sync --target <t>`，冲突走默认 skip
3. 每次执行都弹交互式确认并列出目标清单；脚本环境可设置 `SKILLS_GOVERNANCE_YES=1`
4. **Claude Code**（源）：plugin skill 静默跳过

### 示例

```bash
# 一键
skills-governance sync-all
# → 每次会提示："将广播到 cursor（冲突默认跳过）。继续？[y/N]"

# 脚本环境跳过确认
yes | skills-governance sync-all
```

### 边界

- 没有其他已安装工具 → 报错并列出仅识别到的当前工具
- cwd 有唯一项目标记时以该工具为源；只有 global 安装或 cwd 同时有多个项目标记时，设置 `SKILLS_GOVERNANCE_TOOL=<name>` 明确来源
- **不支持** `--dry-run` / `--overwrite` / `--interactive` / target 过滤 —— 保持零参数语义。要这些走 `sync`
- 部分目标失败：单个失败记录到 log，不 abort 其他目标；退出码非零
