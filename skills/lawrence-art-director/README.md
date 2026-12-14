<div align="center">

# LAWRENCE ART DIRECTOR

**CREATIVE INTELLIGENCE SYSTEM · V2.0.0**

*Art first. Engineering serves imagination.*

让 AI 不只是生成画面，而是学会研究审美、理解审美、执行审美。

[中文介绍](#中文介绍) · [English](README.en.md) · [Skill 核心](SKILL.md) · [版本记录](CHANGELOG.md) · [LAWRENCE STUDIO](https://liuzhenhua718-cmd.github.io/lawrence-studio/)

</div>

---

## 中文介绍

当你告诉 AI「做得高级一点」，它真的知道高级感来自哪里吗？

LAWRENCE Art Director 是 LAWRENCE STUDIO 从原创交互艺术、创意网页与动态视觉设计中提炼出的个人艺术总监 Skill。它不是万能提示词、固定皮肤或自动套用黑金风格的模板，而是一套帮助创作者把模糊的审美预期转化为可执行、可验证的创作规则的工作流。

从理解创作者，到主动研究参考和可行模板，再到艺术指导、制作与真实视觉审查：让技术服务于想象力，而不是让技术定义艺术。

### 适合什么创作？

- **Vibe Coding / Creative Coding**：原创交互网页、实时图形、3D 微观世界、数字艺术装置。
- **Art Direction**：从创意和参考图提炼构图、色彩、材质、空间、字体、光影与视觉高潮。
- **Vibe Motion**：产品级 UI 动效、创作教学、真实网站演示与电影化视觉叙事。
- **Visual QA**：定位画面太平、太假、太廉价、机械粗糙、字体夸张或交互脱节等问题。

### 它是怎样工作的？

| 阶段 | Agent 应该做什么 |
| --- | --- |
| 01 · Creator Intent | 按项目提出 3–6 个适应性选择题，确认情绪、视觉语言、空间、交互和限制；不重复询问已知需求。 |
| 02 · Visual Research | 自主研究艺术来源、真实案例和适用实现模板；核实观察证据、来源和许可。 |
| 03 · Art Direction | 提炼参考规律，提出差异化原创方向，把创作者预期转为具体美术规范。 |
| 04 · Creative Brief | 输出可交给其他 Agent 的构图、材质、光影、资产、交互和验收任务书。 |
| 05 · Production | 在实现获授权时，先验证完整 Hero Frame 和关键交互，再扩展细节。 |
| 06 · Artistic Review | 通过真实截图、运行或播放对比找出关键问题，逐项修正并复检。 |
| 07 · Evolution | 将经创作者认可的判断、反例和新风格沉淀为后续项目知识。 |

用户可以明确授权 Agent 自主选择方向。已有完整 brief 或只需局部修改时，不机械执行整份问卷。没有浏览、看图、执行或写入能力的 Agent 必须如实说明限制，不伪造研究和运行证据。

### 七套艺术风格

| 风格 | 视觉语言 | 风格规范 |
| --- | --- | --- |
| COSMOGRAPHIA · 宇宙志 | 神学构图、古典天文、雕塑浮雕、精密机械 | [阅读](references/styles/cosmographia.md) |
| DARK DECO · 午夜美学 | 美式复古漫画、建筑秩序、钨金与午夜蓝、电影叙事 | [阅读](references/styles/dark-deco.md) |
| EASTERN POETRY · 东方诗意 | 水墨、浮世绘、留白、自然意象 | [阅读](references/styles/eastern-poetry.md) |
| PAINTERLY WORLDS · 手绘世界 | 色块笔触、程序化自然、宏观幻想景观 | [阅读](references/styles/painterly-worlds.md) |
| EDITORIAL COLLAGE · 编辑拼贴 | 纸艺层叠、档案质感、视觉隐喻 | [阅读](references/styles/editorial-collage.md) |
| CINEMATIC MOTION · 电影动效 | 产品级窗口运动、真实操作、克制排版 | [阅读](references/styles/cinematic-motion.md) |
| MICROCOSM · 微观世界 | 沉浸窗景、尺度反差、连贯空间转换 | [阅读](references/styles/microcosm.md) |

这些不是风格上限。面对陌生风格，Agent 应主动研究，并建立新的 [Style Profile](assets/templates/style-profile.md)，不能强行套用已有视觉语言。

### 快速开始

1. 获取完整 `lawrence-art-director/` 文件夹，而不是只复制一份 `SKILL.md`。
2. 将其放入客户端支持的技能目录。Codex 环境可使用项目级 `.agents/skills/` 或用户级 `~/.agents/skills/`（以当前客户端实际支持为准）。其他 Agent 可以按照自身的 Skill 加载方式导入；不支持原生 Skill 的 Agent 可直接读取 `SKILL.md` 及关联参考文件。
3. 在新的创作会话中调用 `$lawrence-art-director`（支持显式调用时），或输入下面的自然语言指令。

```text
调用 lawrence-art-director Skill。
我想创作一个能够操纵四季的微观机械世界。
先通过选择题明确我的预期，再主动研究视觉参考和可行的实现模板。
给出有差异的原创方向，确定后输出可执行的艺术指导方案。
不要局限于既有风格；艺术优先，技术服务于想象力。
```

已有项目需要精修时，可改为：

```text
调用 lawrence-art-director Skill 的 refine / review 模式。
对比我的实际页面截图与参考图，找出最影响视觉质量的三个问题。
保留已确认的设计，只修改必要部分，并在相同机位下复检。
```

支持原生 Skill 的客户端可参考 [Agent Skills 规范](https://agentskills.io/specification)。是否能够浏览、生成资产、运行代码或截图取决于 Agent 的实际环境和授权；Skill 本身不会自动赋予这些能力。

### 可以复用的资产

| 资源 | 用途 |
| --- | --- |
| [核心 Skill](SKILL.md) | 启动、路由、阶段门槛 |
| [美术语法](references/visual-grammar.md) | 将高级感转化为可观察的视觉要求 |
| [研究手册](references/research-playbook.md) | 自主研究视觉参考与技术模板 |
| [审美诊断](references/diagnostic-atlas.md) | 将主观反馈转为具体修改任务 |
| [创意任务书](assets/templates/creative-brief.md) | 独立交给制作 Agent |
| [Prompt Kit](assets/templates/prompt-kit.md) | 可按项目改写的创作提示词 |
| [审查报告](assets/templates/review-report.md) | 真实截图对比和视觉复检 |
| [案例](examples/worked-cases.md) | 理解不同项目的执行策略 |
| [Studio 作品索引](references/studio-library.md) | 创作参考与风格案例 |

### 项目结构

```text
lawrence-art-director/
├── SKILL.md
├── README.md / README.en.md
├── references/       # 通用规则、研究、视觉审查、七套风格
├── assets/templates/ # 八套工作模板
├── examples/         # 文字案例与参考卡
├── evals/            # 24 个 Agent 行为回归场景
├── scripts/          # 静态校验与记录一致性检查
└── docs/             # 版本发布说明
```

### 验证与边界

```bash
python3 scripts/validate.py
python3 scripts/test_checks.py
python3 scripts/check_project.py assets/templates/project-record.json
```

这些检查可以验证包结构、文件引用与项目记录一致性，不能证明艺术质量、跨模型执行效果、渲染性能或网页真实运行。24 个行为场景是待执行的回归测试，不是已经通过的模型评估。

### 版权与分发

本包是 public-ready 版本，保留原创流程和文字规范，不包含内部参考图片、第三方原始素材、视频或私有路径。外部链接仅作研究索引，不构成素材授权。

现有 LAWRENCE STUDIO 仓库采用 All Rights Reserved 声明。本包不擅自授予新的开源、商用或再分发许可；具体使用范围以创作者正式公布的条款为准。详见 [NOTICE.md](NOTICE.md)。

---

**LAWRENCE STUDIO** · [交互作品与创作实验](https://liuzhenhua718-cmd.github.io/lawrence-studio/) · [GitHub](https://github.com/liuzhenhua718-cmd/lawrence-studio)

*技术是工具，审美是语言，思想才是作品的内核。*
