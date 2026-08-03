# 专门治理 skills 的 skill【Skills Governance】

## 背景

AI 编程工具越来越多（Claude Code / Cursor / Copilot / Windsurf / Cline …），每个工具又有 global + project 两个作用域，还有些工具（比如 Claude Code）支持 plugin 带 skill。结果就是：

- 这个工具装了、那个又没装
- 这份 skill 是全局的、那份是项目的
- 同一个 skill 在两个工具里各有一份，早就漂移了
- 想清理 / 想同步 / 想审计，无从下手

一句话：**skills 满天飞，没人管**。这个 skill 就是来管的。

## 核心概念（先约定，再谈命令）

一个 skill 的身份由两个正交属性决定：

| 属性 | 取值 | 含义 |
|------|------|------|
| **tool** | claude-code / cursor / copilot / … | 属于哪个 AI 工具 |
| **scope** | global / project | 装在用户级还是仓库级 |

同一个 name 的 skill 可能在**多个 (tool, scope) 坐标**下同时存在 —— 这就是「乱」的根源，也是所有命令要处理的对象。

还有一个衍生概念：**shadowing** —— 同名 skill 在 project 和 global 都存在时，project 会屏蔽 global。治理时要显式暴露这种隐性冲突。

> **注**：Claude Code 的 skill 实际会分布在 `skills/` 和 `plugins/` 两个物理目录，是工具内部实现差异。由 Claude Code adapter 静默统一成 global/project 两层视图，用户不用感知这个细节，CLI 也不暴露相关参数。

## 命令期望

> 约定：所有命令默认作用于「当前 AI 工具 + 当前目录」。用 flag 显式扩大范围。

### 统一 flag 词汇（与核心概念对齐）

所有命令共用同一套 flag，含义严格对应核心概念，减少记忆成本：

| flag | 对应概念 | 取值 | 语义 |
|------|---------|------|------|
| `--tool <name>` | **tool** | claude-code / cursor / … | 操作哪个 AI 工具（默认：当前工具） |
| `--scope <s>` | **scope** | global / project / all | 只看/只改哪个作用域（默认：all） |
| `--skills <list>` | 过滤器 | s1,s2,… | 只作用于指定 skill 名（默认：全部） |
| `--target <name>` | 关系型 | 目标工具名 | `diff` / `sync` 的另一端 |
| `-g` | `install` / `remove` 专用 | flag | 作用于 **global**（默认作用于 project） |
| `-a` | `install` / `remove` 专用 | flag | 同时作用于 **global + project** |
| `--from <src>` | `install` 专用 | 路径 / URL / registry 别名 | 跳过平台搜索，直接从指定来源装 |
| `--platform <name>` | `install` 专用 | 平台名 | 只在指定平台搜索（消除多平台命中歧义） |
| `--dry-run` / `-n` | 通用 | flag | 只显示会改什么，不真的动 |
| `-o <path>` | 通用 | 文件路径 | `analyze` 报表输出路径 |

> **`install` / `remove` 的作用域约定**：不同于其他命令（默认 `--scope all`），这两个是**写操作**、必须落到具体位置，所以默认**当前项目**；加 `-g` 落到 global；加 `-a` 两处都装/卸。

### 命令表

| 命令 | 作用 | 支持的 flag |
|------|------|------------|
| `analyze` | **全景分析**：所有 tool × scope 的矩阵视图，输出 HTML | `-o` |
| `list` | **当前工具清单**：树状层次展示 global / project 两层 | `--tool` `--scope` |
| `diff` | **两两对比**：谁多、谁少、同名是否漂移 | `--target` `--scope` `--skills` |
| `install` | **装 skill**：在配置的 skills 平台（本地/Git URL/内部 registry/GitHub topic 等）**搜索**指定 skill，找到则装到当前工具；找不到**报错** | `--tool` `--skills` `-g` `-a` `--from <path\|url>` `--platform <name>` `--dry-run` |
| `remove` | **卸 skill**：从当前工具移除指定 skill（写操作前自动快照） | `--tool` `--skills` `-g` `-a` `--dry-run` |
| `pull` | **拉上游**：把已装的 skill 更新到上游最新版（原 `update`） | `--tool` `--scope` `--skills` `--dry-run` |
| `sync` | **横向同步**：把当前工具的 skills 推到指定 `--target` 工具 | `--target` `--scope` `--skills` `--dry-run` |
| `sync-all` | **一键拉齐**：把当前工具的所有 skills 广播到所有其他 AI 工具（无参数、无过滤） | — |

