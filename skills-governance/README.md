# skills-governance

一个治理多个 AI 编程工具（Claude Code / Cursor / Copilot / …）skills 资产的元 skill。

> **状态**：设计阶段（v3）· 尚未有可执行实现

## 目录

- [prompts/](prompts/skills-governance.md) —— 原始需求
- [docs/](docs/README.md) —— 设计文档（问题分析、方案、工具适配层、命令规格、HTML 报表、路线图）

从设计文档入手请直接读 [docs/README.md](docs/README.md)。

## 一句话

> `list · analyze · diff · sync · update · promote` —— 六个动词治理散落在
> 各工具 `global / project` 作用域下的 skills，识别 user / plugin 来源，
> 检测 shadowing 隐性冲突，跨工具比对与同步。
