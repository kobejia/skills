# Skills Governance · 设计文档

> 治理 Claude Code 与 Cursor 的 Agent Skills；其他工具通过 adapter 后续扩展。
> skills 资产的元 skill。跨工具、跨平台、两维作用域。

## 一句话

`skills-governance` = **工具适配器 + 差异引擎 + 快照写入器 + HTML 报表**，
围绕 9 个动词组织：`analyze / list / diff / install / remove / pull / copy / sync / sync-all`。

## 数据模型速记

一个 skill 副本由名称加上 tool × scope 坐标定位：

```
name   = code-review                                ← skill 的逻辑身份
tool   ∈ { claude-code, cursor, copilot, ... }   ← 属于哪个 AI 工具
scope  ∈ { global, project }                     ← 装在用户级 or 仓库级
```

同名 skill 在多个 (tool, scope) 坐标共存时，就出现 **shadowing / drift / orphan** 等治理场景。

> **注**：Claude Code standalone skill 与 plugin skill 都纳入清单。插件 skill 使用 Claude Code 的 `plugin:skill` 命名空间，并保持只读；Cursor 原生读取 `.cursor/skills` 与 `.agents/skills`。

## 阅读顺序

| 文档 | 内容 |
|------|------|
| [01-problem.md](01-problem.md) | 问题分析 + 核心概念 |
| [02-commands.md](02-commands.md) | 9 个命令的完整规格 + flag 词汇 + `install` 搜索来源 |
| [03-tool-adapters.md](03-tool-adapters.md) | ToolAdapter 机制 + 目录调研 |
| [04-engineering.md](04-engineering.md) | 幂等 / 快照 / 冲突 / 日志 |
| [05-html-report.md](05-html-report.md) | `analyze` HTML 报表 |
| [06-roadmap.md](06-roadmap.md) | 分阶段落地 + 开放问题 |

## 源需求

[`prompts/skills-governance.md`](../prompts/skills-governance.md)