命令语义边界（避免重叠）：
- `install`：在**各大 skills 平台搜索**指定名字并装到本地；搜不到就报错
- `remove`：从本地**删除**已有 skill
- `pull`：**更新**已有 skill（不新增、不删除）
- `sync` / `sync-all`：**工具之间**互相拉齐（来源是**另一个本地工具**，不是平台）

`sync` 和 `sync-all` 拆开：
- `sync` 必须带 `--target`，做**点对点**同步，语义单一
- `sync-all` **零参数**，一把梭全部对齐；要精细控制就用 `sync`

### 示例

```bash
# 当前工具的 project 层 skills
skills-governance list --scope project

# 看指定工具的清单
skills-governance list --tool cursor

# 装一个 skill 到当前项目（默认作用域，从各大 skills 平台搜索）
skills-governance install --skills code-review

# 装到 global
skills-governance install -g --skills code-review

# global + 当前项目 都装
skills-governance install -a --skills code-review

# 从本地路径装，跳过平台搜索
skills-governance install --skills my-skill --from ./my-skill/

# 卸载：默认从当前项目卸
skills-governance remove --skills old-skill

# 卸载：global 和当前项目都卸
skills-governance remove -a --skills old-skill

# 把 cursor 的 global 层 skill s1,s2 同步到 claude-code
skills-governance sync --tool cursor --target claude-code --scope global --skills s1,s2

# 一键：把当前工具的所有 skills 广播到所有其他 AI 工具
skills-governance sync-all

# 更新当前工具 project 层的所有 skill 到上游最新版
skills-governance pull --scope project
```

### list 输出格式

```
claude-code
  global
    ├── aaa
    └── bbb
  project
    ├── aaa            ← shadows global/aaa
    └── ccc
```

- 树状展示 global / project 两层
- 同名 shadowing 用箭头显式标出

## `install` 的平台注册表（初版）

`install` 按优先级从高到低搜索以下平台，命中即装。用户可通过 `~/.skills-governance/config.toml` 增删平台、调整优先级、加私有 registry。

| 优先级 | 平台 | 类型 | 说明 |
|--------|------|------|------|
| 1 | 本地路径 | `--from ./path/` | 显式指定，跳过搜索。开发调试用 |
| 2 | Git URL | `--from https://github.com/foo/bar` | 显式指定，跳过搜索。装任意仓库 |
| 3 | 企业内部 registry | HTTP API | 从配置读 endpoint（如 `codebuddy.woa.com/skills`），私有优先 |
| 4 | Anthropic 官方 skills 索引 | HTTP / Git | 官方聚合（待官方发布正式索引后启用） |
| 5 | GitHub topic 搜索 | GitHub Search API | 兜底：搜 topic `claude-skill` 精确匹配 name |

**搜索策略**
- 有 `--from` → 直接使用来源，不走搜索
- 无 `--from` → 从优先级 3 起逐层搜，**首个精确匹配 skill name** 的即返回
- 全部未命中 → 报错，输出已搜索平台清单
- `install --dry-run` 会列出所有平台的候选，标出会被选中的那个

**歧义处理**
- 多平台同时精确命中 → 高优先级胜出（静默）
- 需要指定平台时用 `--platform <name>`（如 `--platform github-topic`）

**P0 落地**：先只支持优先级 1、2、5（本地 / Git URL / GitHub topic），足够验证闭环。
**P1 补充**：企业内部 registry、官方索引（等接口就位）。

## 跨工具、跨平台

- **目标**：Windows / macOS / Linux 全支持
- **难点**：如何**准确**拿到主流 AI 工具的 global/project skills 目录？这是决定这个 skill 能不能落地的核心问题。

调研清单（按优先级）：

