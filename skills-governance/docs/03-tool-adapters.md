# 03 · Tool Adapter 机制

每个支持的 AI 工具由一个 **ToolAdapter** 抽象：定位目录、读写 skills、静默处理该工具的内部布局差异。核心逻辑（命令层）**只跟 ToolAdapter 接口打交道**。

## 接口

```typescript
interface ToolAdapter {
  name: string;                              // "claude-code" / "cursor" / ...

  // 目录发现
  detect(): { installed: boolean; version?: string };
  globalDir(): string | null;                // 已展开的绝对路径
  projectDir(cwd: string): string | null;

  // skill IO
  listSkills(scope: 'global' | 'project'): Skill[];
  readSkill(name: string, scope: Scope): SkillContent;
  writeSkill(name: string, scope: Scope, content: SkillContent): void;
  removeSkill(name: string, scope: Scope): void;
}
```

`Skill` 的公开输出包含 name / description / path / source_ref 等字段；adapter 另保留 `internalOrigin` 供命令层执行 plugin 只读保护，不把 cache 布局泄漏为用户操作路径。

## 目录调研

| 工具 | global 目录 | project 目录 | 备注 |
|------|-------------|--------------|------|
| Claude Code | `~/.claude/skills/` + `installed_plugins.json` 指向的 cache | `.claude/skills/` + project-scope plugin 记录 | plugin skill 使用命名空间、只读 |
| Cursor | `~/.cursor/skills/` + `~/.agents/skills/` | `.cursor/skills/` + `.agents/skills/` | 支持嵌套分类目录；写入 `.cursor/skills/` |
| GitHub Copilot | ？ | ？ | 待调研 |
| Windsurf | ？ | ？ | 待调研 |
| Cline | ？ | ？ | 待调研 |

**平台差异**：
- macOS / Linux：`~` = `$HOME`
- Windows：`~` = `%USERPROFILE%`，路径分隔符 `\`

## Claude Code adapter：`skills/` 与 `plugins/` 的静默合并

Claude Code 的 skill 分布在 standalone 目录和已安装插件 cache：

- `skills/`：user 手写
- `plugins/installed_plugins.json`：已安装插件与当前 cache 路径
- cache 中插件根的 `skills/`、manifest 自定义 `skills` 路径，或根 `SKILL.md`

adapter 只读取登记文件中仍安装的插件，避免把 cache 中保留的旧版本算进清单。插件 skill 以 `plugin:skill` 命名，并保留 `internalOrigin`：

| 场景 | plugin 来源的 skill 处理 |
|------|--------------------------|
| `list` | 一起列出，以 `plugin:skill` 命名空间区分 |
| `analyze` | 计入总数 |
| `diff` | 一起对比 |
| `pull` | **跳过**（plugin 有独立的 `/plugin update`） |
| `copy` / `sync` / `sync-all` | **跳过**（避免污染目标） |
| `remove` | **拒绝**（应通过 `/plugin uninstall`） |
| `install` | 只装到 `skills/`，绝不装到 `plugins/` |

目录发现与命名空间封装在 adapter 内；命令层只根据 `internalOrigin` 执行统一的 plugin 只读策略。

## Cursor adapter

Cursor 原生支持 Agent Skills，adapter 不再把 Rules 当作 Skills：

- global：`~/.cursor/skills/`、`~/.agents/skills/`
- project：`.cursor/skills/`、`.agents/skills/`
- 读取时递归发现包含 `SKILL.md` 的目录，允许分类子目录
- 写入时统一落到 `.cursor/skills/<name>/`

Cursor 还兼容读取 Claude/Codex 目录，但 governance 不把兼容目录重复计入 Cursor，避免同一物理文件在矩阵中出现两次。

## "当前工具"的检测顺序

当命令未指定 `--tool` 时：

1. 环境变量 `SKILLS_GOVERNANCE_TOOL=<name>` 若设置 → 用之
2. 若 `cwd` 下能找到某工具的 project 目录（如 `.claude/`）→ 选之
3. 若多个候选 → 报错要求显式 `--tool`
4. 无 project 候选但只有一个已安装工具 → 选之
5. 无 project 候选且检测到多个已安装工具 → 报错，要求 `--tool`；`sync-all` 可用 `SKILLS_GOVERNANCE_TOOL` 指定来源
6. 都没匹配 → 报错，列出已注册的 adapter 供选
