# pstack-agy 使用指南

[English](USAGE.md) | [简体中文](USAGE.zh-CN.md)

`pstack-agy` 是面向 Antigravity 原生重构的 [pstack](https://github.com/cursor/plugins/tree/main/pstack) 插件包，包含全部 69 个 skill、playbook 工作流、工程原则与 `SessionStart` 路由钩子，直接基于 Antigravity 原生的 `swarm`、`run_workflow` 与 `invoke_subagent` 运行。

---

## 1. 安装与作用域

### 方式 A：全局安装（推荐）

```bash
# 使用 Antigravity 严格校验器检查插件包
agy plugin validate --strict ./plugin

# 全局安装到 ~/.gemini/config/plugins/pstack
agy plugin install ./plugin
```

- 全局安装后，`pstack` 对本机所有工作区生效。
- 可在 Customizations 界面通过 `customization://pstack` 实时启停（无需重启），或使用 CLI：
  `agy plugin list` / `agy plugin enable pstack` / `agy plugin disable pstack` / `agy plugin uninstall pstack`。

### 方式 B：仅当前项目启用

如果只想在单个仓库启用 `pstack`，**不要**运行 `agy plugin install`，请使用项目级发现机制：

- **直接放入项目目录：** 将 `plugin/` 内容放到仓库根目录的 `.agents/plugins/pstack/` 下（确保 `plugin.json` 直接位于该目录内）。
- **通过 `.agents/plugins.json` 注册：** 在仓库根目录创建 `.agents/plugins.json`，在 `entries` 中列出包含 `pstack` 子目录的父路径（Antigravity 会向下一层扫描含 `plugin.json` 的目录；`.agents/plugins.json` 与 `.agents/skills.json` 也支持 `inherits`、`include_only` 与 `exclude`）。
- **用户全局跨工具技能目录：** 除 `~/.gemini/config/skills/` 外，Antigravity 还会自动发现 `~/.agents/skills/` 下的用户全局技能（同名时以 `~/.gemini/config/` 优先）。

---

## 2. 初始化配置（`/setup-pstack`）

安装并启用插件后，**新开一个会话**让 `SessionStart` 钩子生效，然后输入：

```text
/setup-pstack
```

`/setup-pstack` 会完成三件事：

1. 调用 `swarm(action="models", all=true)` 并运行 `setup-pstack/scripts/probe-cli-models.sh`，一次探测 Antigravity 原生模型与本地外部 CLI（当前支持 Codex CLI，预留 `claude-cli` 探测位）的可用模型及思考等级。
2. 引导你配置 `~/.gemini/config/pstack-models.md` 中各角色的推荐模型序列与思考等级：
   - **单 worker 角色**（`feature, refactoring`、`bug-fix`、`perf-issue`、`hillclimb`、`judgment and prose`、`strongest judgment`、`fanout workers`、`thermos reviewers`、`no-comments reviewer`）默认 `inherit`（沿用当前对话模型）。
   - **多模型评审团角色**（`arena runners`、`arena cross-judge pool`、`interrogate reviewers`）支持逗号分隔的模型列表，建议跨至少两个模型家族。
   - **可选外部 CLI 桥接（`cli bridge`）：** 当本机装有 `codex` 时，可在角色里写入 `codex:<slug>(<effort>)`（如 `codex:gpt-6.2-astra(high)`），并配合低成本的 `cli bridge` 原生模型（如 `gemini-4-hydrogen-low`）作为纯转发 `swarm` 薄壳调度。
3. 选择是否在每次会话启动时自动路由进入 `poteto-mode`：
   - `session hook: on`（默认）：对复杂任务自动注入 `poteto-mode` 路由指令和已校验的角色模型配置。
   - `session hook: off`（或设置环境变量 `PSTACK_SESSION_HOOK=off`）：关闭自动进入 `poteto-mode`，但仍保留已保存的各角色模型覆盖。

> 注：`~/.gemini/config/pstack-models.md` 受 Antigravity 系统保护边界限制，Agent 工具不能直接写入。`/setup-pstack` 会输出完整文件内容或保存命令供你确认落盘；保存后新开会话即可生效。

---

## 3. 触发机制总览（三态分层）

为了避免 `/` 补全菜单过长并节省 20,000-token 全局定制预算，全部 69 个 skill 严格按三态分层：

| 分层 | 数量 | `/` 菜单可见 | 模型自动触发 (`<skills>`) | 使用方式 |
| --- | :---: | :---: | :---: | --- |
| **双触发核心入口 (`BOTH`)** | **16** | 是 | 是 | 可直接敲 `/<name>` 主动触发，**也可以**直接用自然语言（中文或英文）描述任务隐式触发。 |
| **仅主动触发 (`ONLY_SLASH`)** | **17** | 是 | 否 (`disable-model-invocation: true`) | 占用 **0** `<skills>` 上下文预算，日常编码永不误触。**必须**输入 `/<name>` 显式调用。 |
| **仅隐式 / 路由触发 (`ONLY_MODEL`)** | **36** | 否 (`disable-slash-command: true`) | 是 | 包含 **12 个内部子技能 + 24 条 `principle-*` 原则**。不出现在 `/` 菜单中，通过三种方式触发：① 上层命令（`poteto-mode`、`/babysit`、`/thermos`）自动调度；② 满足场景时自然语言隐式触发；③ **在中文 prompt 里直接写上其英文原名（不带前导 `/`）即可确定性触发**。 |

- **`SessionStart` 自动路由：** 只要任务涉及修改多个文件、修改被外部调用的函数签名、架构/设计选型、未知原因 Bug 或性能问题，`SessionStart` 钩子会自动把任务路由到 `poteto-mode`，再由它按 playbook 拉起所需的 `ONLY_MODEL` 子技能与原则；意图已明确时则直达 `tdd`、`architect`、`how`、`why`、`arena`、`interrogate` 或 `fanout`。
- **确定性触发隐藏技能的小技巧：** 36 个 `ONLY_MODEL` 技能全都保留在每轮 `<skills>` 列表里。只要在中文里写明准确英文名（例如 `“用 benchmark-checklist 核查这组耗时数据”` 或 `“按 principle-prove-it-works 在真实运行环境验证”`），模型就会直接读取并执行。

---

## 4. 日常主力工作流（`/poteto-mode`）与 Antigravity 原生命令配合

### `/poteto-mode` 常用起手式

遇到非琐碎开发任务，不需要自己手动串联一堆 skill，直接给出 **目标** 和 **验收标准** 即可：

```text
/poteto-mode <你的目标>。完成标准：<如何真实验证通过>。
```

- **修 Bug：** `/poteto-mode <现象描述>。先稳定复现，定位根因后再修复并验证通过。`
- **加功能：** `/poteto-mode 新增 <行为>，并保证 <现有输出> 字节级一致，两项都跑真实验证。`
- **重构：** `/poteto-mode 把 <代码> 收拢到一个模块且零行为变化，先记录现有输出再证明重构后一致。`
- **性能优化：** `/poteto-mode <操作> 在 <样本> 上耗时 <时间>，先测出瓶颈再修复，最后给优化前后对比数据。`
- **盯 PR / 合并栈：** `/poteto-mode babysit this pr` 或 `/poteto-mode land the stack`。
- **同一对话切换新任务：** 开头加上 `new task`（或“新任务”），让 `/poteto-mode` 重新匹配 playbook。
- **不知道该选哪个技能：** 运行 `/poteto-help <你的问题>`，它会直接推荐技能并给出可直接发送的 prompt，不会擅自改代码或开 worker。

### 与 Antigravity 官方内置 Slash Command 的配合方式

Antigravity 原生自带的运行时命令与 `pstack` 分工互补，可以按场景串联：

| 官方内置命令 | 与 `pstack` 的分工与串联方式 | 可直接复制的示例 |
| --- | --- | --- |
| `/grill-me` | 先逐题用 `ask_question` 访谈（每题附推荐答案）把模糊需求和边界条件对齐，再交给 `/architect` 或 `/poteto-mode` 落地。 | 先 `/grill-me 给书签 API 加上按用户限流` -> 对齐后再 `/architect 先定下限流器接口与存储边界` |
| `/plan` | 强制先只读调研并产出可批注的 `Implementation Plan` artifact；进入执行阶段后叠加 `/poteto-mode` 的 playbook、`todo.md`、原则与真实验证门禁。 | `/plan /poteto-mode 把认证从 Cookie 迁移到 OAuth2，保持现有 CLI 参数兼容` |
| `/btw` | 主任务在后台跑时，基于当前会话历史**叉出只读分支**回答顺手一问，不污染主对话；系统级深挖和历史考古用 `/how`、`/why`、`/teach`。 | `/btw 刚才说的 hook 超时是在哪个配置文件里控制的？` |
| `/learn` | 把当前会话里刚纠正过的一条规范快速沉淀为规则或 skill；需要读完整 `transcript.jsonl` 做全盘复盘用 `/reflect`，需要用架构/类型/Lint 根治重复犯错用 `/correct`。 | `/learn 在本仓库运行 vitest 时必须带 --pool=forks` |
| `/memory` | 查看、更新或删除跨对话记忆；与 `/learn`（沉淀仓库规则/skill）、`/reflect`（全量会话日志复盘）和 `/correct`（架构/类型/Lint 防呆）各司其职。 | `/memory 总结你记住的个人偏好并删掉过时条目` |
| `/goal` | 运行时底层拦截提前结束（未给出证据映射完成前强制续跑）；配合 `/poteto-mode`（`Autonomous run` playbook）提供可核查谓词和决策日志。 | `/goal /poteto-mode 修复 tests/api/ 下所有失败的集成测试，每轮记录决策轨迹` |
| `/schedule` 与 `/automation` | `schedule` / `/schedule` 负责**当前会话内**定时轮询（`/babysit` 已内置）；`/automation` 创建**跨会话常驻** cron 任务（默认禁用，需通过 `<automation-card>` 或面板启用；支持 `--model=flash_lite|flash|pro` 分层、前置门控脚本、`--reuse-conversation` 复用会话及交付校验）。 | `/automation 每周一上午 9 点对该仓库执行一次 /maintain-verification-skill` |
| `/boost` 与 `/teamwork` | 官方付费版的黑盒多代理推理流水线；`/poteto-mode`、`/fanout`、`/arena`、`/interrogate` 免费可用，支持自定义 `pstack-models.md` 模型角色与跨家族盲评。 | `/interrogate 用两个不同模型家族的评审员对抗审查当前分支 diff` |

---

## 5. 全部 69 个 Skill 完整速查

### 5.1 双触发核心入口（16 个 `BOTH`）

既可以用 `/命令` 主动触发，也可以用中文或英文自然语言隐式触发。

| Skill | 功效说明 | 主动 `/命令` 示例 | 语言隐式触发示例 |
| --- | --- | --- | --- |
| `/poteto-mode` | 工程总控模式：自动匹配 playbook、维护进度清单、按需加载原则并要求真实运行证明。 | `/poteto-mode 修复配置解析崩溃，先复现再验证` | `这次改动涉及多文件并需要调整调用签名，按工程规范先定位原因、修复并用真实输出证明。` |
| `/architect` | 跨函数/跨模块改代码前先定好类型、接口签名与模块边界，并在实现过程中把关。 | `/architect 先设计插件加载器的接口与状态类型` | `先不要急着改代码，帮我把跨这三个模块的接口签名、核心数据结构和边界先设计清楚。` |
| `/arena` | 用 `swarm` 拉起多个不同模型家族在隔离区独立作答，交叉盲评打分后把胜出方案嫁接整合成最优解。 | `/arena 对这套限流方案跑多模型擂台并融合最佳实现` | `帮我用不同模型在隔离环境并行实现三个候选方案，盲评打分后取长补短整合成最终版。` |
| `/fanout` | 用 `swarm` 按垂直切片并行推进或赛马（6 个以上同构只读/结构化扫描自动走 `run_workflow`）。 | `/fanout 并行检查 packages/ 下每个子包并汇总测试结果` | `把 packages/ 下这 4 个独立子包并行分发出去各自跑通测试，最后给我一份汇总表。` |
| `/interrogate` | 多模型家族对抗性审查分支或方案，只有经实际命令运行复现成功的缺陷才会保留。 | `/interrogate 对当前分支 diff 做对抗性排雷，只报跑出来的真问题` | `帮我从多个对抗视角把当前分支改动彻底挑刺找盲区，只保留能用真实命令复现出的漏洞。` |
| `/tdd` | 当 Bug 存在低成本本地单测路径时，先写失败测试再实现最小修复。 | `/tdd 先写失败单测再修复这个日期边界解析 Bug` | `这里有现成的低成本单测入口，先写一个能稳定复现失败的测试用例，然后再修代码让它变绿。` |
| `/how` | 单次只读梳理现有子系统的运行流向，或判断新代码应该放在哪个模块/层级。 | `/how SessionStart hook 是如何校验模型名称白名单的？` | `帮我梳理一下当前插件加载器在运行时是怎么处理工作区覆盖的，新校验该放到哪一层？` |
| `/why` | 从 git 提交记录、PR 讨论、issue 和关联文档中还原“为什么这么设计 / 阈值从哪来”。 | `/why 为什么 pstack-agy 禁用自定义 plugin agents？` | `查一下提交历史和文档，解释为什么当时把 skill 上限定在 24 KB，以及为什么把 swarm 改名为 fanout。` |
| `/teach` | 串联 `how` 和 `why`，用通俗、分步、图文（Mermaid / 示意图 / `generative_ui`）方式讲透机制。 | `/teach 讲透 swarm 消息板协议和防串扰设计` | `用通俗易懂的话带我彻底搞懂这套 hook 管道是怎么运行的、当初为什么要这样权衡取舍。` |
| `/recall` | 通过 `ConversationService/ListConversations`、会话日志和 git/PR 记录重建某主题的近期上下文。 | `/recall 回顾我过去一周在模型路由上的全部改动` | `帮我接上上周关于插件校验器的工作进度，总结现在到哪一步了、踩过哪些坑、下一步干嘛。` |
| `/reflect` | 深度挖掘当前完整 `transcript.jsonl`（含被压缩历史），按采纳/拒绝/待办提炼可持久化的 skill 修改建议。 | `/reflect 复盘本次长会话里值得沉淀的技能改进点` | `复盘一下这次完整对话里暴露出的问题和纠正，提出可以写进既有 skill 的长期改进方案并等我审批。` |
| `/correct` | 从历史反复犯错出发，按“架构 > 类型 > Lint > 测试 > 最后才是文档”最高防呆层级堵死错误。 | `/correct 彻底杜绝 Agent 再次突破 24 KB skill 上限` | `Agent 在这个仓库总犯同类错误，从架构、类型和 Lint 层面建立检查，让它以后不可能再犯。` |
| `/babysit` | 托管已提 PR（`gh` + `schedule`）：自动修 CI、解冲突、分类处理评论并持续巡检到可合并。 | `/babysit 帮我盯住 PR #42 直到所有检查与评审通过` | `我的 PR #42 已经打开了，帮我持续照看它，修掉失败的 CI 和直接可改的评审意见，直到达到可合并状态。` |
| `/blast-radius` | 针对看似微小的 diff 向下游排查 diff 之外的潜在破坏点，并用实际运行证明那条核心安全前提。 | `/blast-radius 检查把 parseSheet 改成公开函数会影响哪些调用方` | `我只改了 10 行代码，合入前帮我排查 diff 之外还会波及哪些调用方，并实际跑通证明它是安全的。` |
| `/figure-it-out` | 为大型迁移、多阶段复杂重构或无人值守长任务设计一套可审计、可回滚的假设验证 playbook。 | `/figure-it-out 规划并执行 v1 到 v2 配置格式的完整迁移` | `这个跨模块大迁移没有现成模板能套，帮我设计一套分阶段可审计的执行剧本并推进落地。` |
| `/make-pr-easy-to-review` | 在不改变代码任何行为的前提下清理杂乱提交历史、重写清晰的 PR 描述并补齐审阅导读。 | `/make-pr-easy-to-review 整理当前分支提交并优化 PR 描述` | `我现在分支提交很乱，在不改变代码逻辑的前提下帮我把历史理顺、把 PR 描述和导读改得更好审。` |

---

### 5.2 仅主动触发命令（17 个 `ONLY_SLASH`）

以下 17 个均设置 `disable-model-invocation: true`：**不占用 `<skills>` 预算，日常对话绝对不会自动触发**，使用时必须手动输入 `/命令`。

| 命令 | 功效说明 | 示例 |
| --- | --- | --- |
| `/setup-pstack` | 探测 Antigravity 与外部 CLI（`codex`）可用模型及思考等级，交互生成 `~/.gemini/config/pstack-models.md`。 | `/setup-pstack` |
| `/poteto-help` | `pstack` 向导：根据场景帮你选对 skill/playbook 并给出可直接复制的 prompt（不擅自开工）。 | `/poteto-help 准备提一个高风险 PR 前该跑哪个评审？` |
| `/sharpen` | 把模糊需求“做深而不是做大”（拆解专家做法、一手材料、独立验收标准）后重写 prompt。 | `/sharpen 全面审计我们的缓存层` |
| `/bro` | 把上一条回复翻译成零术语的大白话。 | `/bro` |
| `/reframe` | 教给你正在做的东西在专业领域及相邻领域的标准术语，并用精准术语重写描述。 | `/reframe 一个能检查 markdown 相对链接是否断掉的小工具` |
| `/in-your-own-words` | 让 Agent 先用自己的话复述你的目标与问题再动手，提前暴露理解偏差。 | `/in-your-own-words <一段较长或较杂的需求说明>` |
| `/ketchup` | 仅针对本对话，总结你上次发言之后发生的所有变化，并列出所有等你拍板的事项。 | `/ketchup` |
| `/ketchup-video` | 与 `/ketchup` 相同，但把变化总结渲染成带字幕的幻灯片短视频，下方附待办决策清单。 | `/ketchup-video` |
| `/statechart` | 用 TLC 跑 TLA+ 模型检查或检查 Lean 4 证明，并把反例路径或引理证明树画成 Mermaid 图。 | `/statechart 检查 specs/Lock.tla 并画出最短反例状态流` |
| `/no-prose` | 审计写给 Agent 看的 Markdown 文档，把能落地的规则转成代码/Lint/测试，再用盲测消融删掉冗余文字。 | `/no-prose 审计 plugin/skills/poteto-mode/SKILL.md` |
| `/thermos` | 通过 `swarm` 并行拉起 `thermo-nuclear-review`（安全/正确性）与 `thermo-nuclear-code-quality-review`（可维护性）并汇总结论。 | `/thermos 审查我当前分支的合入风险` |
| `/what-did-i-get-done` | 按指定时间范围汇总你本人提交的 git commits，生成简明工作进展报告。 | `/what-did-i-get-done 汇总我过去 7 天的提交产出` |
| `/automate-me` | 结合个人习惯与近期会话日志，为你定制或更新专属的个人 `*-mode` 工作流 skill。 | `/automate-me 根据我最近 10 次会话习惯生成个人 mode 技能` |
| `/create-verification-skill` | 为当前仓库生成项目级 `.agents/skills/verify/` 技能，让 Agent 像真实用户一样驱动 UI/CLI/服务做端到端验证。 | `/create-verification-skill` |
| `/maintain-verification-skill` | 并发比对源码改动与既有 `verify` 技能并真机全量跑通一次，修复文档或驱动漂移。 | `/maintain-verification-skill` |
| `/create-formal-verification-skill` | 为并发竞态、重试幂等、状态机或解析器生成形式化验证技能（TLA+ / Lean 4 / Kani 等）。 | `/create-formal-verification-skill 为 queue.rs 的重试幂等性建形式化验证` |
| `/maintain-formal-verification-skill` | 在被验证源码变更后同步更新形式化模型与性质证明，并区分“模型漂移”还是“代码真 Bug”。 | `/maintain-formal-verification-skill` |

---

### 5.3 仅隐式 / 路由触发技能（36 个 `ONLY_MODEL`，已从 `/` 菜单隐藏）

以下 36 个均设置 `disable-slash-command: true`：不会在 `/` 下拉框占位置，但全部保留在模型的 `<skills>` 中。除了上层入口自动调度外，**在中文或英文指令里写上其英文原名（不带前导 `/`）即可确定性触发**。

#### 5.3.1 内部子技能（12 个）

| 技能英文名（无 `/`） | 功效说明 | 上层默认路由器 | 中文隐式触发示例 | 中文加英文名确定性触发示例 |
| --- | --- | --- | --- | --- |
| `benchmark-checklist` | 对性能数字做 7 项严审（瓶颈、调参、边界、报错、可复现性、相关性、是否真干活）。 | `poteto-mode`（`perf-issue`、`hillclimb`） | `我刚跑出新版性能快了 2.4 倍，准备发周报，先帮我评估下这个提升数字靠不靠谱。` | `请用 benchmark-checklist 核查我这组压测延迟数据是否可靠。` |
| `typescript-best-practices` | 严格 TypeScript 规范（可辨识联合类型、Branded 类型、边界解析、禁用裸 `as`）。*（实测仅在读写 `.ts`/`.tsx` 文件时触发，纯贴代码段不一定触发）* | `principle-type-system-discipline` | `请读取 src/loader.ts 文件，审查里面的 TypeScript 类型定义并给出更严谨的改法。` | `按 typescript-best-practices 审查 src/loader.ts 的类型设计。` |
| `unslop` | 剔除文本与回复里的 AI 腔、空洞修饰、过度对仗和套话。 | `poteto-mode`、`/teach`、`/recall`、`/babysit`、`technical-writing` | `帮我润色这段产品说明，去掉里面的 AI 腔、套话和空洞修辞。` | `用 unslop 清理一下上面这段回复的 AI 腔。` |
| `technical-writing` | 按 Diátaxis、Google 开发者文风、STE、简化技术中文与改写保真护栏编写/审查文档与 PR 说明，附带文风与文档漂移检查脚本。 | `poteto-mode` | `帮我起草一份面向外部开发者的 CLI 工具 README 文档和 PR 说明写作规范。` | `按 technical-writing 标准重写这份 docs/architecture.md。` |
| `thermo-nuclear-review` | 深度审查分支的安全漏洞、破坏性变更、开发体验回退与特性开关泄漏。 | `/thermos` | `深度审计我当前分支的 diff，重点找安全漏洞、破坏性改动和隐蔽逻辑错误。` | `用 thermo-nuclear-review 审查当前分支的安全性与正确性。` |
| `thermo-nuclear-code-quality-review` | 极严格的可维护性审计，专查巨型文件膨胀、过度抽象和意大利面条式条件分支。 | `/thermos` | `对我的分支改动做一次严苛的可维护性审计，重点查巨型文件膨胀和条件分支嵌套。` | `用 thermo-nuclear-code-quality-review 审计这几个改动文件的结构质量。` |
| `fix-ci` | 定位 PR 上失败的 CI 检查、拉取外部检查日志并做最小根因修复。 | `/babysit` | `我的 PR 上有几个 CI 检查失败了，帮我定位失败原因、看日志并做最小修复。` | `按 fix-ci 流程排查并修复 PR #42 失败的检查。` |
| `fix-merge-conflicts` | 非交互式解决合并冲突并验证编译和测试。*（实测直接中文描述较易漏触发，建议优先走 `/babysit` 或显式点名）* | `/babysit` | `执行 git merge main，稳妥解决文件冲突并验证全量测试通过。` | `按 fix-merge-conflicts 解决当前分支的合并冲突并验证测试。` |
| `get-pr-comments` | 拉取并结构化汇总当前活跃 PR 上的所有审阅评论与讨论串。 | `/babysit` | `帮我拉取当前 PR 上所有同事和机器人的评审意见并做个结构化汇总。` | `用 get-pr-comments 汇总当前 PR 的全部待处理评审意见。` |
| `deslop` | 提交前清理分支 diff 中 AI 生成的垃圾代码风格、无用防御判断和冗余注释。 | `poteto-mode`（`opening-a-pr`、`autopilot-full`） | `提交代码前，帮我把当前分支里多余的防御性判断和 AI 冗余代码风格清理干净。` | `提交前先按 deslop 清理当前分支的 diff。` |
| `no-comments` | 拉起独立 `swarm` 审查员专门清理多余注释，并提议把能固化的约束转成类型或 Lint。 | `poteto-mode`（`autopilot-full`） | `准备提审了，帮我专门排查并删掉 diff 里多余的注释，只留真正解释“为什么”的约束注释。` | `用 no-comments 审查并清理这批改动里的注释。` |
| `show-me-your-work` | 为长跑或无人值守任务维护 TSV 决策日志（改了什么、为什么、证据、结果）并在事后交叉复核。 | `poteto-mode`（`autonomous-run`、`autopilot-full`、`hillclimb`）、`/figure-it-out` | `我要让你通宵跑一个多阶段迁移任务，每做一步决策都要留一份我回来能审计的轨迹表。` | `本次长任务全程启用 show-me-your-work 记录决策轨迹。` |

#### 5.3.2 24 条工程原则（`principle-*`）

按 `poteto-mode/SKILL.md` 中的五类分组。在任意任务里（尤其 `poteto-mode` 下）直接写上英文原则名即可确定性启用。

| 分组 | 原则英文名（无 `/`） | 核心功效 | 一句话点名触发示例 |
| --- | --- | --- | --- |
| **Core** | `principle-laziness-protocol` | 优先删减和最小改动，克制新增抽象层或透传信号。 | `按 principle-laziness-protocol 把这次重构收成最小 diff。` |
| **Core** | `principle-foundational-thinking` | 写逻辑前先定死核心类型、数据结构与并发共享边界。 | `先用 principle-foundational-thinking 定好状态数据结构再写逻辑。` |
| **Core** | `principle-redesign-from-first-principles` | 引入新需求时从第一性原理重整设计，不打补丁堆叠历史包袱。 | `用 principle-redesign-from-first-principles 重整这套配置格式，别硬打补丁。` |
| **Core** | `principle-attack-the-premise` | 同一假设连续两次没过同一门禁时，停下来写明前提并直接测试证伪。 | `同一个前提已经卡两次了，用 principle-attack-the-premise 直接验证假设。` |
| **Core** | `principle-subtract-before-you-add` | 扩写或重构前先删掉死代码、冗余校验器和占位引用。 | `先按 principle-subtract-before-you-add 清掉死代码再加新接口。` |
| **Core** | `principle-minimize-reader-load` | 压缩调用层数与心智负担，合并单调用方封装并缩小可变作用域。 | `按 principle-minimize-reader-load 扁平化这几层单调用封装。` |
| **Core** | `principle-outcome-oriented-execution` | 显式边界重写/迁移时直接收敛到目标架构，不保留一次性兼容层。 | `按 principle-outcome-oriented-execution 直接切到目标结构。` |
| **Core** | `principle-experience-first` | 权衡产品与范围时优先用户打磨度，宁可少做几个功能也要每个都精致。 | `用 principle-experience-first 评估这两个交互方案。` |
| **Core** | `principle-exhaust-the-design-space` | 无先例的新交互或架构决策先做 2–3 个竞品原型并排对比再定稿。 | `按 principle-exhaust-the-design-space 先出三个可跑原型对比。` |
| **Core** | `principle-build-the-lever` | 非琐碎重复工作先造工具（codemod/脚本/生成器）而不是纯手工改。 | `用 principle-build-the-lever 写个迁移脚本来改并保留可复跑能力。` |
| **Architecture** | `principle-model-the-domain` | 把多分支或跨文件共享形状假定收敛成状态机、注册表或类型模型。 | `用 principle-model-the-domain 把这些分散的 if/else 建模成状态机。` |
| **Architecture** | `principle-boundary-discipline` | 把输入校验和报错适配集中在系统边界，内部业务逻辑保持纯函数与可信类型。 | `按 principle-boundary-discipline 把校验全收拢到入口解析层。` |
| **Architecture** | `principle-type-system-discipline` | 让非法状态在类型系统里不可表达，穷举分支并从 schema 推导类型。 | `用 principle-type-system-discipline 消除这些可选字段与类型断言。` |
| **Architecture** | `principle-make-operations-idempotent` | 让命令与生命周期步骤在崩溃、重启和重试下都能收敛到同一终态。 | `按 principle-make-operations-idempotent 设计这套安装与恢复步骤。` |
| **Architecture** | `principle-migrate-callers-then-delete-legacy-apis` | 引入新内部 API 时在同一波次迁完所有调用方并删掉旧 API。 | `按 principle-migrate-callers-then-delete-legacy-apis 一次切完并删旧接口。` |
| **Architecture** | `principle-separate-before-serializing-shared-state` | 多并发执行者会碰撞同一文件/分支/状态时，先物理隔离再谈加锁串行。 | `用 principle-separate-before-serializing-shared-state 给并行任务分出独立目录。` |
| **Verification** | `principle-prove-it-works` | 交卷前必须在真实产物上验证（实跑命令、界面流或落盘值），绝不拿“编译过了”充数。 | `按 principle-prove-it-works 给出真实 CLI 运行输出作为证据。` |
| **Verification** | `principle-fix-root-causes` | 顺着症状回溯到系统最早出错处根治，只对合法状态加防御判断。 | `用 principle-fix-root-causes 找最早出错点，别在下游加兜底。` |
| **Verification** | `principle-sequence-verifiable-units` | 把批量改动与 PR 栈拆成每步都能独立过检的最小单元再按序交付。 | `按 principle-sequence-verifiable-units 拆分这次迁移顺序。` |
| **Verification** | `principle-test-behavior-not-implementation` | 测试断言用户可观察行为，确保行为坏了必挂、内部重构不误挂。 | `按 principle-test-behavior-not-implementation 重写这组单元测试。` |
| **Verification** | `principle-explain-the-number` | 采信或汇报任何性能/评测数字前先查明限制因素并排除测偏可能。 | `汇报前先按 principle-explain-the-number 核实这组吞吐量限速点。` |
| **Delegation** | `principle-guard-the-context-window` | 把海量文件扫描、长日志和并发探索交给子代理，主会话只保留精炼结论。 | `按 principle-guard-the-context-window 派子代理去扫全部历史日志。` |
| **Delegation** | `principle-never-block-on-the-human` | 所有可逆操作先果断执行再向用户汇报结果，不要反复请示“要不要做 X”。 | `按 principle-never-block-on-the-human 把可逆清理先做完再汇报。` |
| **Meta** | `principle-encode-lessons-in-structure` | 同一提醒写到第二遍时，改为固化成 Lint、元数据开关、运行时检查或测试门禁。 | `用 principle-encode-lessons-in-structure 把这条规则写进单测里。` |

---

## 6. Antigravity 原生编排模型与机制集成

`pstack-agy` 完全基于 Antigravity 三大原生编排原语运行，不附带 `plugin/agents/`（避免触发自定义子代理的 4 倍配额计费）：

1. **`swarm`（主力编排 — `swarm`、`post_message`、`read_board`、`swarm_wait`）：**
   - **体量与验收分级（`native_swarm_sizing` / `native_swarm_coordination`）：** 规模小、顺序强或紧耦合的改动（以及未被 worker 占用的最终构建/测试）由主协调器直接动手，省去冷启动和重复侦察波次；`1` 个耦合 worker 用 `workspace: "inherit"`（不配 `verifier`）；`2` 个 worker 完成后由主协调器直接跑跨切片集成回归检查；`3+` 个独立垂直切片（`workspace: "share"` 或 `"branch"`）才配并行 `verifier`，并要求入口 owner 在首个 `[checkpoint]` 先落地可编译运行入口、按节点增量集成。
   - **热上下文分叉、Channels 与 `open_board`：** `swarm(action="add", fork="<member>"|"coordinator")` 可从既有成员热上下文分叉出新 worker；创建 swarm 回合末尾原样输出非空 `open_board`；超大规模或多领域任务（≥8 worker）可用 Channels（`swarm(action="channel", op="create"|"subscribe"|"archive")` 与 `@#channel`）隔离讨论保持 `main` 安静；`swarm(action="model", ...)` 支持成员自切换且 `models` 展示 `quota_resets` 与 `quota_note`（AI credits）。
   - **Worker 工具边界：** `swarm` worker 拥有核心工具，但**没有 subagents、私聊、plugins 和 MCP servers**。凡需访问 MCP 工具的任务（如 `/recall` 查共享记录、`/why` 查工单历史）统一由主协调器或只读 `invoke_subagent(TypeName="self")` 承担。
   - **Swarm UI 与防卡死：** `swarm_pane`（`<appData>/brain/<cid>/.system_generated/swarm/plan.json`，`arena`/`interrogate` 严格禁止往里面写候选或漏洞细节以守住盲评隔离）已取代 `swarm_narrator`，默认不再添加 `narrator` worker；仅 `2+`/长任务按需挂接内置 `swarm_monitor`（`schedule` + `IsDaemon: true`）。
   - 为避免与官方 `/swarm` 冲突，原 `skills/swarm` 已永久更名为 `/fanout`。
2. **`run_workflow`（结构化批处理）：** 适合 6 个以上同质只读/审计项、且需要结构化进程隔离与严格 JSON `schema` 校验的场景；同时支持多轮有状态 `agent()`（`a = agent(...)`; `await a(prompt, schema)`）、`with_budget(...)` / `tokens_used()`（超限抛 `BudgetExceeded`）限制 token/代理数/耗时预算、`await trajectory(...)`（读取本会话前序步骤输出）以及 `call_tool` + `WaitMsBeforeAsync` 同步快扇出。
3. **`invoke_subagent`（专精补充）：** 调用内置 `browser`（驱动真实浏览器界面）、`image-generator`（绘制示意图）、单次只读 `research`（`/how`）以及带壳层/MCP 权限的只读 `self`（`/why`、`/recall`、`session-pickup`）。
4. **其他原生直连：**
   - `/recall` 与 `session-pickup` 优先调用本地 `ConversationService/ListConversations` 接口精确拉取同项目顶层会话，再按需读取 `transcript.jsonl`。
   - `/teach` 除 Mermaid 与示意图外，还支持调用官方 `generative_ui` 渲染内联交互式 HTML 组件（`<= 450px`）或侧边栏独立视图。

---

## 7. 常见问题排查与维护者校验

- **修改了 `~/.gemini/config/pstack-models.md` 但没生效：** 需要**新开一个会话**，让 `SessionStart` 重新读取并注入最新模型表。
- **为什么 `/` 菜单里找不到 `deslop`、`unslop` 或 `principle-*`？** 这是三态分层刻意为之（共 36 个 `ONLY_MODEL`）：它们通过 `disable-slash-command: true` 隐藏了 `/` 补全，但依然在模型每轮可见列表里。直接在消息里写明英文名（如“用 `deslop` 清理 diff”）或通过 `/poteto-mode`、`/babysit`、`/thermos` 即可触发。
- **Token 消耗比平时高：** 多模型评审团（`/arena`、`/interrogate`、`/thermos`）和并发 `swarm` worker 会消耗额外配额。可重新运行 `/setup-pstack` 将非核心角色切回 `inherit` 或轻量模型、缩减评审列表，并将 `/poteto-mode` 留给非琐碎工程任务。
- **只想保留模型配置、关闭自动进入 `poteto-mode`：** 在 `~/.gemini/config/pstack-models.md` 中写入 `session hook: off`，或设置环境变量 `PSTACK_SESSION_HOOK=off`。
- **运行仓库三层自动化校验：**
  ```bash
  node --test ./tests/pstack-agy.test.mjs
  agy plugin validate --strict ./plugin
  ```
