# 专门治理skills的skill【Skills Governance】

## 背景
因为当前AI 编程工具越来越多，项目页越来越多；这个工具安装了，哪个又没有安装，这个本地，哪个全局。 乱七八糟的。

## 期望

skills-governance analyze   # 分析；多维度分析（工具，目录）安装的skills，输出html(需要设计一个好看的模板)
skills-governance  pull    # 更新skill到最新版本；-skills s1,s2（不传当前AI编程工具下的全部）  -type global|project （不传，当前 AI编程工具项目和全局）(原来的 update 命令)
skills-governance sync      # 同步；-target B -skills s1，s2 -type global|project;  将当前工具的skills(不传默认全部)同步B工具，-all 是全部AI编程工具拉齐
skills-governance sync-all   # 同步；一个命令拉齐全部AI编程工具拉齐
skills-governance list      # 安装清单；-type global|project  查看当前AI编程工具的 slills 层次和列表
skills-governance diff      # 差异；-target B -type global|project  两个AI编程工具之间 skills 的差别

也期望结合当前skills 满天飞痛点以及未来会出现的问题进行能力的扩展

## 补充信息
- list 查看当前AI编程工具的 slills 层次和列表（如果指定了global,project 旧返回对应的即可），格式如下。
    global
        | ——aaa
       |—— bbb
   project
          | ——aaa
       |—— bbb
  
  - 希望跨平台，跨AI编程工具
  - 如何准确和正确 拿到 主流AI编程工具的 global，project skills 安装目录 其实是个问题？
  