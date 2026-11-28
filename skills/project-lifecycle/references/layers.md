# 责任层：义务卡与评审规范

> 本文只回答两件事：**一次变更里有哪些义务、每项义务最少要交出什么**；**评审怎么分级、改到什么时候停**。编排（谁做、何时、串行还是并行）归宿主与 SOP；角色名由你起，本文只认义务。
>
> 任务卡与 AC 见 [SKILL.md §4](../SKILL.md)；变更记账见 [change-records.md](change-records.md)；七阶段门禁见 [docs-seven-phase.md](docs-seven-phase.md)；证据格式见 [verification.md](verification.md)。

## 0. 层集与默认顺序

**层是义务包，不是流水线阶段。** 层可以合并、拆开、缺省；缺省必须显式（在 CR / ADR 或项目 `AGENTS.md` 写「本项目不设 X 层，由 Y 承担」），门禁发现义务无人承担时按缺失处理，不默认通过。

| 层 | 激活条件 | 一句话义务 | 核心产物 |
|---|---|---|---|
| 需求 | 新需求 / 口径变更 | 把模糊输入变成可判定 AC 与范围 | PRD / FRD、AC、非目标、开放问题 |
| 决策 | 立项 / 进 `approved` / 要放宽底线 | 冻结 AC、定优先级、写 ADR | 冻结 AC+范围、ADR、CR 状态 |
| 规划 | M/L 开工前 | 影响面、依赖顺序、文件所有权 | 影响面清单、DAG、所有权声明 |
| 执行 | `doing` | 最小 diff + 红先测试 | 代码 / 文档 + 红绿证据 |
| 测试 | 声称 `done` 前 | AC 逐条判定 + 复跑门禁 | AC 证据、exit code、flaky 说明 |
| 审查 | `approved` 前（spec）/ `done` 前（M/L） | 分级 findings、轮次、blocking 判定 | 评审记录 |
| 治理 | 状态 / 收据 / 升级 / 裁决 | 收据、状态、裁决记录、归档 | `docs-state`、`评审状态`、ADR |
| 交付（可选） | 发布 / 部署 | 版本、迁移、回滚、发布后验证 | CHANGELOG、迁移说明、回滚步骤 |
| 维护（可选） | 线上事件 / 周期维护 / 债务 | 维护报告、债务登记、漂移修复 | 维护报告、债务台账 |

**不知道自己在哪层**：按「你现在在做什么」对照激活条件——写规格 = 需求；拍板 = 决策；拆任务 = 规划；写代码 / 文档 = 执行；验 AC = 测试；出 findings = 审查；状态 / 收据 / 裁决 = 治理。

**默认顺序只服务单代理兜底**：没有子代理 / SOP 时，主代理按 需求 → 决策 → 规划 → 执行 → 测试 → 审查 → 治理 逐项承担（交付 / 维护按项目激活）。有编排时，顺序、并行、谁做由你定——只要 §1 的不变量成立。

## 1. 不变量（任何组装都必须满足）

1. **作者 ≠ 审查者。** 同一变更的评审必须来自不同上下文；自查不算轮次，自审自批等于把门禁关掉。
2. **证据独立于声明。** 完成与 AC 由刚刚复跑的命令和 exit code 证明；推断、记忆、他人转述都不算。
3. **冻结显式。** 口径变更在实现前有 AC、范围与就绪收据；没有显式冻结就不算 `approved`。
4. **延期可见。** 不修的 finding 必须落 `开放项.md` 或 CR 并带 id；未记账的重复发现不算新增，不得靠「下次再说」消失。
5. **升级有出口。** 连续三轮新增 blocking，或同一处代码三次被指出，停止打补丁，转设计层 / 治理层裁决。
6. **落档不可推导。** 只记录决策、契约、证据、未决；索引、进度、分工、层分配一律派生或不落档。

违反任一不变量，门禁的「通过」不作数。

## 2. 九张义务卡

卡片只放指针，不复制规则正文；「必读」指向唯一正文源。

### 2.1 需求（规格作者）

- **激活**：新需求、口径变更、需求含糊到无法写 AC。
- **必读**：[SKILL.md §4](../SKILL.md)（任务卡六项）、[docs-seven-phase.md §4](docs-seven-phase.md)（变更入口）、[doc-pipeline/README.md §3.1–3.2](doc-pipeline/README.md)（PRD / FRD 必含项）。
- **产出**：PRD / FRD、可判定的 AC、非目标、开放问题（进 `开放项.md`，带 OP 编号）。
- **交接物**：候选规格 + AC + 开放问题 → 决策层。
- **禁止**：不写实现；不在 CR 里抄规格正文（CR 只放 `spec:` 指针）。
- **门禁**：`docs-ready check`（空壳 / 占位 / 跨文档数字）；G12 的 `spec` 指针存在。

