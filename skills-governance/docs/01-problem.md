# 01 · 问题分析（v3）

## 1. 用户诉求（累积）

- **多工具、多项目**：Claude Code / Cursor / Copilot 各有各的路径规则
- **多作用域**：global（跟人） vs project（跟仓库）
- **跨平台**：Windows / macOS / Linux
- **路径发现**是硬难题（用户明确点出）
- **plugin 是标签，不是维度**（v3 澄清）

## 2. 两维作用域拓扑

不再是"三个 scope"，而是**两维 × N 个工具**：

|             | Claude Code | Cursor | Copilot | Cline | ... |
|-------------|:-----------:|:------:|:-------:|:-----:|:---:|
| **global**  | ✅ `~/.claude/skills/` | ✅ `~/.cursor/rules/` | — | ✅ | |
| **project** | ✅ `.claude/skills/`   | ✅ `.cursor/rules/`   | ✅ `.github/copilot-instructions.md` | | |

**plugin 不在这张表里**。plugin 是 skill 的 origin 属性，正交于 scope。

## 3. 每个 skill 的两个正交属性

```
                  ┌── scope: global | project        (在哪个作用域生效)
一个 skill ─┤
                  └── origin: user | plugin:<name>    (谁写的/装的)
```

排列组合的意义：

| scope | origin | 例子 | 治理关注点 |
|-------|--------|------|-----------|
| global | user | 我自己在 `~/.claude/skills/review/` 写的 | 漂移、失效、语义重叠 |
| global | plugin:X | 装 X 插件带来的 `review` | 是否被同名 user skill 屏蔽 |
| project | user | 项目 `.claude/skills/` 里的规范 | 团队共享、要不要提到 global |
| project | plugin:X | 项目级 plugin 装来的 | 同上 + 更新是否跟得上 |

## 4. Shadowing —— 隐性冲突（v3 新增维度）

Claude Code 同名时的优先级（高 → 低）：

```
enterprise-managed
       ↓
~/.claude/skills/            ← global · user
       ↓
<repo>/.claude/skills/       ← project · user
       ↓
~/.claude/plugins/.../skills/ ← global · plugin  (被屏蔽)
       ↓
<repo>/.claude/plugins/.../skills/ ← project · plugin
```

**含义**：如果 `~/.claude/skills/review/` 存在，任何 plugin 带的 `review` 都**静默失效**。
用户经常不知道自己屏蔽了 plugin 里的功能——这正是治理工具的价值点。

治理产出：

```
⚠ review · claude-code
    [active]   ~/.claude/skills/review/                                  user
    [shadowed] ~/.claude/plugins/pr-toolkit/skills/review/               plugin:pr-toolkit
    两个 description 语义差异 42%，模型看到的是 [active] 版本
    建议：跑 `skgov diff review` 检查两者差异
```

## 5. 治理维度（9 项，本轮新增第 9 项）

| # | 维度 | 含义 |
|---|------|------|
| 1 | 作用域 | global / project |
| 2 | 来源 | user / plugin:X |
| 3 | 新鲜度 | mtime；上游是否有更新 |
| 4 | 工具内重复 | 同工具同名 |
| 5 | 工具内漂移 | 同工具同名内容不同 |
| 6 | 触发质量 | description 具体度 |
| 7 | 结构合规 | 必要字段、schema |
| 8 | 覆盖 / 冲突 | 描述语义重叠 |
| 9 | **Shadowing** | 同名时被高优先级屏蔽（v3 新增） |

## 6. 六个用户动作（v3 新增 `promote`）

- `list`    —— 我在各工具下到底有啥？（树状层次 + origin 标签）
- `analyze` —— 多维度深挖 + 好看 HTML
- `diff`    —— 跨工具 / 跨作用域 / 跨 origin 比对
- `sync`    —— A 拷到 B（工具内 or 工具间）
- `update`  —— 从上游拉最新（`-name` / `-all`）
- **`promote`** —— **把 plugin skill 拷到 `skills/` 变成 user origin 副本**（v3 新增）

砍掉：`status`（→ `list --summary`）、`plan`（→ 所有写命令默认 dry-run）

## 7. 核心难题：路径发现（同 v2）

见 [03-tool-registry.md](03-tool-registry.md) 的 4 级冗余策略。

## 8. `update` 上游来源（同 v2）

按优先级：frontmatter `source` → registry.yaml → git checkout。

## 9. 非目标

- ❌ 造 skill（`skill-creator`）
- ❌ 触发效果评测
- ❌ 对接各工具的 plugin marketplace 做安装/卸载
- ❌ 云同步

## 10. 成功标准

跑一次 `skgov analyze` 后能立即回答：

1. 各工具在 global/project 各有多少 skill？多少来自 user、多少来自 plugin？
2. 有没有 skill 被 shadow 了？我知不知道？
3. 有哪些跨工具同名/近义的 skill？
4. 想把 plugin 里的 `X` promote 出来自己改，会不会覆盖什么？
5. `skgov update -all` 会做什么？跳过哪些（因为本地改过）？
