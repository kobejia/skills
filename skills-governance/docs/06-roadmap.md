# 06 · 路线图与开放问题

## 分阶段落地

### Phase 0 · 骨架（完成）

- CLI 框架（子命令解析、通用 flag）
- 日志 / 快照基础设施

### Phase 1 · Claude Code + 只读命令（完成）

- Claude Code adapter：standalone + installed plugin registry/cache + manifest 自定义路径
- `list` / `analyze` / `diff`
- HTML 报表

**里程碑**：能在只装了 Claude Code 的机器上，看全 skill 家底、跨 scope 对比。

### Phase 2 · 写命令 `install` / `remove`（完成）

- GitHub topic `claude-skill` 搜索
- `--from` 显式来源（本地路径 / Git URL）
- `install` 装机元数据
- `remove` + 自动快照
- `--dry-run` 全覆盖

**里程碑**：能装、能卸，有预览、可审计。

### Phase 3 · 同步命令 `pull` / `copy` / `sync` / `sync-all`（完成）

- `pull`（沿装机元数据回上游）
- `copy`（同工具跨项目）
- `sync` / `sync-all`（跨工具）+ skip / overwrite / interactive / newest 冲突策略
- shadowing / drift / orphan 探测入报表

### Phase 4 · 其他工具 adapter（部分完成）

- Cursor Agent Skills adapter（`.cursor/skills/` + `.agents/skills/`）已完成
- GitHub Copilot / Windsurf / Cline adapter 陆续补
- 每加一个工具，`sync-all` 自动多一个目标

## 已决策边界与后续问题

1. **`pull` 的来源策略**：
   - 方案 A：沿装机时记的 `source_ref` 精确回拉（更准，需维护元数据）
   - 方案 B：再走一遍搜索找最新版（更简单，可能装了别的版本）
   → 已采用 **方案 A**；无元数据的手工/plugin skill 警告并跳过。

2. **当前支持工具集**：Claude Code + Cursor 已完成；Copilot / Windsurf / Cline 等排后续 adapter。

3. **命名统一**：已统一为 `pull`。

4. **同名 skill 的身份判定**：
   - 只看 name → 简单，但 drift 检测粗糙
   - name + content hash → 精确
   → 已采用 **name + content hash**。

5. **`install -a` 的原子性**：采用逐 scope 幂等执行；已存在同内容 no-op，不同内容报错。跨 scope 不做分布式回滚。

6. **`sync-all` 的目标集合**：已确定只对 `detect() = installed` 的工具广播。

7. **`copy` 是否覆盖 global 作用域**：已确定只操作 project；global 跨工具复用 `sync`。

8. **GitHub topic tag 约定**：搜 `claude-skill` / `claude-code-skill` / `ai-skill`？需要选一个作为社区约定。
   → 目前用 `claude-skill`
