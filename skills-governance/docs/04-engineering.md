# 04 · 工程约束

## 幂等

所有命令重复执行结果一致：

- `sync` / `copy` 若目标端已有内容相同的同名 skill → 无操作、无 log
- `install` 若已安装且版本相同 → 无操作、提示
- `remove` 若不存在 → 退出非零；`--force` 可静默跳过
- `pull` 若已是最新版 → 无操作

## dry-run

以下命令一律支持 `-n` / `--dry-run`：`install` / `remove` / `pull` / `copy` / `sync`。

（`sync-all` 是零参数命令，不支持 flag —— 若要预览广播影响，对每个目标单独跑 `sync --target <t> --dry-run`。）

行为：**只输出会做什么，不写 skill、快照或日志**。为读取本地/Git 来源创建的系统临时目录会在命令结束时清理。

```
[DRY-RUN] install code-review to ~/.claude/skills/code-review/
          from  github:foo/code-review@a1b2c3d
          would touch 3 files, ~14KB
```

## 自动快照

所有会**覆盖或删除既有内容**的操作执行前，把即将改动的文件打包快照。纯新增没有旧内容可捕获，不创建空快照：

```
~/.skills-governance/snapshots/
├── 2026-08-04T09-30-00/
│   ├── manifest.json          ← 操作命令 + 影响文件清单
│   └── files/
│       └── claude-code/global/code-review/  ← 完整拷贝
```

- 默认保留最近 20 次
- adapter 写入使用同目录 staging + backup 切换；新目录切换失败时自动恢复旧目录
- 当前没有自动 restore 命令，快照用于审计和手工恢复

## 冲突策略

`sync` / `copy` 遇到目标端已有同名但内容不同的 skill：

| 策略 | 触发方式 | 行为 |
|------|---------|------|
| skip（默认） | 默认 | 跳过 + 记入报告 |
| overwrite | `--overwrite` | 强制覆盖（有快照保护） |
| interactive | `--interactive` | 逐个提示 y/n/d；d 展示文件级新增、删除、变化摘要 |
| newest | `--policy newest` | 按 skill 目录 mtime 选择较新的 |

`sync-all` 零参数，只走默认 skip；如需覆盖走 `sync --target <t> --overwrite` 逐个。

## 日志

写操作与 `analyze` 追加到 `~/.skills-governance/log.jsonl`；`--dry-run` 不写日志：

```json
{"ts":"2026-08-04T09:30:00Z","cmd":"install","args":{"skills":"code-review"},"result":"ok","snapshot":"2026-08-04T09-30-00"}
{"ts":"2026-08-04T09:40:11Z","cmd":"sync-all","result":"ok","targets":["cursor"],"failed":0}
```

单行 JSON 一条，便于 `tail` / `jq` 审计。

日志是 best-effort 审计辅助；日志目录不可写时不覆盖命令本身的业务退出码。