### 2.2 决策（拍板）

- **激活**：立项、CR 进 `approved`、要放宽底线、需要 ADR。
- **必读**：[SKILL.md §4](../SKILL.md)、[change-records.md §2–4](change-records.md)（状态机 / 建单门槛）、[memory.md](memory.md)（ADR 门槛）。
- **产出**：冻结的 AC 与范围、优先级、ADR、CR 的 `status` / `priority` / `size`。
- **交接物**：冻结 AC + 范围 + CR → 规划层。
- **禁止**：不写实现；不给自己签字；口径变更未拿就绪收据不进 `approved`。
- **门禁**：`docs-ready check` / `approve --review`（`affects=spec`）；G12 字段与状态。

### 2.3 规划（影响面与所有权）

- **激活**：M/L 开工前、跨 2+ 模块、多人并行。
- **必读**：[docs-seven-phase.md §4](docs-seven-phase.md)（影响面与联动）、[repo-wiki.md §5](repo-wiki.md)（R1–R5 防冲突）、[change-records.md §2](change-records.md)（`depends` / `batch`）。
- **产出**：影响面清单、任务 DAG、文件所有权、`docsRead` 必读清单。
- **交接物**：任务单 + 所有权 + 必读清单 → 执行层。
- **禁止**：不越界改代码；不写跨变更的进度总表 / 全局波次。
- **门禁**：G11（`03-plan.json` 的 `docsRead`）；`backlog --topo` / `--conflicts`。

### 2.4 执行

- **激活**：CR / 任务卡进入 `doing`。
- **必读**：[SKILL.md §6](../SKILL.md)（实施纪律）、[development.md](development.md)（功能 / 缺陷 / 重构流程）、[change-records.md §4–5](change-records.md)（建单 / 关闭清单）。
- **产出**：最小 diff、红先测试、CR 的 `doing` 状态与证据。
- **交接物**：diff + 测试命令 + 红绿证据 → 测试层。
- **禁止**：不自审；不顺手重构；不删 / 跳过 / 弱化测试让门禁变绿。
- **门禁**：仓库自己的 test / build / lint；G12 的 `done` 证据。

### 2.5 测试（验证）

- **激活**：声称 `done` 前、AC 验收、回归。
- **必读**：[verification.md](verification.md)（证据格式 / 失败处理）、[SKILL.md §7](../SKILL.md)（完成定义）、[documentation.md §8.2](documentation.md)（文档自检）。
- **产出**：AC 逐条证据、复跑命令与 exit code、flaky 说明、判别测试的红绿记录。
- **交接物**：证据包 + 门禁输出 → 审查层。
- **禁止**：不用推断 / 转述代替复跑；不把既有失败算到自己头上；不把失败解释成「已知问题」继续交付。
- **门禁**：真实 exit code；`docs-gate check` / `docs-ready check`。

### 2.6 审查

- **激活**：`affects=spec` 进 `approved` 前；M/L 变更 `done` 前。
- **必读**：本文 §5、[REVIEW-RECORD.md](doc-pipeline/templates/REVIEW-RECORD.md)、CR 的 AC / `spec` 指针与测试证据。
- **产出**：分级 findings、轮次表、`blocking` 计数、评审记录。
- **交接物**：评审记录 + 未决 blocking → 执行层（修）或治理层（升级 / 裁决）。
- **禁止**：不改代码；不与执行者同上下文；不用「评审者认可 / LGTM」当终态。
- **门禁**：G12（`kind`、`approved`、`blocking=0`）；**机检只查结构，不查轮次真实性**。

### 2.7 治理

- **激活**：状态翻转、收据、升级阀触发、放宽请求、归档。
- **必读**：[docs-seven-phase.md §5–6](docs-seven-phase.md)（机检 → 评审 → 收据）、[documentation.md §5.4](documentation.md)（07 分层与归档）、[change-records.md §5](change-records.md)（关闭清单）。
- **产出**：就绪收据、状态文件、裁决记录（ADR）、归档轮转。
- **交接物**：裁决 / 放宽结论 → 决策层；状态 → 所有层。
- **禁止**：裁决时不得由当事方担任；不得放宽「blocking 清零 + 判别证据」两条底线（放宽必须 ADR）。
- **门禁**：`docs-ready check` / `approve`；G4 / G6 / G12；`docs-gate fix`。

