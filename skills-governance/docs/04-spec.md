# 04 · 命令规格（v3 · 6 条）

## 全局约定

- 所有写操作**默认 dry-run**，需 `--apply` 才真写
- 输出：默认表格 / 树，`--json` 用于 pipeline
- 引用 skill 用 id：`<tool>:<scope>:<name>`，例如 `claude-code:global:review`
  - 若需要精确到 origin，尾部加 `#user` 或 `#plugin:<name>`
- `--tool <id>` 可多次；不写则全部
- `--project <path>` 可多次；不写则 CWD（git repo 根）
- CI 开关：`--fail-on drifts,duplicates,structural,semantic,shadowed`

## 2.1 `list` —— 层次清单 ⭐（v3 输出格式修订）

```
$ skgov list
claude-code
├── global   (~/.claude/skills)
│   ├── review              [user]                opus     3.2 KB    3d
│   ├── init                [user]                          1.1 KB   10d
│   └── review              [plugin: pr-toolkit]  ⚠ shadowed by [user] 42% differ
├── global   (~/.claude/plugins)
│   ├── (pr-toolkit) review [plugin]              → see above (shadowed)
│   └── (starter)   scaffold [plugin]              sonnet   2.4 KB   30d
└── project  (.claude/skills)
    └── skills-governance   [user]                          2.8 KB   1h

cursor
├── global   (~/.cursor/rules)   (none)
└── project  (.cursor/rules)
    ├── general.mdc                                         0.8 KB  15d
    └── typescript.mdc                                      1.4 KB  15d

copilot
└── project  (.github/copilot-instructions.md)              (42 lines)
```

关键格式点：
- Origin 用**行内标签** `[user]` / `[plugin: xxx]`，不再分层
- **Shadowing** 明确标出：被屏蔽项行末显示 `⚠ shadowed by [user] 42% differ`
- Plugin 提供的 skill 前缀 `(pluginName)` 便于分组阅读

### 常用参数

```
--tool claude-code                # 限工具（可多次）
--scope global|project
--origin user|plugin              # 按 origin 过滤（新增）
--plugin <name>                   # 只看某插件带来的（新增）
--summary                         # 计数摘要
--show-shadowed                   # 默认已显示，加此展开屏蔽详情
--json
--debug-paths
```

### 摘要（原 status）

```
$ skgov list --summary
tool          global  project  total  user  plugin  shadowed
claude-code       30        1     35    28       7         2
cursor             0        2      2     2       0         0
copilot            —        1      1     1       0         0
──────────────────────────────────────────────────────────────
duplicates: 3   drifts: 1   stale>180d: 5
```

## 2.2 `analyze` —— 深挖 + HTML

```
skgov analyze [--output report.html] [--json report.json]
              [--include-semantic]
              [--tool ...] [--project ...]
              [--fail-on ...]
```

流程：`scan → parse → normalize → detect(shadowing/dup/drift) → (semantic) → render`

产物见 [05-html-report.md](05-html-report.md)。

## 2.3 `diff` —— 跨工具/作用域/origin 比对

```
# ① 按 name 自动找所有端
skgov diff review
   →  比对 all (tool, scope, origin) 组合下的 review

# ② 精确两端
skgov diff claude-code:global:review#user  claude-code:global:review#plugin:pr-toolkit

# ③ 一次性 diff 所有 shadowed
skgov diff --all-shadowed

# ④ 跨工具重名
skgov diff --all-overlaps

# ⑤ 工具内漂移
skgov diff --within claude-code review
```

输出示例：

```
diff · review (2 sources, same tool)
──────────────────────────────────────────────
[a] claude-code:global:review#user      ~/.claude/skills/review/          [active]
[b] claude-code:global:review#plugin:pr-toolkit
    ~/.claude/plugins/pr-toolkit/skills/review/                            [shadowed by a]

frontmatter (normalized):
  a.model = sonnet          b.model = opus
  a.allowed-tools = [R,G]   b.allowed-tools = [R,G,B]

body diff:
  … 27 lines added, 12 removed …

reconcile options:
  skgov promote b        # 把 plugin 版本 promote 成 user，覆盖 a
  skgov diff --format side-by-side b a
```

## 2.4 `sync` —— 同步（工具内 or 工具间）

```
skgov sync --from <id> --to <id-or-selector>
           [--strategy overwrite|merge-frontmatter|refuse-if-diff]
           [--backup-dir PATH]
           [--dry-run | --apply]
```

### 场景

```
# 工具内：project → global 提升（user origin）
skgov sync --from claude-code:project:review --to claude-code:global

# 工具间：Claude → Cursor（走 translateFrom）
skgov sync --from claude-code:global:review --to cursor:global
   ⚠ will drop: allowed-tools, model
   ⚠ translation is lossy

# ⚠️ 写入 plugin 目录（不推荐）
skgov sync --from claude-code:global:review#user --to claude-code:global:review#plugin:pr-toolkit
   🚨 target is inside a plugin directory
   🚨 your changes WILL be lost on next `/plugin update pr-toolkit`
   🚨 consider `skgov promote` in the reverse direction instead
   proceed only with --i-know-what-im-doing
```

