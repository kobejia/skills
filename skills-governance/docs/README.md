# Skills Governance · 设计文档

> 治理多个 AI 编程工具（Claude Code / Cursor / Copilot / …）
> skills 资产的元 skill。跨工具、跨平台、两维作用域。

## 一句话

`skills-governance` = **工具适配器 + 平台搜索器 + 差异引擎 + 快照写入器 + HTML 报表**，
围绕 8 个动词组织：`analyze / list / diff / install / remove / pull / sync / sync-all`。

## 数据模型速记

一个 skill 由两个正交属性定位：

```
tool   ∈ { claude-code, cursor, copilot, ... }   ← 属于哪个 AI 工具
scope  ∈ { global, project }                     ← 装在用户级 or 仓库级
```

同名 skill 在多个 (tool, scope) 坐标共存时，就出现 **shadowing / drift / orphan** 等治理场景。

> **注**：Claude Code 的 skill 实际分布在 `skills/` 和 `plugins/` 两个物理目录，是工具内部实现差异，由 Claude Code adapter 静默统一，用户不感知、CLI 也不暴露。

## 阅读顺序

| 文档 | 内容 |
|------|------|
| [01-problem.md](01-problem.md) | 问题分析 + 核心概念 |
| [02-commands.md](02-commands.md) | 8 个命令的完整规格 + flag 词汇 |
| [03-platform-registry.md](03-platform-registry.md) | `install` 的平台搜索链 |
| [04-tool-adapters.md](04-tool-adapters.md) | ToolAdapter 机制 + 目录调研 |
| [05-engineering.md](05-engineering.md) | 幂等 / 快照 / 冲突 / 配置 / 日志 |
| [06-html-report.md](06-html-report.md) | `analyze` HTML 报表 |
| [07-roadmap.md](07-roadmap.md) | 分阶段落地 + 开放问题 |

## 源需求

[`prompts/skills-governance.md`](../prompts/skills-governance.md)
