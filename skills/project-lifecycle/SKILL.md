---
name: project-lifecycle
description: 通用项目全生命周期规范（纯指令即可完整执行，单代理；随带可选零依赖机检脚本）。用于开发新项目、接手存量仓库、加功能、修缺陷、重构/迁移/演进、技术债治理、长期维护、发版与交接；按根+模块两层 AGENTS 构建可并行维护的仓库 wiki，按 T0–T3 判据补建七阶段文档基线并治理文档膨胀与版本溯源。以仓库为事实来源，按「勘察 → 立约 → 小步实施 → 复跑验证 → 落档交接」推进，验收标准可观察、完成有真实命令证据，文档按「活/记录/基线」三类治理（体积预算、拆册、读契约、版本快照），状态随代码同步。Use when developing or taking over a software project, adding features, fixing bugs, refactoring, migrating, maintaining it long-term, releasing, or handing off; building a two-level AGENTS repo wiki teams can maintain in parallel; documentation outgrowing itself and needing splitting, archiving, shrinking or versioned snapshots; or a seven-phase docs baseline (T0–T3) must be backfilled by tier criteria. Changes to requirements, contracts, interfaces or data semantics must pass a readiness gate (scope declaration, machine checks, independent review, receipt) before implementation. One change record (CR) per change; bugs and features share one ledger; depends drives the backlog view. Role layers are obligation cards; M/L done needs review blocking=0.
---

# 项目全生命周期规范（project-lifecycle）

**一句话**：把每次改动都当成一次可审计的交付——先弄清现状，再约定结果，小步改，用证据收尾，把知识留在仓库里。

**最小闭环**：读指令 → 看状态 → 跑基线 → 定 AC → 最小改 → 复跑 → 落档 → 交接。跳过任何一步都要说明理由。

本技能只使用 Agent Skills 标准字段（`name` / `description`），不依赖宿主专有工具、模型或子代理；支持 `SKILL.md` 的代理都能加载。随带 `scripts/`（零 npm 依赖的 Node 机检脚本）是**可选加速器**：有 Node 就优先跑并贴输出，没有则按各 reference 的人工清单完整执行，标准不降。

## 0. 适用与优先级

- 适用：任何软件项目的开发、维护与长期演进；单个代理顺序执行即可。
- 不适用：纯问答、一次性脚本、只读咨询——可只取第 7 节的完成定义。
- 优先级：**宿主/仓库指令**（`AGENTS.md`、`CLAUDE.md`、`README`、`CONTRIBUTING`、`docs/`）> 本规范 > 个人偏好。
- 若存在更具体的技能（TDD、系统化调试、发布流程），其对应小节优先；文档流水线已含在本技能 `references/` 中。本规范负责把它们串成完整闭环。
- 子代理不是前提：没有子代理就串行完成全部阶段；即使宿主能派子代理，门禁、证据与责任仍由当前代理承担。
- **多代理 / 多角色组装**：先读 [layers.md §0](references/layers.md) 路由；角色名随意，义务不可缺，缺省要显式。角色提示词只放指针，不复制规则。

## 1. 三条底线

1. **仓库是事实来源。** 先读后写；以代码、测试、配置、提交历史和仓库指令为准，不凭记忆或猜测修改。
2. **证据才算完成。** 在最后一次改动**之后**复跑门禁，报告命令、退出码和真实输出；"应该能过"等于没做。
3. **小步、可逆、可回滚。** 一次只解决一个关注点；不可逆或高风险操作先说明影响并取得明确同意；不 force-push 共享分支，不删数据，不关闭测试/鉴权/审计来"让流程通过"。

## 2. 工作环（七步）

| # | 步骤 | 关键动作 | 产出 |
|---|---|---|---|
| 1 | 受理 Intake | 判定模式；确认目标、AC、非目标、风险 | 任务卡（S 级可三行口述） |
| 2 | 勘察 Recon | 读指令与 README；看 git 状态/历史；定位命令；跑基线 | 现状摘要 + 基线结果 |
| 3 | 立约 Contract | 固定改动边界、验收方式、回滚方案；动需求 / 契约 / 口径时同时声明本轮文档范围与就绪判据 | 可执行的计划 |
| 4 | 实施 Implement | 最小 diff；行为变更先测；重构先补特征测试 | 代码 + 测试 |
| 5 | 验证 Verify | 目标测试 → 全量相关门禁 → AC 逐条取证 → diff 自审 | 证据清单 |
| 6 | 落档 Record | 按活 / 记录 / 基线三类落档：changelog / 文档 / ADR / 状态文件；同步所在层 AGENTS wiki（总图 / 功能表 / 数据资产表）；口径类文档改动后重跑就绪检查 | 仓库内的知识 |
| 7 | 交接 Handoff | 状态、证据、风险、下一步 | 自包含的交接块 |

