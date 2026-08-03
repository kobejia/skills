# 02 · 候选方案与取舍

> **v3 说明**：本轮 scope 收敛为两维、plugin 作 origin 标签、新增 shadowing
> 与 `promote` 命令，**不改变方案选择结论**。混合方案（C）依旧是推荐。
> 若干次要点在文末补充。

新版需求（跨工具、跨平台、update 概念）大幅提高了逻辑复杂度。
三个方案的相对权重也变了。

## 方案 A · 纯 Skill（Markdown + Shell）

`SKILL.md` + `scripts/*.sh`，靠会话内 Claude 调用 shell 完成扫描/diff/渲染。

**跨工具视角下的劣势被放大**：
- 各工具的路径发现需要写多套 shell 判断（Windows/macOS/Linux × N 个工具）
- 各工具 skill 格式解析（YAML frontmatter / `.mdc` / 纯 markdown）用 shell 写会痛苦
- HTML 渲染的字符串拼接不适合 shell

**结论**：单工具下勉强能干，跨工具下**明显不合适**。

## 方案 B · 独立 CLI

Node 或 Python 单个可执行文件，全部逻辑集中。

**跨工具视角下的优势明显**：
- 每个工具写一个 `ToolAdapter` 类，代码内聚
- 跨平台路径处理靠语言标准库（`path.resolve` / `os.homedir()` / XDG）
- 结构化数据、HTML 模板都好写

**劣势**：
- 用不上 LLM 的语义能力（除非再回调 API）
- 需要额外运行时（但 Node 18+ 通常已装 → 大多数用户零成本）

## 方案 C · 混合（Skill 外壳 + CLI 内核）· ⭐ 推荐

- **CLI** 负责确定性工作：路径发现、扫描、解析、diff、写文件、渲染 HTML
- **Skill** 负责对话式使用与语义环节：跨工具"等价 skill"聚类、描述质量评审、跨格式翻译建议

Skill 层通过 `bin/skgov ... --json` 与 CLI 交互，把 LLM 的判断结果合并写回 JSON 后再渲染。
CLI 单跑时（CI / cron）语义部分留白，不影响主功能。

## 决策矩阵（v3 沿用 v2）

| 维度                    | A: 纯 Skill | B: 独立 CLI | C: 混合 |
|-------------------------|:----------:|:-----------:|:------:|
| **跨工具适配**（新）    | 🔴 差       | 🟢 好        | 🟢 好   |
| **跨平台**（新）        | 🔴 差       | 🟢 好        | 🟢 好   |
| 首次实现成本            | 🟢 低       | 🟡 中        | 🟠 中高 |
| CI / 脚本化             | 🔴 差       | 🟢 好        | 🟢 好   |
| 语义能力                | 🟢 强       | 🔴 弱        | 🟢 强   |
| 用户可读可改            | 🟢 强       | 🟡 中        | 🟢 强   |
| 维护面（长期）          | 🟡 中       | 🟢 小        | 🟡 中   |

跨工具/跨平台这两项从 v1 的次要维度升为决胜维度，方案 A 出局。

## 推荐：方案 C，但**演进式**

改进后的分阶段路线（详见 [06-roadmap.md](06-roadmap.md)）：

1. **v0.1** —— 先把 `bin/skgov` 骨架起来，只做 **`list`**（跨工具、树状），
   验证路径发现能跑通。**跳过纯 Skill 阶段**（v1 里作为 MVP 的 shell 版被废弃）。
2. **v0.2** —— 加 `analyze` + HTML 报表 + `diff`（跨工具）
3. **v0.3** —— 加 `sync` + `update`，写操作全部默认 dry-run
4. **v0.4** —— Skill 外壳接入，把 LLM 语义环节接进来
5. **v1.0** —— 支持工具扩展到 4-5 个

**为什么跳过纯 Skill MVP**：跨工具场景下 shell 版几乎写不动，硬做等于返工。
直接从 CLI 起步，Skill 层放到 v0.4。

## 语言选择：Node vs Python

推荐 **Node 18+**：
- 与 Claude Code / Cursor 生态一致（都是 electron / node 系）
- 单文件分发好（`npx skgov` / `curl | sh` 装 shim）
- 无依赖也能干：`node:fs / node:path / node:os / node:crypto` 够用
- YAML 解析用 60 行手写子集或引入 `yaml`（唯一依赖）

若团队更熟 Python 也可以，但推荐 Node。

## 关键抽象

方案 C 立即引出一个必须先设计好的东西：**`ToolAdapter`**。
所有跨工具能力都靠它。见 [03-tool-registry.md](03-tool-registry.md)。

## v3 补充

- **Shadowing 检测**（同名时高优先级屏蔽低优先级）落在 CLI 层（确定性逻辑）
- **语义差异比例**评估：v0.2-0.4 用 body diff 百分比（CLI），v0.5 起加 LLM 校准（Skill 层）
- **`promote`** 与 `sync` 一样归 CLI 内核：属于确定性文件操作
- 语言仍推荐 **Node**，但因 Claude Code plugin 检测逻辑较复杂，若团队更熟 Python 可换（`pathlib` + `pyyaml`）

## v3 补充

- **Shadowing 检测**（同名时高优先级屏蔽低优先级）落在 CLI 层（确定性逻辑）
- **语义差异比例**评估：v0.2-0.4 用 body diff 百分比（CLI），v0.5 起加 LLM 校准（Skill 层）
- **`promote`** 与 `sync` 一样归 CLI 内核：属于确定性文件操作
- 语言仍推荐 **Node**，但因 Claude Code plugin 检测逻辑较复杂，若团队更熟 Python 可换（`pathlib` + `pyyaml`）
