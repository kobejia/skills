# 03 · Tool Registry：工具适配层设计（v3）

跨工具能力的核心抽象层。**本轮重点重写了 Claude Code adapter**。

## 1. `ToolAdapter` 接口

```ts
interface ToolAdapter {
  id: string;                    // "claude-code" | "cursor" | "copilot" | ...
  name: string;
  scopes: Scope[];               // 目前统一为 ["global","project"]
  supportsPluginOrigin: boolean; // 仅 claude-code = true

  // ── 路径发现 ────────────────────────────────
  discoverGlobal(env: Env): Promise<DiscoveredPath[]>;
  discoverProject(root: string): Promise<DiscoveredPath[]>;

  // ── 扫描与解析 ─────────────────────────────
  listSkills(path: DiscoveredPath): Promise<RawSkill[]>;
  parse(raw: RawSkill): SkillRecord;

  // ── 写入与更新 ─────────────────────────────
  writeSkill(record: SkillRecord, target: string, opts): Promise<void>;
  fetchUpstream?(record: SkillRecord): Promise<SkillRecord | null>;

  // ── Shadowing 计算 ─────────────────────────
  priorityOrder: string[];       // 从高到低，用于同名屏蔽判定

  // ── 跨工具翻译（可选） ──────────────────────
  translateFrom?(record: SkillRecord, from: ToolAdapter): SkillRecord;
}

interface DiscoveredPath {
  path: string;
  scope: "global" | "project";
  originType: "user" | "plugin";
  plugin?: string;               // origin=plugin 时的插件名
  sourceOfDiscovery: "override" | "env" | "tool-config" | "default";
}
```

## 2. `SkillRecord` —— 规范化数据模型（v3 修订）

```jsonc
{
  "id": "claude-code:global:review",       // <tool>:<scope>:<name>
  "tool": "claude-code",
  "scope": "global",                        // global | project
  "origin": {
    "type": "user" | "plugin",
    "plugin": "pr-toolkit" | null           // origin.type=plugin 时非空
  },
  "name": "review",
  "location": "/abs/path/to/SKILL.md",
  "container": "/abs/path/to/skill-dir",
  "project": "/repo/root" | null,

  "description": "…",
  "body": "…",
  "raw_frontmatter": { … },
  "allowed_tools": ["Read","Grep"] | null,
  "model": "opus" | null,

  "source_url": "https://…" | null,
  "installed_version": "…" | null,
  "upstream_version": "…" | null,

  "size_bytes": 4231,
  "mtime": "2026-05-14T09:12:00Z",
  "hash": "sha256:…",
  "body_hash": "sha256:…",

  "shadowed_by": "claude-code:global:review#user" | null,    // v3 新增
  "shadows":     ["claude-code:global:review#plugin:X"] | [], // 反向：我屏蔽了谁

  "issues": [ … ]
}
```

关键变化：
- `scope` **只两值**：`global | project`（不再有 `plugin`）
- `origin` **对象化**：`type` + 可选 `plugin` 名
- **shadowing 字段**：`shadowed_by` / `shadows`，由 detect 阶段填充

## 3. Claude Code adapter（v3 详规）⭐

### 3.1 要扫描的位置

```
global · user       ~/.claude/skills/<name>/SKILL.md
global · plugin     ~/.claude/plugins/<plugin>/skills/<name>/SKILL.md
                    ~/.claude/plugins/<plugin>/SKILL.md        (单 skill plugin)
project · user      <repo>/.claude/skills/<name>/SKILL.md
project · plugin    <repo>/.claude/plugins/<plugin>/skills/<name>/SKILL.md
```

### 3.2 Plugin 检测规则

**不能靠"路径里有 `plugins/`"来判断。** 正确规则：

> 一个目录被视作 plugin ⇔ 目录内存在 `.claude-plugin/plugin.json`

这带来两个后果：

**A. `plugins/` 目录下：** 每个子目录都要检查 manifest。存在则视为 plugin，其中的 `skills/` 或根 `SKILL.md` 归属该 plugin。

**B. `skills/` 目录下的 "skills-directory plugin"：** `~/.claude/skills/foo/` 或 `.claude/skills/foo/` 里若带 `.claude-plugin/plugin.json`，它**不是普通的 user skill**，而是一个"目录形 plugin"。这时：
- `scope` = global 或 project
- `origin.type` = plugin
- `origin.plugin` = manifest 里声明的 plugin name

扫描伪代码：

```ts
async listSkills(path: DiscoveredPath) {
  for (const dir of readdir(path.path)) {
    const manifest = tryReadManifest(dir);
    if (manifest) {
      // 目录形 plugin，或 plugins/ 下的 plugin
      const pluginName = manifest.name;
      for (const skill of collectPluginSkills(dir)) {
        yield { ...skill, origin: { type: "plugin", plugin: pluginName } };
      }
    } else {
      // 普通 user skill 目录
      const skill = tryReadSkill(dir);
      if (skill) yield { ...skill, origin: { type: "user" } };
    }
  }
}
```

### 3.3 优先级（用于 shadowing 计算）

Claude Code adapter 的 `priorityOrder`（高 → 低）：

```
1. enterprise-managed          (若存在)
2. global · user               ~/.claude/skills/
3. project · user              <repo>/.claude/skills/
4. global · plugin             ~/.claude/plugins/**/skills/
5. project · plugin            <repo>/.claude/plugins/**/skills/
```

**同名规则**：按 `name` 分组，最高优先级的胜出为 `active`，其余为 `shadowed_by` 指向 active 的 id。

## 4. 路径发现四级冗余（沿用 v2）

```
① 用户显式覆盖（--tool claude-code:~/custom-path）
② 环境变量（CLAUDE_HOME 等）
③ 工具自身配置文件（~/.claude/settings.json 里的字段）
④ 内置默认路径
```

上一级未命中时，落到下一级；`--debug-paths` 打印每条路径的发现来源。

## 5. 支持工具矩阵（v3 调整）

| 工具         | scope 支持    | plugin origin | 上游 update |
|--------------|---------------|:-------------:|-------------|
| claude-code  | global+project| ✅            | ✅ registry / marketplace 提示 |
| cursor       | global+project| ❌            | ⚠️ 手动 |
| cursor-legacy| project only  | ❌            | ❌ |
| copilot      | project only  | ❌            | ❌ |
| cline        | global only   | ❌            | ❌ |
| continue     | global+project| ❌            | ⚠️ 手动 |

**只有 Claude Code 的 `supportsPluginOrigin = true`。** 其它 adapter 一律 `origin.type = "user"`。

## 6. Registry 目录布局

```
src/tools/
├── index.ts
├── base.ts
├── claude-code.ts          # 最复杂，实现 plugin 检测 + shadowing
├── cursor.ts
├── cursor-legacy.ts
├── copilot.ts
├── cline.ts
└── continue.ts
```

添加一个工具的成本 = 一个 200-400 行 TS 文件 + fixture 目录 + 一段文档。
Claude Code adapter 因 plugin 检测和 shadowing 逻辑会稍复杂（600-800 行）。

## 7. Project 根发现（同 v2）

- 默认扫 CWD（若在 git repo 内则用 repo 根）
- `--project <path>` 可多次
- 配置文件登记
- `--scan-parent` 逐级向上找 `.claude/.cursor/.github` 停下

不做全盘 `find /`。