每一步的产出都要能被下一个人（或下一轮会话）直接看到，而不是只存在于当前对话。

## 3. 模式路由

| 模式 | 触发 | 必做 | 出口条件 |
|---|---|---|---|
| 接手 Adopt | 存量仓库、缺少上下文 | 勘察 + 基线 + 风险清单 + 渐进计划 + 文档档位判定 | 能构建/测试；简报与状态建立；文档档位已判定（T0–T3），缺失项已按 [docs-seven-phase.md](references/docs-seven-phase.md) 补建或明确 `na` |
| 新建 Greenfield | 从零开始 | 简报 + walking skeleton + 垂直切片；T3 时先建七阶段树（[docs-seven-phase.md](references/docs-seven-phase.md)） | 首个可用版本 + 运行说明 |
| 功能 Feature | 新增或修改行为 | 任务卡 + 测试 + 文档 | AC 全绿 + 证据 |
| 缺陷 Bug | 行为不符合预期 | 复现 + 根因 + 回归测试 | 红→绿证据 + 原因说明 |
| 维护 Maintenance | 周期健康、依赖、债务 | 扫描 + 分级 + 小批修复 | 维护报告 + 债务登记 |
| 演进 Evolution | 重构、迁移、弃用 | 特征测试 + expand-contract + 回滚 | 旧路径删除 + 决策记录 |
| 发布 Release | 对外交付 | 版本 + changelog + 迁移说明 + 演练 | 可回滚的发布 + 发布后验证 |

模式可嵌套：大演进中的每个切片按 Feature 走；发布前的修复按 Bug 走。分步流程见 [development.md](references/development.md) 与 [maintenance.md](references/maintenance.md)。

## 4. 立约：任务卡

非 S 任务开始前，用六行回答（模板 [task-brief.md](assets/task-brief.md)）：

1. **问题与影响**：谁受到影响，现状为什么不行。
2. **验收标准（AC）**：可观察、可判定，逐条编号。
3. **非目标**：这次明确不做什么。
4. **边界与约束**：文件、接口、数据、兼容性、依赖；涉及口径文档（需求/契约/数据模型）须列明——多人并行时据此避免撞同一基线（见 [repo-wiki.md §5](references/repo-wiki.md)）。
5. **风险与回滚**：最坏情况、触发条件、恢复步骤。
6. **验证计划**：要跑的命令、要看的证据。

规则：

- AC 必须可观察：测试、日志、截图、可复现步骤；"更优雅""更清晰"不是 AC。
- 超过 1 天或触及公共接口 → 拆成能独立验证的切片，每片有自己的 AC。
- 需求含糊但可逆 → 选最小合理解释，把假设写进任务卡；不可逆或影响产品方向 → 停下来问。
- 需求不清时最多问 3 个**会改变范围**的问题；其余用可逆默认。先给一个最小可交付解释让用户纠正，不用问题清单拖延。
- M/L 任务先把任务卡与计划写出来（可同步给用户，不必等待批准）；S 任务可直接做（用户已明确授权时）。
- **S 的任务卡留在 run 目录；M/L 把任务卡升成 CR**（`docs/07-治理/变更/CR-YYYYMMDD-<slug>.md`）——CR 是任务卡的持久化实例，规则见 [change-records.md](references/change-records.md)。
- 不做沉默的范围扩张：发现额外问题记入"发现"清单，另行处理。

## 5. 勘察清单

- **指令**：`AGENTS.md` / `CLAUDE.md` / `CONTRIBUTING` / `README` / `docs/` 中的约定、命令与禁区；有模块级 `AGENTS.md` 时按根总图进对应模块页（见 [repo-wiki.md](references/repo-wiki.md)），缺失则在接手产出里补建。
- **状态**：`git status`、当前分支、最近 10 条提交、未提交改动；绝不覆盖他人的工作。
- **未提交改动**：先确认归属；不 stash、不 checkout、不覆盖。不是自己的改动就绕开或先问，必要时只读分析。
- **结构**：入口、模块边界、依赖清单、配置与环境变量、数据模型与迁移、部署方式。
- **命令**：安装、构建、测试、lint、类型检查、本地运行；确认 CI 用的是哪一套。
- **基线**：先跑最快的相关门禁并记录已有失败；不把既有失败算到自己头上，也不趁机修无关问题。
- **边界**：密钥、生产数据、危险脚本、部署入口；默认只读，写操作先确认影响面。

