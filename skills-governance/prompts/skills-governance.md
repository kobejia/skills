# 专门治理 skills 的 skill【Skills Governance】

> 本文件保留最初的探索性需求与待确认假设。已验证的当前行为以 `SKILL.md` 和 `docs/` 为准；其中 Cursor 路径、Claude plugin registry、快照与冲突策略已在实现阶段校正。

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

| flag | 对应概念 | 取值 | 语义 |
|------|---------|------|------|
| `--tool <name>` | **tool** | claude-code / cursor / … | 操作哪个 AI 工具（默认：当前工具） |
| `--scope <s>` | **scope** | global / project | 只看/只改哪个作用域（不指定 = 两层都看/改） |
| `--skills <list>` | 过滤器 | s1,s2,… | 只作用于指定 skill 名（默认：全部） |
| `--target <name>` | 关系型 | 目标工具名 | `diff` / `sync` 的另一端 |
| `--to <path>` | `copy` 专用 | 目标项目路径 | `copy` 目标项目根目录 |
| `--from <src>` | `install` / `copy` 专用 | 路径 / URL | `install`：跳过搜索直接从来源装；`copy`：源项目路径（默认 cwd） |
| `-g` | `install` / `remove` 专用 | flag | 作用于 **global**（默认作用于 project） |
| `-a` | `install` / `remove` 专用 | flag | 同时作用于 **global + project** |
| `--dry-run` / `-n` | 通用 | flag | 只显示会改什么，不真的动 |
| `-o <path>` | 通用 | 文件路径 | `analyze` 报表输出路径 |

> **`install` / `remove` 的作用域约定**：不同于其他命令（不指定 `--scope` 时作用于 global + project 两层），这两个是**写操作**、必须落到具体位置，所以默认**当前项目**；加 `-g` 落到 global；加 `-a` 两处都装/卸。

### 命令表

| 命令 | 作用 | 支持的 flag |
|------|------|------------|
| `analyze` | **全景分析**：所有 tool × scope 的矩阵视图，输出 HTML | `-o` |
| `list` | **当前工具清单**：树状层次展示 global / project 两层 | `--tool` `--scope` |
| `diff` | **两两对比**：谁多、谁少、同名是否漂移 | `--target` `--scope` `--skills` |
| `install` | **装 skill**：在 GitHub topic `claude-skill` 搜索指定 skill；找到装到当前工具，找不到**报错** | `--skills` `-g` `-a` `--from <path\|url>` `--dry-run` |
| `remove` | **卸 skill**：从当前工具移除指定 skill（写操作前自动快照） | `--skills` `-g` `-a` `--dry-run` |
| `pull` | **拉上游**：把已装的 skill 更新到上游最新版 | `--tool` `--scope` `--skills` `--dry-run` |
| `copy` | **同工具跨项目复制**：把 A 项目 skills 复制到 B 项目（同一 AI 工具内） | `--tool` `--to` `--from` `--skills` `--dry-run` |
| `sync` | **横向同步**：把当前工具的 skills 推到指定 `--target` 工具 | `--target` `--scope` `--skills` `--dry-run` |
| `sync-all` | **一键拉齐**：把当前工具的所有 skills 广播到所有其他 AI 工具（无参数、无过滤） | — |

命令语义边界（避免重叠）：

| 命令 | 变更 | 来源 |
|------|------|------|
| `install` | 新增 | 上游（GitHub topic / `--from` 显式） |
| `remove` | 删除 | — |
| `pull` | 更新已有 | 上游（沿装机元数据） |
| `copy` | 新增 / 更新 | **另一个本地项目**（同工具） |
| `sync` / `sync-all` | 新增 / 更新 | **另一个本地工具**（跨工具） |

`sync` 和 `sync-all` 拆开：
- `sync` 必须带 `--target`，做**点对点**同步，语义单一
- `sync-all` **零参数**，一把梭全部对齐；要精细控制就用 `sync`

### 示例

