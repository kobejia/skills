# Skills Governance · 设计文档 v3

> 治理**多个 AI 编程工具**（Claude Code / Cursor / Copilot / …）
> skills 资产的元 skill。跨工具、跨平台、两维作用域。

## v3 变更清单（相对 v2）

| # | 变化 | 影响 |
|---|------|------|
| 1 | scope 由三维（user/project/plugin）**收敛为两维**（global/project） | 数据模型改；list 输出格式改 |
| 2 | plugin 从"独立 scope"降级为 **skill 上的 origin 标签** | 一个 skill 同时属于某 scope + 某 origin |
| 3 | plugin origin **只在 Claude Code adapter 里出现** | 其它工具 adapter 都是 `origin.type=user` |
| 4 | Claude Code plugin **既可装 user 也可装 project** | plugin 标签可挂 global 也可挂 project |
| 5 | plugin 识别机制改为**检查 `.claude-plugin/plugin.json` manifest** | 不再靠"目录名叫 plugins/" |
| 6 | 引入 **shadowing**（同名时高优先级屏蔽低优先级）作为一等治理维度 | 新增 Shadowed section |
| 7 | 新增 **`promote`** 命令：把 plugin skill 拷到 `skills/` 变成用户可编辑副本 | 主流写场景 |
| 8 | `sync` 目标端若是 plugin 目录：**红字警告**"会被下次 `/plugin update` 覆盖" | 不禁止但劝退 |

## 阅读顺序

| 文档 | 内容 |
|------|------|
| [01-problem.md](01-problem.md) | 问题分析：两维作用域 + shadowing + 跨工具挑战 |
| [02-approaches.md](02-approaches.md) | 3 个方案 + 决策矩阵（v2 结论保留） |
| [03-tool-registry.md](03-tool-registry.md) | ToolAdapter + 路径发现 + **Claude Code plugin 检测详解** |
| [04-spec.md](04-spec.md) | 6 个命令：`list / analyze / diff / sync / update / promote` |
| [05-html-report.md](05-html-report.md) | HTML 报表：新增 **Shadowed** section |
| [06-roadmap.md](06-roadmap.md) | 分阶段落地 |

## 一句话

`skills-governance` = **工具适配器 + 扫描器 + 差异引擎 + 更新器 + 报表**，
围绕 6 个动词组织：`list / analyze / diff / sync / update / promote`。

## 数据模型速记

```
一个 skill 有两个正交属性：
  scope  ∈ { global, project }         ← 作用域（跟人 or 跟仓库）
  origin ∈ { user, plugin:<name> }     ← 来源（自己写的 or 插件带的）

组合：
  claude-code · global · user            我写在 ~/.claude/skills/ 的
  claude-code · global · plugin:pr-kit   插件装在 ~/.claude/plugins/ 的
  claude-code · project · user           项目里手写的
  claude-code · project · plugin:team    项目里通过 plugin 装的
```

## 源需求

[`prompts/skills-governance.md`](../prompts/skills-governance.md)