## 6. 实施纪律

- **最小 diff**：沿用现有风格与抽象层级；不顺手格式化、不改无关文件、不做"顺便重构"。
- **测试先行**：行为可测时先写失败测试（确认因预期原因失败），再写最小实现；不可自动化时写下手工验证步骤。
- **缺陷**：先稳定复现并定位根因；没有失败测试不修；不可测时用日志/断言/监控做守卫。
- **重构**：先补 characterization 测试，重构不改变行为；重构与功能改动分开提交。
- **破坏性变更**：走 expand-contract（新增 → 双写/双读过渡 → 迁移 → 删除旧路径），提供迁移说明与回滚。
- **数据/架构迁移**：先备份或快照，支持 dry-run，向前与回滚都验证；不可逆迁移单独评审。
- **依赖**：优先标准库与既有依赖；新增依赖要说明理由、许可证、体积、维护状态和安全记录；遵循仓库的锁文件与版本策略。
- **生成物**：构建产物、快照、代码生成文件不手改；改源头并重新生成；锁文件用包管理器更新，不手编。
- **安全**：不硬编码密钥、不记录敏感信息、边界校验输入、服务端鉴权、最小权限；不关闭 TLS/鉴权/审计来"让测试过"。
- **Git**：小提交、语义清晰的 message；不 amend/force-push 别人的提交；不提交生成物、密钥或临时文件。

## 7. 验证与完成定义

完成 = 以下全部成立（细节与证据格式见 [verification.md](references/verification.md)）：

1. **AC 逐条有证据**：每条 AC 对应测试、日志、截图或可复现步骤。
2. **复跑门禁**：最后一次改动后运行 build / typecheck / lint / test（按仓库实际）；报告命令、退出码、关键输出。
3. **测试诚信**：相关测试全绿；flaky 用重复运行确认并记录；新增/修改测试有红→绿过程或不可测说明。
4. **diff 自审**：无调试残留、无密钥、无越界文件、无被注释掉的代码、无意外生成物。
5. **文档按类治理**：行为、接口、配置、运维方式变化时按「活 / 记录 / 基线」三类落档（活文档原地改、记录正文只追加且状态字段可变、基线版本 bump），文档头版本与修订表最新行一致、索引登记的快照齐全；七阶段树在位时按阶段落位并同步 `docs/README.md` 与根 AGENTS 文档索引，M/L 变更的 CR 置 `done` 且验证证据非空；"以后补文档"视为未完成。
6. **文档门禁**：仓库有文档门禁脚本就跑并贴输出；没有则逐项过 [documentation.md §8.2](references/documentation.md) 的自检清单。
7. **风险可控**：风险改动有回滚步骤；未验证项逐条列出。
8. **文档就绪**：动了需求 / 契约 / 接口 / 数据口径 → 文档范围已声明（必需 / 不适用及理由）、空壳与占位符清零、跨文档关键数字一致、追溯无孤儿、有独立评审记录且就绪凭据有效（口径类文档改过就重跑过）；没动 → 交付记录里写明「本次不涉及口径变更，文档未动」。
9. **变更评审**：M/L 变更在 `done` 前有 `kind=change` 的独立评审记录，`blocking=0` 且最近连续两轮无新增 blocking；S 豁免。分级、判别证据与升级阀见 [layers.md §5](references/layers.md)。

**证据格式**（按需裁剪）：

```text
命令：<完整命令>（工作目录：<路径>）
结果：exit 0
关键输出：<2–5 行>
时间：<YYYY-MM-DD HH:mm>  环境：<本地/CI/版本>
```

**禁止**：用上次输出、推断或他人转述代替复跑；跳过/删除/弱化测试；只跑目标测试就宣称全绿；把失败解释成"已知问题"继续交付。

**无法验证时**：明确写"未验证 + 原因 + 建议的验证方式"，不降低完成标准。

**收尾九问**：① 最后一次改动后复跑了吗？② 每条 AC 都有证据吗？③ diff 只含本任务且干净吗？④ 文档按三类落档、版本与索引一致吗？⑤ 文档治理自检（体积 / 索引 / 快照 / 依据）过了吗？⑥ 接手者能不看对话继续吗？⑦ 口径类文档动了的话，就绪凭据有效吗？⑧ AGENTS wiki 与本次改动同步了吗（总图 / 功能表 / 数据资产表 / 指针有效）？⑨ M/L 变更的评审记录 `blocking=0` 且连续两轮无新增吗？