### 2.8 交付（可选）

- **激活**：项目有发布 / 部署义务。
- **必读**：[SKILL.md §3](../SKILL.md)（发布模式）、[doc-pipeline/templates/DEPLOYMENT.md](doc-pipeline/templates/DEPLOYMENT.md)。
- **产出**：版本号、CHANGELOG、迁移说明、回滚步骤、发布后验证。
- **交接物**：发布证据 + 已知风险 → 维护层。
- **禁止**：无回滚不发布；不关闭鉴权 / 审计 / TLS 来让发布通过。
- **门禁**：项目发布门禁与演练记录；CHANGELOG 与版本三处一致（G7）。

### 2.9 维护（可选）

- **激活**：线上事件、周期维护、技术债、文档漂移。
- **必读**：[SKILL.md §8](../SKILL.md)（维护心跳）、[maintenance.md](maintenance.md)（扫描项与分级）。
- **产出**：维护报告、债务登记（现象 / 影响 / 触发条件 / owner / 下一步 / 到期）。
- **交接物**：债务与风险 → 决策层（进入 backlog 或 ADR）。
- **禁止**：不登记就当债务不存在；不把文档漂移当正常；不无限期「下季度再修」。
- **门禁**：维护报告模板 / `HEALTH.md`；债务到期复核。

## 3. 单代理兜底

没有子代理、没有 SOP 时，主代理承担全部义务。

- **按 §0 默认顺序推进**；交付 / 维护只在项目有对应义务时激活。
- **合并允许，但要显式**：需求 + 决策同一人 → 在 CR / ADR 写「作者即拍板者」；执行 + 测试同一人 → 必须有红先证据。
- **硬分离不可合并**：执行与审查必须不同上下文。拿不到第二个上下文时，评审记录写 `未独立评审（单上下文）`，门禁仍可过——不伪造轮次，也不把单代理项目卡死。
- **不确定下一步时自问**：现在有没有未冻结的 AC？有没有未评审的 M/L？有没有未记账的延期项？三项任一为是，先处理它。

## 4. 多代理 / 多 harness 组装

- **角色名随意，映射到义务**。你叫 PM、planner、dev、QA、reviewer 都行；关键是它承担 §2 的哪张卡。
- **派单只传指针**：任务卡必读列加该层卡片路径（一行），子代理只读自己的卡 + 交接物，不需要读整份技能。
- **缺层要显式**：某个义务没人承担时，门禁报「未承担」，不得默认通过；要在 CR / ADR 或项目 `AGENTS.md` 写明由谁兼。
- **SOP / harness 只做编排**：谁、何时、串行 / 并行、几个评审者由你定；规则正文仍在本文与各 reference，不复制进 SOP。
- **外部可加严，不可放宽**：更多评审者、更严 blocking 集、更高轮次都可以；放宽「blocking 清零 + 判别证据」必须 ADR。三种分叉信号视为违约：第二套 severity 且无映射；「评审者认可 / LGTM」当终态；允许 blocking 未清零就 `done`。

## 5. 评审规范（审查层展开）

### 5.1 分级

canonical 只有 **blocking / non-blocking** 两档；四标签固定映射：

| 标签 | 档位 | 典型判据 |
|---|---|---|
| `critical` | blocking | 数据丢失 / 损坏、安全漏洞可被利用、越权、生产不可用、不可逆副作用 |
| `high` | blocking | 功能错误（AC 不满足）、跨模块契约破坏、不可回滚、静默失败 |
| `medium` | non-blocking | 边界 / 异常路径处理不当、性能退化有量级、可维护性硬伤、关键分支缺测试 |
| `low` | non-blocking | 命名、风格、注释、局部重构 |

**六条 blocking 判据**（任一命中，不得标 medium / low）：AC 不满足或不可验证；破坏已冻结的契约 / 数据模型 / 接口 / 页面口径；数据丢失损坏、安全漏洞、越权、密钥泄漏；不可回滚或回滚未验证；静默失败；验证证据造假或缺失。

- **severity 由影响决定，不由修复成本决定。** 「改起来太大」不是降级理由，是拆 CR 的理由。
- **降级必须写一行理由**，下一轮可复核；把 blocking 改叫 medium 来收敛，视为违约。

### 5.2 判别证据

每个 blocking finding 至少映射一个测试，断言指向 AC 的可观察后果（不接受「不抛异常」）。