### 兜底
- 覆盖前**自动 backup** 到 `<target-root>/.trash/<name>-<ts>/`
- 可 `skgov sync --restore`（v0.5）

## 2.5 `promote` —— plugin skill → user 副本 ⭐（v3 新增）

主流写场景：把插件里的 skill 拷出来自己改。

```
skgov promote <id-or-name>
              [--to global|project]     # 默认 global
              [--rename <newname>]      # 避免与原 plugin 版本冲突时
              [--strategy overwrite|refuse-if-exists]
              [--dry-run | --apply]
```

### 语义

- 读取 plugin origin 的 skill
- 复制到 `~/.claude/skills/<name>/` 或 `<repo>/.claude/skills/<name>/`
- 新副本的 `origin.type = "user"`；frontmatter 追加 `promoted_from: "<plugin-name>"` 便于追溯
- 结果：**新副本会屏蔽原 plugin 版本**（因 user > plugin 优先级）

### 示例

```
$ skgov promote claude-code:global:review#plugin:pr-toolkit
plan:
  copy ~/.claude/plugins/pr-toolkit/skills/review/
    → ~/.claude/skills/review/
  add frontmatter:
    promoted_from: pr-toolkit
    promoted_at: 2026-08-03

after apply, this new skill will shadow the plugin version.
run with --apply to proceed.
```

`--rename` 用于并存场景：

```
$ skgov promote review#plugin:pr-toolkit --rename review-mine
# 结果：新增 ~/.claude/skills/review-mine/，plugin 原版继续生效
```

## 2.6 `update` —— 从上游拉最新

```
skgov update -name <name> [--tool <id>]
skgov update -all [--tool <id>]
```

### 数据源优先级
1. skill frontmatter 的 `source` 字段
2. `~/.skgov/registry.yaml`
3. skill 目录本身是 git → `git fetch && git merge --ff-only`

### 对不同 origin 的默认策略

| origin | 行为 |
|--------|------|
| **user** | 按数据源 fetch → diff → 冲突时按策略处理 |
| **plugin** | **不改 plugin 目录**；提示"请走 `/plugin update <name>` 或 `skgov promote` 后再 update" |

### 冲突处理（user origin）

```
$ skgov update -name review
review · claude-code:global:review#user
  installed  2026.05.01  (hash …)
  upstream   2026.08.01
  local diff: 12 lines detected
  →  refusing to overwrite; use one of:
     --strategy overwrite       drop local changes
     --strategy fork-local      backup local as review-local, install upstream
     --strategy skip
```

## 3. 全局 flag 一览

| flag | 说明 |
|------|------|
| `--tool <id>` | 限工具，可多次 |
| `--project <path>` | 追加项目根，可多次 |
| `--origin user|plugin` | 按 origin 过滤 |
| `--plugin <name>` | 只看某插件 |
| `--json` | 结构化输出 |
| `--verbose` / `-v` | 详细日志 |
| `--debug-paths` | 显示路径发现来源 |
| `--config <file>` | 覆盖默认 config |
| `--no-color` | CI 友好 |
| `--fail-on ...` | CI 退出码 |
| `--dry-run` | 写操作默认 |
| `--apply` | 真执行 |
| `--i-know-what-im-doing` | 覆盖 plugin 目录时必需 |

## 4. 退出码

| code | 含义 |
|------|------|
| 0 | OK |
| 1 | 一般错误 |
| 2 | 输入错 |
| 10 | 检测到问题（配合 `--fail-on`） |
| 11 | 需 `--apply` 但只跑了 dry-run |
| 12 | 需 `--i-know-what-im-doing` 但未提供 |
| 20 | 备份失败，已中止 |
| 30 | 上游拉取失败 |

## 5. 配置文件

`~/.skgov/config.yaml`：

```yaml
tools:
  claude-code:
    roots:
      global:  [~/.claude/skills, ~/.claude/plugins]
      project: [.claude/skills, .claude/plugins]

projects:
  - D:/github-code/skills-governance

staleness_days: 180

shadowing:
  warn_semantic_diff_over: 30   # 差异超过此比例，视为"隐性风险"上报

sync:
  strategy: overwrite
  auto_backup: true
  refuse_plugin_target: true    # 默认拒写 plugin 目录

promote:
  default_scope: global
  add_provenance_frontmatter: true

update:
  registry: ~/.skgov/registry.yaml
  user_origin_strategy: refuse-if-local-diff
  plugin_origin_strategy: skip-with-hint

report:
  theme: auto
```

## 6. 命令依赖关系

```
        ┌─────────┐
        │  list   │  ← 基础扫描，所有命令依赖它
        └────┬────┘
             │
   ┌─────────┼──────────┬──────────┬──────────┐
   ↓         ↓          ↓          ↓          ↓
analyze    diff       sync      update    promote
                        │          │          │
                        └── dry-run 默认，--apply 才写
```
