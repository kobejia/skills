# 04 · Tool Adapter 机制

每个支持的 AI 工具由一个 **ToolAdapter** 抽象：定位目录、读写 skills、静默处理该工具的内部布局差异。核心逻辑（命令层）**只跟 ToolAdapter 接口打交道**，加新工具就写一个 adapter，不改核心。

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

`Skill` 只包含用户可感知的字段（name / description / content / installed_at 等），不含工具内部布局细节（如 Claude Code 的 `skills/` vs `plugins/` 区分）。

## 目录调研

按优先级排：

| 工具 | global 目录 | project 目录 | 备注 |
|------|-------------|--------------|------|
| Claude Code | `~/.claude/skills/` + `~/.claude/plugins/**/skills/` | `.claude/skills/` + `.claude/plugins/**/skills/` | adapter 内部合并两层 |
| Cursor | `~/.cursor/rules/`（rules ≈ skills？） | `.cursor/rules/` | 语义等价性待验证 |
| GitHub Copilot | ？ | ？ | 待调研 |
| Windsurf | ？ | ？ | 待调研 |
| Cline | ？ | ？ | 待调研 |

**平台差异**：
- macOS / Linux：`~` = `$HOME`
- Windows：`~` = `%USERPROFILE%`，路径分隔符 `\`

配置文件里可覆盖 adapter 默认目录（例如自定义安装位置）：

```toml
[tools.claude-code]
global_dir = "/custom/path/skills"
project_dir = ".claude/skills"
```

## Claude Code adapter：`skills/` 与 `plugins/` 的静默合并

Claude Code 的 skill 分布在两个物理目录：

- `skills/`：user 手写
- `plugins/<name>/skills/`：plugin 带的（含 `plugin.json` manifest）

adapter 对外呈现的 `listSkills('global')` 会**合并**两个目录，用户看到的是统一的 skill 列表；内部保留一个 `internalOrigin` 字段用于差异化处理：

| 场景 | plugin 来源的 skill 处理 |
|------|--------------------------|
| `list` | 一起列出，不区分 |
| `analyze` | 计入总数 |
| `diff` | 一起对比 |
| `pull` | **跳过**（plugin 有独立的 `/plugin update`） |
| `sync` / `sync-all` | **跳过**（避免污染目标工具） |
| `remove` | **拒绝**（应通过 `/plugin uninstall`） |
| `install` | 只装到 `skills/`，绝不装到 `plugins/` |

这些差异都封装在 adapter 内部，命令层不感知。

## 添加新工具 adapter 的步骤

1. 在 `adapters/` 下新建 `<tool>.ts`
2. 实现 `ToolAdapter` 接口（含 `detect()`、路径解析、skill IO）
3. 在 `adapters/index.ts` 注册
4. 补一个 `detect()` 单测（正确识别工具是否安装）
5. 更新 [目录调研表](#目录调研)

## "当前工具"的检测顺序

当命令未指定 `--tool` 时，选"当前工具"的策略：

1. 环境变量 `SKILLS_GOVERNANCE_TOOL=<name>` 若设置 → 用之
2. 若 `cwd` 下能找到某工具的 project 目录（如 `.claude/`）→ 选之
3. 若多个候选 → 报错要求显式 `--tool`
4. 都没匹配 → 报错，列出已注册的 adapter 供选