| 工具 | global skills 目录（待验证） | project skills 目录（待验证） | 备注 |
|------|-----------------------------|-----------------------------|------|
| Claude Code | `~/.claude/skills/` + `~/.claude/plugins/**/skills/` | `.claude/skills/` + `.claude/plugins/**/skills/` | adapter 内部合并两个物理目录 |
| Cursor | `~/.cursor/rules/`（rules ≈ skills？） | `.cursor/rules/` | ？ |
| GitHub Copilot | ？ | ？ | ？ |
| Windsurf | ？ | ？ | ？ |
| Cline | ？ | ？ | ？ |

→ 需要为每个工具写一个 **ToolAdapter**（发现路径 + 读写 skill + 静默处理该工具的目录布局差异）。加新工具就加一个 adapter，不改核心逻辑。

## 结合痛点的能力扩展方向

围绕"满天飞"的痛，除了上面 5 个基础命令，可以未来补：

| 能力 | 场景 |
|------|------|
| `doctor` | 环境体检：哪些工具装了、目录能不能访问、有没有权限问题 |
| `check` | 检测漂移：同名 skill 在多个坐标下内容不一致，列出来 |
| `clean` | 清理孤儿：找出从没被引用 / 明显废弃的 skill |
| `snapshot` / `restore` | 快照 & 回滚：`sync` 前自动打包，出错能撤回 |
| `search` | 按关键词 / 用途搜 skill（跨工具） |
| `verify` | 安全校验：skill 内容 hash / 签名，防止被悄悄改动 |

先落 8 个基础命令（`analyze` / `list` / `diff` / `install` / `remove` / `pull` / `sync` / `sync-all`），其他按痛点优先级排 roadmap。

## 关键工程约束

- **幂等**：任何命令重复执行结果一致；`sync` 已同步的 skill 应无操作。
- **dry-run**：`install` / `remove` / `pull` / `sync` / `clean` 一律支持 `-n` / `--dry-run`，先看会改什么再动手。
- **自动快照**：所有写操作前，把即将改动的文件打包到 `~/.skills-governance/snapshots/<ts>/`，可 `restore`。
- **冲突策略**：`sync` 遇到目标端已有同名不同内容时，默认**跳过 + 报告**，用 `--overwrite` 才覆盖。
- **配置文件**：`~/.skills-governance/config.toml` 记录已知工具、自定义目录、忽略列表、别名。
- **日志**：所有操作追加到 `~/.skills-governance/log.jsonl`，方便审计。

## HTML 报表

- `analyze` 输出的模板要好看、可读、可分享
- 关键 section：
  - **Matrix**：工具 × scope 的 skill 数量矩阵
  - **Shadowed**：所有被屏蔽的同名 skill
  - **Drift**：同名跨工具/跨 scope 内容不一致的
  - **Orphans**：可能废弃的 skill
- 模板可覆盖（放在 `~/.skills-governance/templates/` 里）

## 开放问题（等确认）

1. **`install` 平台注册表已定初版**（见上文），待确认的：
   - 企业内部 registry 的实际 endpoint（如 `codebuddy.woa.com/skills` 是否可用）
   - GitHub topic 用哪个 tag 作为社区约定（`claude-skill`？`claude-code-skill`？）
   - Anthropic 官方索引是否已有可用接口
2. **`pull` 的"上游"是什么？** 是复用 `install` 的平台列表（更新到平台上最新版），还是记录每个 skill 装机时的 upstream 元数据、跟着自己的上游走？后者更精确但要维护元数据。
3. **P0 支持哪些工具？** 建议先只支持 Claude Code，其他工具的 adapter 作为 P1 逐步补。
4. **`update` 改名为 `pull`** 是否确认？`docs/` 里现在还是 `update`，需要统一。
5. **`sync` / `sync-all` 拆分**：`sync` 强制带 `--target` 做点对点；`sync-all` 做广播。两条命令语义各自单一，不用 flag 切换模式。是否 OK？
6. **同名 skill 的身份判定**：只看 name 还是要看 name+hash？影响 diff / drift 检测。
7. **`install -a` 的原子性**：global + project 两处一起装，一处失败要不要回滚另一处？
