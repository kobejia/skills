# skills-governance

一个治理多个 AI 编程工具 skills 资产的元 skill；当前已实现 Claude Code 与 Cursor，其他工具通过 adapter 扩展。

> **状态**：Claude Code + Cursor MVP 可用（Node ≥18），核心行为有端到端测试。

## 目录

- [prompts/](prompts/skills-governance.md) —— 原始需求
- [docs/](docs/README.md) —— 设计文档（问题分析、命令规格、工具适配层、工程约束、HTML 报表、路线图）

从设计文档入手请直接读 [docs/README.md](docs/README.md)。

## 一句话

> `analyze · list · diff · install · remove · pull · copy · sync · sync-all` ——
> 九个动词，治理散落在各工具 `global / project` 作用域下的 skills：
> 搜索安装、跨项目复制、跨工具同步、漂移检测、shadowing 暴露。

## 快速开始

```bash
npm test
node bin/skills-governance.js list --tool claude-code
node bin/skills-governance.js diff --tool claude-code --target cursor
node bin/skills-governance.js analyze -o skills-report.html
```

Claude Code adapter 支持 standalone skills、安装插件 cache、manifest 自定义 skill 路径和单-skill 插件。Cursor adapter 读取 `.cursor/skills` 与 `.agents/skills`，写入统一落到 `.cursor/skills`。