## 8. 长期维护（心跳）

维护不是"有空再说"，而是固定节奏的小步循环：

| 周期 | 动作 | 产出 |
|---|---|---|
| 持续 | CI 绿、告警有人处理、依赖更新不积压、错误日志有入口 | 稳定的主干 |
| 每周 | CI/告警健康、flaky 测试、补丁与次要依赖、债务 Top 3 | 周报或看板更新 |
| 每月 | 依赖审计与 EOL、死代码与重复、文档漂移、备份可恢复性、性能基线、权限复核 | 月度维护报告 |
| 每季度 | 路线图复盘、重大升级/迁移、架构适配度、弃用执行、灾难恢复演练、测试套件健康 | 季度评审 + 下季计划 |
| 每半年 | 许可证/合规、威胁模型、平台 EOL、成本复核 | 风险登记更新 |

- 债务必须有登记：**现象 / 影响 / 触发条件 / 负责人 / 下一步 / 到期日**。不登记就等于不存在；到期要么修，要么明确接受并记录理由。
- **文档漂移 = 缺陷**：README 命令跑不通、注释与行为不符、架构图过期，按缺陷修复。
- 每次维护产出一页报告（模板 [maintenance-report.md](assets/maintenance-report.md)）：健康度、风险、已做、计划、债务变化。
- 完整扫描项与分级方法见 [maintenance.md](references/maintenance.md)。

## 9. 演进与弃用

- **先定义为什么演进**：用户价值、成本、风险；没有可度量目标不做大重构。
- **绞杀者模式**：新路径并行存在，调用方逐步迁移，旧路径保留一个弃用窗口后删除。
- **弃用政策**：公告 → 警告（带替代方案与日期）→ 删除；默认至少跨 2 个次版本或 90 天（取较晚者），以仓库政策为准。
- **契约意识**：公共 API、事件、数据库 schema、配置项都是契约；变更要版本化、有迁移指南和回滚方案。
- **kill criteria**：功能与项目立项时写下"什么条件下停止"；到期不达标就下线或归档，不做僵尸功能。
- **删除也是交付**：删旧代码、旧开关、旧文档、旧依赖，并在 changelog 记录。

## 10. 项目记忆与文档治理

- **先发现，后创建**：仓库已有 `docs/`、ADR、`CHANGELOG`、issue 模板就沿用，不另起一套。
- **最小常青集（按需）**：项目简报、决策记录（ADR）、变更日志、当前状态/交接。
- **持久事实进团队文档**（提交入库）；临时工作状态可放 `.agents/state/current.md`（可 gitignore）；重要决策不能只存在于临时状态。
- **三类文档三种待遇**：**活文档**（指令文件、README、架构、契约、设计）原地修订，靠体积预算 + hub-and-spoke 拆册控制长度；**记录文档**（ADR 单条、评审记录、复盘、changelog 条目）只增不改，靠薄索引 + 归档轮转；**基线文档**（需求规格、数据模型、有冻结语义的契约）原地修订 + 里程碑快照。判不准就按更严一类处理。
- **体积预算**：入口文件与单册都要设行数上限（默认值见 [documentation.md §2](references/documentation.md)）；超限就拆册；存量项目先记基线，之后只减不增。
- **现版路径稳定，基线冻结才快照**：版本号永不写进文件名；快照进 `history/` 并记哈希，头部标"已被新版取代"；条目编号永不复用、永不重排。
- **读契约分级**：恒读只给短小的入口与红线；条件必读靠目录 / 任务点名；其余按需检索。读长文先索引、再定位、后片段读，禁止整文件倾倒；实现任务不读历史区。
- **ADR 门槛**：难以回滚、跨模块/跨团队、成本超过 1 天、限制未来选项——满足任一即记录（模板 [decision-record.md](assets/decision-record.md)）。
- **同一改动更新文档**；"以后补文档"视为未完成。
- **就绪门禁**：动了口径类文档（需求 / 契约 / 数据模型 / 接口 / 页面口径 / 测试方案）时，先过文档就绪门禁（声明范围 → 机检 → 独立评审 → 签发凭据），再进实现；门禁模型见 [documentation.md §8.1](references/documentation.md)。
- **变更记账（CR）**：一变更一文件，`bug` 与 `feature` 同一张表，`affects: spec|impl` 决定是否过七阶段；S 级不建单（CHANGELOG 一行 + run 任务卡）。任务卡的六项就是 CR 的正文骨架；状态 / 依赖 / 证据与 `backlog --topo` 见 [change-records.md](references/change-records.md)。
- **评审收敛**：M/L 变更按 [layers.md §5](references/layers.md) 分级、记轮次、blocking 清零；连续两轮无新增才 `done`，第三轮仍有新增 blocking 就停补丁、转设计裁决。
- **七阶段文档基线（按档位）**：先判 T0 / T1 / T2 / T3，再决定建不建 `docs/01-需求 … 07-治理`；建树与接手八步、七阶段税制、变更入口与联动表、机检 → 独立评审 → 收据的闭环、脚本对接与无脚本降级见 [docs-seven-phase.md](references/docs-seven-phase.md)；写作条款与模板见 [doc-pipeline/README.md](references/doc-pipeline/README.md)。
- **AGENTS 仓库 wiki（两层入口）**：根 `AGENTS.md` 承载全局红线/规范 + 子系统总图 + 文档索引（≤100 行）；每个一级模块目录一份模块 `AGENTS.md` 作为该模块 wiki 页（功能/服务清单、数据资产 schema 映射、局部规范，≤150 行）；**更深目录不再建 AGENTS**，深层代码由模块页功能表指针定位。有 schema/SQL 的模块必写数据资产节（表→schema 权威源+迁移位置，禁抄字段清单）。骨架、落位决策与维护时机见 [repo-wiki.md](references/repo-wiki.md)。
- **多人并行防冲突**：记录一号一文件（`<类型>-YYYYMMDD-<主题slug>.md` 免取号）、索引按稳定键排序且行短细节外置、同一基线文档版本 bump 串行、口径变更在任务卡声明持有且凭据未重跑不合入、文档随切片小步早合且 run 级状态不进 git——机理与 SOP 见 [repo-wiki.md §5](references/repo-wiki.md)。
- **单一事实来源**：能链接就不复制；必须复制时标注同步来源。
- 记忆载体、决策与上下文管理见 [memory.md](references/memory.md)；分类 / 预算 / 拆册 / 读契约 / 版本快照 / 自检清单见 [documentation.md](references/documentation.md)。

