# 01 · 问题与核心概念

## 背景

AI 编程工具越来越多，每个都有独立或共享的 skills 目录，还分 global / project 两个作用域。当前实现先支持 Claude Code 与 Cursor：

- 装了哪些？装在哪？—— 没人说得清
- 同一个 skill 在两个工具里都有，早已漂移
- 想清理 / 同步 / 审计 —— 无从下手

**skills 满天飞，没人管**。这个 skill 就是来管的。

## 核心数据模型

一个 skill 副本由名称加上 **tool × scope** 坐标定位：

| 属性 | 取值 | 含义 |
|------|------|------|
| **name** | code-review / … | skill 的逻辑身份 |
| **tool** | claude-code / cursor / copilot / … | 属于哪个 AI 工具 |
| **scope** | global / project | 装在用户级还是仓库级 |

同名 skill 在多个 (tool, scope) 坐标下共存时，就产生了治理需求。

## 衍生概念：Shadowing

同名 skill 在 project 和 global 都存在时，project 优先级更高、会**屏蔽** global 的版本。这种"隐性冲突"平时看不见，可能造成"改了 global 但没生效"的困惑。治理时必须**显式暴露**。

## Claude Code 的特殊性

Claude Code 的 skills 实际会分布在**两个物理目录**：

```
~/.claude/skills/                              user 手写
~/.claude/plugins/installed_plugins.json       已安装 plugin 登记
~/.claude/plugins/cache/**/<version>/skills/   plugin cache 中的 skill
.claude/skills/                                项目里 user 手写
```

**处理方式**：由 Claude Code adapter 静默合并，对外统一呈现 global / project 两层视图。

插件 skill 按 Claude Code 语义显示为 `plugin:skill`，避免与 standalone skill 混淆。HTML Inventory 保留内部 origin 供审计，但普通树状清单不增加额外目录层级。

插件 skill 有独立更新机制，不应被本工具的 `pull` / `copy` / `sync` / `remove` 触碰。命名空间让这种只读边界可见且可筛选。

具体差异化处理见 [03-tool-adapters.md](03-tool-adapters.md#claude-code-adapterskills-与-plugins-的静默合并)。

## 跨工具治理的两个难点

1. **准确定位每个工具的 skills 目录**（含 global + project）—— 见 [03-tool-adapters.md](03-tool-adapters.md)
2. **`install` 的来源确定**：从哪找到 skill？—— 见 [02-commands.md](02-commands.md#install-搜索来源)