- **优先红先**：先写失败测试（因预期原因失败），再修；`development.md:87` 已有「回归测试先红后绿」。
- **无法红先时用回退验证**：把测试跑在修复前的代码 / hunk 上（stash 或 checkout 父提交），必须红；恢复修复，必须绿。记录两条命令与输出。
- **禁止把「手工改坏生产代码」写成常规手段**：事故源；回退验证等价且安全。若在沙箱里用变异测试，必须恢复并 `git diff` 确认无残留。
- 一个根因多个 finding 时可共用一个测试，但映射关系要写清；不要为凑数拆测试。

### 5.3 轮次与终止

- **首轮即 R1。** 终止 = 未决 blocking=0，且**最近连续两轮（含首轮）均无新增 blocking**。干净变更需要 2 次评审；修过东西的变更 3 次起。
- **新增 critical / high → 连续计数归零**；新增 non-blocking 不归零。
- **non-blocking 当场记账**：每条落 `开放项.md` 或 S 级 CR，带 id 与触发条件。下一轮重提同一 id 不算新增；同一 non-blocking 在 3 个 CR 重复出现 → 升 blocking（系统性缺陷）。
- **「新」按 id + 根因判定**，不按「类别」判定；不建类别表，避免「这算不算同类」成为第二套规范。

### 5.4 升级阀

- **连续三轮都出现新增 blocking** → 停止打补丁：CR 回 `blocked`，开 ADR 或重开 spec。三轮都冒新问题，说明缺陷在设计层，不在实现层。
- **同一处代码在 3 个不同轮次被指出** → 回 `systematic-debugging` 的根因流程，不许再打补丁。
- **修复 diff 超过原 CR 影响面 2 倍** → 回规划层重估范围（软规则，不设机检）。

### 5.5 独立性

评审者 ≠ 作者、不同上下文、只读、不拿实施上下文（沿用 [docs-seven-phase.md:95](docs-seven-phase.md)）。自查不算轮次。拿不到独立上下文时，记录如实写「未独立评审（单上下文）」，不得伪造。

### 5.6 记录形状

评审记录按 [REVIEW-RECORD.md](doc-pipeline/templates/REVIEW-RECORD.md)：结论先行 → Findings 表 → 需拍板项 → 轮次表 → 关键数字清点 → 遗留开放项 → 机读块。

机读块：

```markdown
<!-- docs-review:begin -->
{"status":"approved","blocking":0,"scope":"feature","kind":"change","reviewedAt":"2026-11-28T10:00:00+08:00"}
<!-- docs-review:end -->
```

- `kind: docs` = 文档就绪评审（跨文档，用于 `docs-ready approve`）；`kind: change` = 本次变更评审（代码 / 实现）。
- `blocking` 必须等于未决 critical + high 的数量；`status` 只有 `approved` / `changes-requested`。
- 轮次表与 findings 表是审计对象；G12 只查机读块与记录存在，不查轮次真实性。

## 6. 接线与边界

**项目指令文件**（放在该 harness 实际读的 `AGENTS.md` / `CLAUDE.md` / `CONTRIBUTING` 之一）：

```text
## 变更评审
- 多角色 / 多代理协作按 project-lifecycle 技能的 references/layers.md 执行。
- M/L 变更 done 前必须有独立评审记录：blocking=0，且最近连续两轮无新增 blocking。
- 审查者不得与执行者同上下文；收尾跑 docs-gate check。
```

**角色提示词**（任何 harness、任何角色名，一行）：

```text
按 <skill>/references/layers.md §2 找到你承担的义务卡，再读该卡的「必读」清单。
```

**边界**：纯技能不能强制自己被读取。若 harness 既不读项目指令文件、也不跑 `docs-gate check`，规范不会自动生效。能保证的是：读到的角色行为一致（同一份正文）、派单时必读列可传递、门禁能拦住未执行的评审。

## 7. 反模式

- 用「评审者认可 / LGTM」当终态 → 不可判定，必然无限改；终态是 blocking 计数与两轮干净。
- 把 blocking 降成 medium / low 来收敛 → 降级必须写理由，且判据是实质性的。
- 自查冒充复审轮次 / 自己写自己的评审记录 → 独立性是定义性的，不是流程选项。
- non-blocking 不记账 → 下一轮「新发现」重复计轮，永远收敛不了。
- 设计缺陷用补丁修 → 第三轮还有新增 blocking 时，停手开 ADR，不是再改一版。
- 把层当流水线：缺一层就卡死，或不管项目大小全套复制 → 层可合并可缺省，缺省要显式。
- 在角色提示词里抄一遍规则 → 必然产生第二套 severity；只放指针。