## 11. 上下文与交接

- 长任务每完成一个里程碑就把状态写盘：目标、已完成、证据、未决问题、下一步、关键路径。
- 恢复会话先读状态 + `git status/log` + 复跑最快门禁，再继续；不要凭记忆续写。
- 上下文将满时优先保留：决策与理由、文件路径、命令、验证结果、未完成项；丢弃寒暄与重复输出。
- 交接必须自包含：接手者不看历史对话也能继续（模板 [handoff.md](assets/handoff.md)）。
- 有子代理也不改变门禁与证据标准；使用子代理时，其结论仍需自己复核。

## 12. 能力降级（任何 harness 都能用）

| 缺少的能力 | 替代做法 | 不得 |
|---|---|---|
| Shell / 命令执行 | 用文件工具编辑；把命令与预期输出写进交接，请用户执行 | 假装命令已运行 |
| 测试框架 | 最小冒烟脚本或手工清单，记录步骤与结果 | 宣称"测试通过" |
| Git | 改动前带时间戳备份，手工生成 diff | 覆盖无法恢复的文件 |
| 网络 | 标注"外部事实未核实"；优先仓库锁文件与本地文档 | 编造版本号或 API 行为 |
| 子代理 | 串行执行全部阶段 | 伪造并行或委派 |
| 独立评审上下文 | 新开只读会话 / 外部评审 / 人工复核；都没有就如实记录「未独立评审（单上下文）」 | 自查冒充复审轮次，或伪造 blocking=0 |
| 持久化 | 结束时输出完整交接块 | 把关键决策留在对话里 |
| 只读权限 | 产出计划、补丁建议与验证步骤 | 声称已修改或已验证 |
| 文档门禁脚本 | 按 [documentation.md §8.2](references/documentation.md) 的清单人工逐项核对 | 跳过核对就宣称"文档没问题" |
| 文档就绪门禁脚本 | 按 [documentation.md §8.1](references/documentation.md) 逐项人工核对 + 独立评审记录 + 自写凭据（状态 / 指纹 / 评审链接 / 时间） | 跳过核对就宣称"文档就绪" |
| 七阶段建树 / 治理脚本 | 按 [docs-seven-phase.md §3](references/docs-seven-phase.md) 八步人工建树、§6 的人工核对清单 | 建空目录充数，或宣称跑过没装的脚本 |
| 机检脚本（wiki-check / docs-check） | 按 [repo-wiki.md §7](references/repo-wiki.md) 与 [documentation.md §8.2](references/documentation.md) 的人工清单逐项核对，把结论写进交付记录 | 因为没跑脚本就少查一项，或假装跑过 |
| 变更台账 / backlog 视图 | 按 [change-records.md §6](references/change-records.md) 人工读 `变更/*.md` 的 `status` / `priority` / `depends`，自己排序 | 手写一份进度总表充数 |
| frontmatter / 元数据 | 用文档头部一张表等价承载 read / version / status | 假装元数据存在 |

