# 03 · `install` 的平台注册表

`install` 需要从"某处"找到 skill 并装到本地。这个"某处"由一条**平台链**定义。

## 平台链（初版）

按优先级从高到低搜索，命中即装：

| 优先级 | 平台 | 类型 | 说明 |
|--------|------|------|------|
| 1 | 本地路径 | `--from <path>` | 显式指定，跳过搜索（开发调试） |
| 2 | Git URL | `--from <url>` | 显式指定，跳过搜索（装任意仓库） |
| 3 | 企业内部 registry | HTTP API | 从配置读 endpoint，私有优先 |
| 4 | Anthropic 官方 skills 索引 | HTTP / Git | 官方聚合（待官方发布后启用） |
| 5 | GitHub topic 搜索 | GitHub Search API | 兜底，搜 topic `claude-skill` |

## 搜索策略

- 有 `--from <src>` → 直接使用 src，不走搜索
- 无 `--from` → 从优先级 3 起逐层搜，**首个精确匹配 skill name** 的返回
- 全部未命中 → 报错，输出已搜索平台清单
- `install --dry-run` → 列出**所有平台的候选**，标出会被选中的那个

## 歧义处理

- 多平台同时精确命中 → 高优先级胜出（静默）
- 需要绕过默认优先级 → `--platform <name>` 强制指定该平台

## 配置格式

`~/.skills-governance/config.toml` 里的平台段：

```toml
[[platforms]]
name = "internal"
type = "http-registry"
endpoint = "https://codebuddy.woa.com/skills"
priority = 30

[[platforms]]
name = "anthropic-official"
type = "git-registry"
endpoint = "https://github.com/anthropics/skills"
priority = 40

[[platforms]]
name = "github-topic"
type = "github-search"
topic = "claude-skill"
priority = 50
enabled = true
```

- `priority` 数字越小越先搜；本地路径 / Git URL 硬编码为 10 / 20，不出现在配置里
- `enabled = false` 可临时禁用某平台

## 装机元数据

`install` 完成后，在 skill 目录内写一份 `.skills-governance.json`：

```json
{
  "installed_at": "2026-08-03T12:34:56Z",
  "platform": "github-topic",
  "source_ref": "https://github.com/foo/code-review",
  "commit": "a1b2c3d",
  "installed_by": "skills-governance install --skills code-review"
}
```

`pull` 沿这份元数据回上游拉最新版。

## P0 / P1 拆分

- **P0**：优先级 1、2、5（本地路径 / Git URL / GitHub topic）—— 三层即可闭环，不依赖任何未定接口
- **P1**：优先级 3、4（企业内部 registry / 官方索引）—— 等接口就位

## 未解决的问题

- 企业内部 registry 的实际 endpoint（如 `codebuddy.woa.com/skills` 是否可用）
- GitHub topic 用哪个 tag（`claude-skill` / `claude-code-skill` / `ai-skill`）作为社区约定
- Anthropic 官方索引是否已有可用接口

见 [07-roadmap.md#开放问题](07-roadmap.md#开放问题等确认)。
