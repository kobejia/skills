# skills

个人 AI 编程工具 skills 合集。用于**集中式管理**我开发或整理的 skill 资产。

## 合集内容

| Skill | 状态 | 简介 |
|-------|:----:|------|
| [skills-governance](skills-governance/) | 设计中 (v3) | 治理多 AI 编程工具的 skills 资产：清单、比对、同步、更新 |
| [k-analyze-and-design](k-analyze-and-design/SKILL.md) | 可试用 | 用直白短句、图和编号列表讲清设计方案、业务流程和 Bug |
| [k-git-ops](k-git-ops/SKILL.md) | 可试用 | 提交推送开发分支、合并到测试分支、发起 MR 或打标签 |

后续新增的 skill 都会以**独立子目录**形式加入本仓库。

## 目录约定

每个 skill 占一个子目录，推荐结构：

```
<skill-name>/
├── README.md            skill 概览与入口
├── prompts/             原始需求 / 灵感来源
├── docs/                设计文档（若有）
└── SKILL.md             (可选) 如果这个目录就是一个可用 skill，
                         按 Claude Code 规范放 SKILL.md 与相关脚本
```

## 用途设想

这个合集可以被以下方式消费：

- **直接阅读**：从 GitHub 浏览各 skill 的设计与实现
- **拷贝安装**：把某个子目录拷到 `~/.claude/skills/<name>/` 使用（当子目录已包含 `SKILL.md` 时）
- **git submodule**：在其它项目 `.claude/skills/` 下引入此仓库某个子目录
- **参考模板**：抄别人 skill 的组织方式与文档规范

## License

MIT · 见 [LICENSE](LICENSE)