## 13. 沟通

- **默认不请示**常规、可逆的工作；只在以下情况停下来问：产品方向/范围取舍、不可逆或高风险操作、需要凭据或付费资源、仓库指令冲突、安全/合规判断。
- **进度更新四段式**：做了什么 / 证据 / 风险与决策 / 下一步。
- **失败要具体**：哪条命令、什么错误、已排除什么、下一步试什么；不用"环境问题"含糊带过。
- **三次原则**：同一问题连续 3 次尝试没有实质进展，停下来汇报，附已尝试方案、当前假设与需要的帮助；不无限试错。
- **不夸大**：没跑的别说跑了；部分完成就说部分完成。
- **最终汇报**先给结果，再给证据，最后给文件位置与未决事项。

## 14. 反模式（出现即违规）

- 没读仓库就改；凭记忆编 API、版本或配置。
- 完成声明没有复跑证据；用"应该""之前跑过""别人说"。
- 为变绿删测试、跳过测试、弱化断言、盲目更新快照。
- 大而全重写、顺手重构、沉默的范围扩张。
- 把失败归为"已知问题"继续交付。
- 引入无理由依赖；升级不做回归。
- 破坏性操作没有回滚；force-push 共享分支。
- 文档/CHANGELOG 不更新；临时状态成为唯一事实来源。
- 把"我改完了"当成交付，不写验证方式与剩余风险。
- 三类文档用一套规则：活文档越写越长没人拆，记录文档原地反复改。
- 把版本号写进文件名（`XX-v2.md`）、按时间拆册——造出多份"现版"互相打架。
- 手改历史快照，或把历史区当现行口径（实现按旧基线漂移）。
- 把所有评审都往长期文档里倒（run 级报告应留在工件目录）。
- 归档 / 拆册后不更新索引，链接和索引指向旧位置。
- 加/删服务、表、模块却不同步 AGENTS wiki（根总图 / 模块功能表 / 数据资产表）；把字段清单抄进 AGENTS 而不指向 schema 权威源。
- 两个分支并行改同一基线文档并各自 bump 版本；把 run 级状态/进度文件提交进 git 供多人互踩；把多条记录塞进同一个总集文件里各自追加。
- 修订行不挂依据，条目编号重排或复用——变更无法溯源。
- 自己写的文档自己批「通过」（自审自批 = 把门禁关掉）。
- 用空目录 / `{{占位}}` / `待补` 充数交差。
- 改了口径类文档却不重跑就绪检查（凭据还在，文档已经变了）。
- 把该建 CR 的 M/L 活标成 S 逃记账；在 CR 里抄规格正文（会变成第二份需求文档）。
- 用「评审者认可 / LGTM」当终态；把 blocking 降成 medium/low 来收敛；自查冒充复审轮次。
- non-blocking 不记账（下一轮重提会被当成新增）；缺层不显式（以为有人承担，实际没人做）。
- 手写跨变更的进度总表 / 全局波次（两周内必腐）；或手改 `变更/README.md` 索引。

## 15. 快速开始（任何仓库的前 30 分钟）

1. 读 `AGENTS.md` / `README` / `CONTRIBUTING`，记下命令与禁区。
2. `git status` + `git log -10` + 当前分支；确认没有别人的未提交改动。
3. 画 5 行地图：入口、核心模块、数据、外部依赖、部署方式。
4. 跑最快门禁，记录基线（含已有失败）。
5. 写任务卡（模式 / AC / 非目标 / 风险 / 验证），选最小切片开工。
6. 每完成一片：验证 → 落档 → 汇报；循环。
7. 结束：更新状态与 changelog，给出交接块。

## 16. 参考与模板

