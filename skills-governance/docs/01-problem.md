# 01 · 问题与核心概念

## 背景

AI 编程工具（Claude Code / Cursor / Copilot / Windsurf / Cline …）越来越多，每个都有独立的 skills 目录，还分 global / project 两个作用域。结果就是 skills 散落一地：

- 装了哪些？装在哪？—— 没人说得清
- 同一个 skill 在两个工具里都有，早已漂移
- 想清理 / 同步 / 审计 —— 无从下手

**skills 满天飞，没人管**。这个 skill 就是来管的。

## 核心数据模型

一个 skill 的身份由**两个正交属性**定位：

| 属性 | 取值 | 含义 |
|------|------|------|
| **tool** | claude-code / cursor / copilot / … | 属于哪个 AI 工具 |
| **scope** | global / project | 装在用户级还是仓库级 |

同名 skill 在多个 (tool, scope) 坐标下共存时，就产生了治理需求。

## 衍生概念：Shadowing

同名 skill 在 project 和 global 都存在时，project 优先级更高、会**屏蔽** global 的版本。这种"隐性冲突"平时看不见，可能造成"改了 global 但没生效"的困惑。治理时必须**显式暴露**。

## Claude Code 的特殊性

Claude Code 的 skills 实际会分布在**两个物理目录**：

```
~/.claude/skills/                              user 手写
~/.claude/plugins/<plugin>/skills/             plugin 带的
.claude/skills/                                项目里 user 手写
.claude/plugins/<plugin>/skills/               项目里 plugin 带的
```

**处理方式**：由 Claude Code adapter 静默合并，对外统一呈现 global / project 两层视图。

这个"origin"（user vs plugin）概念**只存在于 adapter 内部**，不暴露到 CLI，不出现在 list 显示里 —— 用户不需要区分这两个目录。

**为什么不暴露？**
- 其他 AI 工具没有这个概念，暴露它会破坏跨工具语义统一
- 对治理操作来说，plugin skill 有独立的更新机制（`/plugin update`），不应被本工具的 pull/sync 触碰。adapter 内部按需过滤即可

具体差异化处理见 [04-tool-adapters.md](04-tool-adapters.md#claude-code-adapterskills-与-plugins-的静默合并)。

## 跨工具治理的两个难点

1. **准确定位每个工具的 skills 目录**（含 global + project）—— 见 [04-tool-adapters.md](04-tool-adapters.md)
2. **`install` 的来源确定**：从哪些平台搜？—— 见 [03-platform-registry.md](03-platform-registry.md)