```bash
# 当前工具的 project 层 skills
skills-governance list --scope project

# 装一个 skill 到当前项目
skills-governance install --skills code-review

# 装到 global
skills-governance install -g --skills code-review

# 从本地路径装，跳过搜索
skills-governance install --skills my-skill --from ./my-skill/

# 卸载：默认从当前项目
skills-governance remove --skills old-skill

# 卸载：两处都卸
skills-governance remove -a --skills old-skill

# 把当前项目的所有 skills 复制到另一个项目（同一 AI 工具）
skills-governance copy --to /path/to/other-project

# 明确指定源项目
skills-governance copy --from ~/repos/team-a --to ~/repos/team-b --skills code-review

# 把 cursor 的 global s1,s2 同步到 claude-code
skills-governance sync --tool cursor --target claude-code --scope global --skills s1,s2

# 一键：广播到所有其他 AI 工具
skills-governance sync-all

# 更新当前工具 project 层的所有 skill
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

## `install` 搜索来源

两种路径：

- **`--from <path|url>` 显式来源**：跳过搜索，直接从指定的本地路径或 Git URL 装
- **默认搜索**：在 GitHub topic `claude-skill` 下搜精确匹配 skill name 的仓库；命中即装，未命中报错

`install` 完成后，会在 skill 目录内写一份 `.skills-governance.json` 记录来源（platform + source_ref + commit），供 `pull` 沿此回上游拉最新版。

## 跨工具、跨平台

- **目标**：Windows / macOS / Linux 全支持
- **难点**：如何**准确**拿到主流 AI 工具的 global/project skills 目录

调研清单：

| 工具 | global skills 目录 | project skills 目录 | 备注 |
|------|-------------------|--------------------|------|
| Claude Code | `~/.claude/skills/` + `~/.claude/plugins/**/skills/` | `.claude/skills/` + `.claude/plugins/**/skills/` | adapter 内部合并两个物理目录 |
| Cursor | `~/.cursor/rules/`（rules ≈ skills？） | `.cursor/rules/` | ？ |
| GitHub Copilot | ？ | ？ | ？ |
| Windsurf | ？ | ？ | ？ |
| Cline | ？ | ？ | ？ |

每个工具由一个 **ToolAdapter** 抽象（定位目录 + 读写 skill + 静默处理该工具的目录布局差异）。

## 关键工程约束

- **幂等**：任何命令重复执行结果一致；`sync` / `copy` 已同步的 skill 应无操作
- **dry-run**：`install` / `remove` / `pull` / `copy` / `sync` 一律支持 `-n` / `--dry-run`
- **自动快照**：所有写操作前，把即将改动的文件打包到 `~/.skills-governance/snapshots/<ts>/`
- **冲突策略**：`sync` / `copy` 遇到目标端已有同名不同内容时，默认**跳过 + 报告**，`--overwrite` 才覆盖
- **日志**：所有操作追加到 `~/.skills-governance/log.jsonl`，方便审计

## HTML 报表

`analyze` 输出的模板要好看、可读、可分享，关键 section：

- **Matrix**：工具 × scope 的 skill 数量矩阵
- **Shadowed**：所有被屏蔽的同名 skill
- **Drift**：同名跨工具/跨 scope 内容不一致的
- **Orphans**：可能废弃的 skill

## 开放问题（等确认）

1. **`pull` 的来源策略**：沿装机时记的 source_ref 精确回拉（准，需元数据）vs 再走一遍 install 搜索找最新（简单）→ 倾向前者
2. **P0 支持哪些工具**：建议先只支持 Claude Code，其他工具的 adapter 逐步补
3. **`update` 改名为 `pull`** 是否确认？
4. **同名 skill 的身份判定**：只看 name 还是 name+content hash？影响 diff / drift 检测
5. **`install -a` 的原子性**：global + project 两处一起装，一处失败要不要回滚另一处？
6. **`copy` 只覆盖 project 作用域**：是否需要支持跨项目复制 global？（当前设计：不需要 —— global 是用户级共享，跨项目 copy global 无意义）
