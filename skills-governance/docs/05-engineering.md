# 05 · 工程约束

## 幂等

所有命令重复执行结果一致：

- `sync` 若目标端已有内容相同的同名 skill → 无操作、无 log
- `install` 若已安装且版本相同 → 无操作、提示
- `remove` 若不存在 → 报错但不致命（`--force` 可静默）
- `pull` 若已是最新版 → 无操作

## dry-run

以下命令一律支持 `-n` / `--dry-run`：`install` / `remove` / `pull` / `sync` / `sync-all`。

行为：**只输出会做什么、不写盘**。格式示例：

```
[DRY-RUN] install code-review to ~/.claude/skills/code-review/
          from  github-topic:foo/code-review@a1b2c3d
          would touch 3 files, ~14KB
```

## 自动快照

所有**写操作**执行前，把即将改动的文件打包快照：

```
~/.skills-governance/snapshots/
├── 2026-08-03T12-34-56/
│   ├── manifest.json          ← 操作命令 + 影响文件清单
│   └── files/
│       └── claude-code/global/code-review/  ← 完整拷贝
```

- 默认保留最近 20 次；配置可覆盖
- `snapshot restore <id>` 一键回滚（Phase 5 命令）

## 冲突策略

`sync` 遇到目标端已有同名但内容不同的 skill：

| 策略 | 触发方式 | 行为 |
|------|---------|------|
| skip（默认） | 默认 | 跳过 + 记入报告 |
| overwrite | `--overwrite` | 强制覆盖（有快照保护） |
| interactive | `--interactive` | 逐个提示 y/n/d(iff) |
| newest | `--policy=newest` | 按 mtime / commit 时间选新的 |

`sync-all` 零参数，只走默认 skip；如需批量覆盖走 `sync --target <t> --overwrite` 逐个。

## 配置文件

`~/.skills-governance/config.toml`：

```toml
# 覆盖 adapter 默认目录（可选）
[tools.claude-code]
global_dir = "~/.claude/skills"
project_dir = ".claude/skills"

# install 平台链（见 03-platform-registry.md）
[[platforms]]
name = "internal"
type = "http-registry"
endpoint = "https://codebuddy.woa.com/skills"
priority = 30

[[platforms]]
name = "github-topic"
type = "github-search"
topic = "claude-skill"
priority = 50

# 忽略清单：这些 skill 名不参与 sync / sync-all
ignore_skills = ["experimental-*", "personal-notes"]

# 快照保留数
snapshot_keep = 20

# analyze 报表模板路径（可选）
report_template = "~/.skills-governance/templates/analyze.html.hbs"
```

## 日志

所有操作追加到 `~/.skills-governance/log.jsonl`：

```json
{"ts":"2026-08-03T12:34:56Z","cmd":"install","args":{"skills":"code-review"},"result":"ok","snapshot":"2026-08-03T12-34-56"}
{"ts":"2026-08-03T12:40:11Z","cmd":"sync-all","result":"ok","touched":["cursor","copilot"]}
```

单行 JSON 一条，便于 `tail` / `jq` 审计。
