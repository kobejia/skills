# 06 · `analyze` HTML 报表

`analyze` 命令输出的 HTML 报表，用于**一眼看全部 AI 工具的 skills 家底**。

## 数据来源

对每个已识别的 AI 工具，通过 adapter 拿到：

- global / project 两层的完整 skill 列表
- 每个 skill 的：name、description、大小、mtime、可选的装机元数据（`origin_platform` + `source_ref`）

内部会算出：

- **shadowing 集合**：project 中与 global 同名的 skill
- **drift 集合**：跨工具 / 跨 scope 同名但内容不一致的 skill
- **orphan 集合**：可疑废弃候选（长时间未修改、description 空、无引用等）

## 报表 section

### 1. Matrix（矩阵总览）

工具 × scope 的 skill 计数矩阵，一眼看规模：

```
              global    project    total
claude-code   14        3          17
cursor        7         2          9
copilot       —         —          —
```

单元格可点击下钻到对应 scope 的 skill 列表。

### 2. Shadowed

所有被 project 屏蔽的 global skill：

```
[claude-code]  aaa           project 版本屏蔽 global 版本
                             ─ 检查内容差异（点开 diff）
```

### 3. Drift

跨工具或跨 scope 同名但内容不一致的 skill：

```
skill: code-review
├── claude-code · global    (hash: a1b2c3d)
├── claude-code · project   (hash: a1b2c3d)
└── cursor · global         (hash: f9e8d7c)  ← 漂移
```

### 4. Orphans

可疑废弃候选（**不是删除建议**，只是候选清单）：

- 超过 N 天未修改（默认 180 天，可配）
- description 为空 / 明显 stub
- 从未在其他 skill / 项目引用过

## 模板机制

- 默认模板嵌入在二进制里，样式独立、可读、可打印
- 用户可覆盖：把 HTML/CSS 模板放到 `~/.skills-governance/templates/analyze.html.hbs`
- 使用 Handlebars（或类似）模板引擎，数据模型即上面 4 个 section 的 JSON

## 输出

- 默认路径：`./skills-analyze-<yyyymmdd-HHMMSS>.html`
- `-o <path>` 覆盖
- 单文件（内联 CSS + JS），方便分享 / 邮件附件
