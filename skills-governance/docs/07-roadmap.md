# 07 · 路线图与开放问题

## 分阶段落地

### Phase 0 · 骨架

- CLI 框架（子命令解析、通用 flag）
- 配置文件加载（`~/.skills-governance/config.toml`）
- 日志 / 快照基础设施

### Phase 1 · Claude Code + 只读命令

- Claude Code adapter：定位 `skills/` + `plugins/` 两个目录、内部合并
- `list` / `analyze` / `diff`
- HTML 报表模板

**里程碑**：能在只装了 Claude Code 的机器上，看全 skill 家底、跨 scope 对比。

### Phase 2 · 写命令 `install` / `remove`

- P0 平台链：本地路径 / Git URL / GitHub topic
- `install` 装机元数据
- `remove` + 自动快照
- `--dry-run` 全覆盖

**里程碑**：能装、能卸，有预览、可审计。

### Phase 3 · 跨工具同步

- `pull`（沿装机元数据回上游）
- `sync` / `sync-all` + 冲突策略
- shadowing / drift / orphan 探测入报表

### Phase 4 · 其他工具 adapter

- Cursor adapter（`.cursor/rules/` 是否是等价物待验证）
- GitHub Copilot / Windsurf / Cline adapter 陆续补
- 每加一个工具，`sync-all` 自动多一个目标

### Phase 5 · 扩展命令（按痛点优先级）

| 命令 | 场景 |
|------|------|
| `doctor` | 环境体检：哪些工具装了、目录能不能访问、权限 |
| `check` | 主动漂移检测 |
| `clean` | 清理孤儿 |
| `snapshot` / `restore` | 显式快照 & 回滚 |
| `search` | 按关键词跨工具搜 skill |
| `verify` | skill 内容 hash / 签名安全校验 |

### Phase 6 · P1 平台

- 企业内部 registry（`codebuddy.woa.com/skills` 或类似）
- Anthropic 官方索引（若发布）

## 开放问题（等确认）

1. **`install` 平台注册表 P1 项**：
   - 企业内部 registry 的实际 endpoint（如 `codebuddy.woa.com/skills` 是否可用）
   - GitHub topic 用哪个 tag（`claude-skill` / `claude-code-skill` / `ai-skill`）
   - Anthropic 官方索引是否已有可用接口

2. **`pull` 的来源策略**：
   - 方案 A：沿装机时记的 `origin_platform` + `source_ref` 精确回拉（更准，需维护元数据）
   - 方案 B：再走一遍 install 平台链找最新版（更简单，可能装了别的版本）
   → 目前倾向 **方案 A**

3. **P0 支持的工具集**：先只 Claude Code；Cursor / Copilot 等排 Phase 4。是否需要把 Cursor 提前到 Phase 2？

4. **命名统一**：v3 老文档里叫 `update`，新命令表叫 `pull`。已在此设计中统一为 `pull`，若需回滚请提。

5. **同名 skill 的身份判定**：
   - 只看 name → 简单，但 drift 检测粗糙
   - name + content hash → 精确
   - name + description hash → 折中
   → 建议 **name + content hash**

6. **`install -a` 的原子性**：global + project 两处一起装，一处失败要不要回滚另一处？
   → 建议：**失败位置报错，成功位置保留 + 日志记录部分成功状态**

7. **`sync-all` 的目标集合**：只对"已检测到安装"的工具广播，还是对所有 adapter 已知的工具广播（未安装会失败）？
   → 建议：**只对 `detect() = installed` 的工具广播**
