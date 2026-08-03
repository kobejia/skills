# skills-governance

一个治理多个 AI 编程工具（Claude Code / Cursor / Copilot / …）skills 资产的元 skill。

> **状态**：设计阶段（v3）· 尚未有可执行实现

## 目录

- [prompts/](prompts/skills-governance.md) —— 原始需求
- [docs/](docs/README.md) —— 设计文档（问题分析、命令规格、平台注册表、工具适配层、工程约束、HTML 报表、路线图）

从设计文档入手请直接读 [docs/README.md](docs/README.md)。

## 一句话

> `analyze · list · diff · install · remove · pull · sync · sync-all` ——
> 八个动词，治理散落在各工具 `global / project` 作用域下的 skills：
> 平台搜索安装、跨工具同步、漂移检测、shadowing 暴露。