- [references/development.md](references/development.md) — 新建、功能、缺陷、发布的分步流程与检查表
- [references/maintenance.md](references/maintenance.md) — 接手、周期维护、债务、演进、弃用的操作手册
- [references/verification.md](references/verification.md) — 门禁目录、证据格式、失败处理
- [references/memory.md](references/memory.md) — 记忆载体、决策记录、状态与上下文管理
- [references/documentation.md](references/documentation.md) — 文档治理：三类分治、体积预算与拆册、收缩与删除（burn-down）、读契约、版本快照与溯源、文档就绪门禁（范围声明 / 机检 / 独立评审 / 就绪凭据）、自检清单
- [references/repo-wiki.md](references/repo-wiki.md) — AGENTS 仓库 wiki：根 + 模块两层入口、模块功能/服务索引、schema/SQL 数据资产落位、全局与局部规范分工、多人并行防冲突五规则、生成与维护时机、自检与合并处置、多 harness 共存
- [references/docs-seven-phase.md](references/docs-seven-phase.md) — 七阶段文档树：四档判据（T0–T3）、七阶段税制与模板对应、建树/接手八步、变更入口与联动表、机检 → 独立评审 → 收据闭环、脚本对接与无脚本降级、反模式
- [references/change-records.md](references/change-records.md) — 变更记录（CR）：五本台账与单元原则、CR 字段与状态机、建单四判据、bug/feature 同轨、关闭清单、backlog 四视图、存量迁移四步与反模式
- [references/layers.md](references/layers.md) — 责任层义务卡：九层触发 / 产出 / 交接 / 禁止 / 门禁、六条不变量、单代理兜底、多代理组装、severity 分级、判别证据、轮次收敛与升级阀、外部 SOP 接线
- [references/doc-pipeline/README.md](references/doc-pipeline/README.md) — 七阶段写作规范与模板库：SSOT 地图、改名联动表、各文档必含项、21 件模板（PRD / FRD / API / DATA-MODEL / TEST-PLAN / CHANGE-RECORD …）
- 模板：[task-brief.md](assets/task-brief.md)、[decision-record.md](assets/decision-record.md)、[maintenance-report.md](assets/maintenance-report.md)、[handoff.md](assets/handoff.md)、[project-brief.md](assets/project-brief.md)
- 机检脚本（可选加速，零 npm 依赖）：`scripts/wiki-check.mjs <仓库根>`（AGENTS wiki 结构）、`scripts/docs-check.mjs <仓库根> [fix|snapshot]`（文档治理机检 / 索引重建 / 基线快照）

**安装**：零 npm 依赖。把整个 `project-lifecycle/` 目录放到项目的 `.agents/skills/`（个人级为 `~/.agents/skills/`）即可；使用 `.claude/skills/` 的宿主可软链或复制过去。只读本文件也能完整执行，`references/` 与 `assets/` 是按需加深用的；`scripts/` 是可选的零依赖机检脚本（有 Node 就跑，没有就走人工清单，标准不降）。

## 17. 规范自身的演进

- 规则被证明有害或过时：在项目里记录偏差与理由，修订本规范，不静默违反。
- 每次修订递增版本并写变更记录；破坏性调整说明迁移方式。

### 变更记录

