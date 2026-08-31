# 05 · `analyze` HTML 报表

`analyze` 命令输出的 HTML 报表，用于**一眼看全部 AI 工具的 skills 家底**。

## 数据来源

对每个已识别的 AI 工具，通过 adapter 拿到：

- global / project 两层的完整 skill 列表
- 每个 skill 的：name、description、origin、文件数、大小、mtime、路径、装机元数据（`source_ref` 等）

内部会算出：

- **shadowing 集合**：project 中与 global 同名的 skill
- **drift 集合**：跨工具 / 跨 scope 同名但内容不一致的 skill
- **orphan 集合**：可疑废弃候选（超过 180 天未修改或 description 为空）

## 报表 section

### 1. Matrix（矩阵总览）

工具 × scope 的 skill 计数矩阵，一眼看规模：

```
              global    project    total
claude-code   14        3          17
cursor        7         2          9
```

单元格可点击下钻到对应 scope 的 skill 列表。

### 2. Inventory

按 tool × scope 展开完整清单，包含 description、origin、文件数、大小、来源、mtime 和路径。页面顶部搜索框按名称、描述、来源和路径即时过滤；Matrix 单元格链接到对应清单。

### 3. Shadowed

所有被 project 屏蔽的 global skill：

```
[claude-code]  aaa           project 版本屏蔽 global 版本
```

### 4. Drift

跨工具或跨 scope 同名但内容不一致的 skill：

```
skill: code-review
├── claude-code · global    (hash: a1b2c3d)
├── claude-code · project   (hash: a1b2c3d)
└── cursor · global         (hash: f9e8d7c)  ← 漂移
```

### 5. Orphans

可疑废弃候选（**不是删除建议**，只是候选清单）：

- 超过 180 天未修改
- description 为空

## 输出

- 默认路径：`./skills-analyze-<yyyymmdd-HHMMSS>.html`
- `-o <path>` 覆盖
- 单文件（内联 CSS + JS），方便分享 / 邮件附件