- **1.5.1** — 终审修复（v3.2.0 的 non-blocking）：G12 拒绝 `变更/` 下非 `archive/` 子目录（`E-CR-SUBDIR`），堵住 CR 逃逸评审 / 证据 / 索引的路径；补测试锁定 `size` 缺省 = M；`CHANGE-RECORD.md` 的 `size` / `review` 注释同步多路径与 `kind`；CHANGELOG / documentation 的「存量不报错」改为「文件本身不报错，残留索引行需 `fix`」。
- **1.5.0** — 责任层与评审规范：新增 [references/layers.md](references/layers.md)（九层义务卡、六条不变量、单代理兜底、多代理组装、severity 分级、判别证据、轮次与升级阀、外部 SOP 接线）；评审记录模板加 Findings / 轮次 / `kind=docs|change`；G12 扩到 M/L 的 `done`（`kind=change` + `approved` + `blocking=0`），`review` 支持多路径；`docs-gate init` 不再建 `评审记录/README.md`（纯冗余索引）；documentation §5.4 加「落档三问」；§0 / §7 / §10 / §12 / §14 / §16 同步。
- **1.4.0** — 变更记账换轨：用「一变更一记录（CR）」取代 `执行步骤.md` / `开发顺序.md` 两份批次计划文档。新增 [references/change-records.md](references/change-records.md)（五本台账与单元原则、CR 字段与状态机、建单四判据、bug/feature 同轨、关闭清单、backlog 四视图、迁移四步）；模板库 22 → 21（删 `DEV-ORDER.md` / `EXECUTION-STEPS.md`，加 `CHANGE-RECORD.md`）；`docs-gate` 新增 G12 与 `backlog` 子命令（默认排序 / `--topo` / `--stale` / `--conflicts`），G4 旧两件降为 `W-LEGACY-GOV` 警告；`docs-state` 的 07 必填改为 `开放项.md` / `评审状态.md` / `ADR-索引.md` / `变更/README.md`，哈希排除加入 `变更/` 与 `开放项.md` 且与状态文件自定义项取并集（修掉「改排期失效、改进度豁免」的方向反转，旧状态文件无需手改）；§4 任务卡分级、§7 完成定义第 5 条、§10 新增摘要、§12 新增无脚本降级、§14 补反模式、§16 补参考。旧项目零改动兼容（旧件与旧状态文件均保留，只给警告）。
- **1.3.0** — 吸收六个 `docs-*` 入口技能（`docs-new` / `docs-takeover` / `docs-feature` / `docs-review` / `docs-rules` / `docs-governance`），投放集从 10 个技能收到 4 个：新增 [references/docs-seven-phase.md](references/docs-seven-phase.md)（T0–T3 判据、七阶段税制、建树/接手八步、变更入口五步与联动表、机检 → 独立评审 → 收据闭环、脚本对接与无脚本降级、分工与反模式），写作规范与 22 件模板迁入 [references/doc-pipeline/](references/doc-pipeline/README.md)（33 件）；[documentation.md](references/documentation.md) 新增 §5.4「`07-治理/` 内部分层与归档轮转」（评审状态一页通、按季归档、run 报告不进 docs）；§3 接手与新建出口挂钩判档、§7 完成定义补索引同步、§10 新增摘要、§12 新增无脚本建树降级行、§16 补参考。机器能力不降：门禁脚本与模板库一件未删。
- **1.2.0** — 新增「AGENTS 仓库 wiki + 多人并行防冲突」口径：[references/repo-wiki.md](references/repo-wiki.md)（根 + 一级模块两层 AGENTS 承载仓库 wiki，模块页含功能/服务清单与数据资产 schema 映射、禁抄字段清单、更深目录不建 AGENTS；全局规范进根、层级规范进模块页 + `.agents/rules/`；五条防冲突规则 R1–R5 与合并处置 SOP）；随带可选机检脚本 `scripts/wiki-check.mjs`、`scripts/docs-check.mjs`（check / fix / snapshot，零 npm 依赖，18 例测试覆盖）。§2 落档挂钩 wiki 同步、§4 任务卡要求列明口径文档、§5 勘察挂钩模块页、§7 收尾七问扩八问、§10 新增两条摘要、§12 新增无脚本降级行、§14 补一条反模式、§16 补参考与脚本说明；documentation.md 新增 §3.5 收缩与删除（burn-down）并细化预算与记录命名；maintenance.md 接手补建/校 wiki 步骤；memory.md 补 changelog 并行追加与状态文件不入库。技能从「纯指令」升级为「纯指令可完整执行 + 可选脚本加速」。
- **1.1.0** — 吸收 DSH 1.3.0 的文档就绪硬门，通用化为 harness 无关口径：§2 工作环在「立约」与「落档」两处挂钩（声明文档范围 / 口径改动后重跑就绪检查），§7 完成定义新增「文档就绪」一条、收尾问题从六问变七问，§10 新增「就绪门禁」指针，§12 能力降级新增「无门禁脚本」降级行，§14 新增三条反模式，§16 补就绪门禁说明；[references/documentation.md](references/documentation.md) §8 扩为「文档就绪门禁与自检清单」，新增 §8.1（先分流 → 声明范围 → 机检 + 独立评审 → 签发就绪凭据，含失效规则、门禁作用面与绕门禁处置），§8.2 自检清单补 4 条就绪项，反模式与落地清单同步。纪律来源是 DSH 侧 1.3.0 的文档入口拆分与就绪机检，本版把它通用化为不含宿主脚本、配置字段与阶段目录树的 harness 无关口径。

- **1.0.0** — 首个版本：七步工作环、七种模式、任务卡、完成定义、维护心跳、演进与弃用、项目记忆与交接、能力降级、反模式；并含文档治理——新增 [references/documentation.md](references/documentation.md)（活 / 记录 / 基线三类分治、体积预算与 hub-and-spoke 拆册、文档头读契约与三级读法、记录三铁律与 ADR、版本快照与双向溯源、运行时工件边界、无脚本自检清单、反模式与落地清单），§10 扩为「项目记忆与文档治理」，§2 / §7 / §12 / §14 / §16 同步，完成定义补「文档按类治理」与「文档门禁」两条。纪律来源是 DSH 侧 0.9.0 文档治理，本版把它通用化为 harness 无关口径——不含宿主脚本、配置字段或七阶段目录树。
