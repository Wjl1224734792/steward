# 变更记录（CR）

> 本文只管一件事：**用「变更」作为记账单元**。建树与补文档看 [docs-seven-phase.md](docs-seven-phase.md)；体积与快照治理看 [documentation.md](documentation.md)；模板与写作规范看 [doc-pipeline/](doc-pipeline/README.md)。

## 1. 为什么是变更，不是排期

需求与缺陷是**连续到达**的，而「模块 × 波次」的批次计划装不下插队：bug 没有波次归属，P0 只能临时加行。根因是记账单元错了——排期是执行者的私有上下文，过期即腐；**变更**才跨会话、跨人、跨模型成立。

一条架构原则：

> **每个台账只有一个单元，一单元一文件；任何跨单元的总表都必须是派生物。**

| 台账 | 单元 | 形态 | 可变部分 |
|---|---|---|---|
| `开放项.md` | 未决问题 OP | 单文件（低频，接受） | 状态列 |
| `adr/` | 一次决策 | 一决策一文件 | `status` |
| `变更/` | 一次变更 CR | **一变更一文件** | frontmatter 状态字段 |
| `评审记录/` | 一次评审 | 一评审一文件 | 只追加 |
| `评审状态.md` | 阶段门禁结论 | 单文件一页通 | 手写（`approve` 核对） |

**单代理与多代理的差异只在可选字段**：必填项足以让单代理闭环（建单 → 开工 → 关单）；`owner` / `depends` / `batch` / `blocked_by` / `tracker` 在并发时才获得意义。单代理读索引，多代理跑 `backlog --conflicts`——**同一套文件，两种用法**。

**硬规则**：CR 只放指针（`spec:` 指 PRD/契约章节），不出现字段表、接口清单、规则正文。否则 CR 会变成第二份需求文档，尴尬原样复发。

## 2. CR 的完整定义

**路径**：`docs/07-治理/变更/CR-YYYYMMDD-<ascii-slug>.md`。日期 + slug 免取号；ASCII slug 保证跨 harness、终端与 grep 稳定，中文标题放 `title`。**文件名即 id，不设 `id` 字段**（双写必漂移）。`变更/` 下除 `archive/` 外不允许子目录——放进子目录的 CR 会逃逸 G12，直接报 `E-CR-SUBDIR`。

T2 项目没有 `docs/` 树时，`tmp/<run>/01-approval … 05-record` 就是变更信封；升级到 T3 时把其中结论落成 CR，run 目录仍留在 `tmp/`，两边不互为副本。

| 字段 | 必填 | 取值 / 说明 |
|---|---|---|
| `title` | 是 | 一句话变更标题 |
| `type` | 是 | `feature` / `bug` / `chore` / `refactor` / `migration` |
| `affects` | 是 | `spec` = 改需求/契约/数据/页面口径/测试方案语义；`impl` = 纯实现 |
| `status` | 是 | `proposed` / `approved` / `doing` / `blocked` / `done` / `dropped` |
| `updated` | 是 | `YYYY-MM-DD`；任何状态变更都更新 |
| `priority` | 否 | `P0`–`P3`，缺省 `P2` |
| `size` | 否 | `S`/`M`/`L`，缺省 `M`；S 不建单 |
| `owner` / `batch` | 否 | 负责人 / PRD 批次号 |
| `depends` | 否 | 逗号分隔的 CR id（文件名去 `.md`） |
| `spec` | 否 | 逗号分隔的仓库相对路径，可带 `#anchor` |
| `review` | 否 | 逗号分隔的评审记录路径；`affects=spec` 进 `approved` 后至少一条 `kind=docs`；M/L 的 `done` 至少一条 `kind=change`，且全部 `approved` / `blocking=0` |
| `blocked_by` | 否 | `status=blocked` 时必填：OP / CR / 外部依赖 |
| `tracker` | 否 | 外部 issue 链接（可选） |

正文六节：**问题与影响 / 验收标准（AC）/ 非目标 / 影响面与实施顺序 / 验证证据 / 回滚**；`type=bug` 追加**复现 / 根因 / 回归测试**。完整骨架见 [doc-pipeline/templates/CHANGE-RECORD.md](doc-pipeline/templates/CHANGE-RECORD.md)。

**记录类的可变头**：`status` / `owner` / `updated` / `review` 可改，**正文只追加**（证据追加、不改历史）。这是「记录只增不改」的可执行版。

## 3. 状态机

```text
proposed ──AC 锁定──▶ approved ──开工──▶ doing ──证据齐──▶ done
   │                     │                 │
   └──── drop ───────────┴──── drop ───────┴──▶ dropped
                         └── 受阻 ──▶ blocked ──解除──▶ approved / doing
```

| 状态 | 进入条件 | 出口 |
|---|---|---|
| `proposed` | 建单，AC 可草稿 | AC 锁定后 `approved`；不要了 `dropped` |
| `approved` | AC 非空、范围锁定；**口径变更此前已拿到就绪收据** | 开工 `doing` |
| `doing` | 有 owner、`updated` | 证据齐 `done`；受阻 `blocked` |
| `blocked` | `blocked_by` + 一行原因 | 解除回 `approved` / `doing` |
| `done` | 验证证据非空 + CHANGELOG 行 + 索引已重建；M/L 有 `kind=change` 评审且 `blocking=0`、最近连续两轮无新增；口径变更收据未 stale | 重开回 `doing`（写重开原因） |
| `dropped` | 一行原因 | 终态，正文保留 |

## 4. 建单门槛

四判据，**满足任一即建 CR**：

1. 触及口径（需求 / 契约 / 数据模型 / 接口 / 页面口径 / 测试方案）；
2. 跨 2+ 模块或公共接口；
3. 需要跨会话 / 跨人交接；
4. 预计 > 1 个工作日。

四判据全不满足 = **S**：不建 CR，CHANGELOG 一行 + run 任务卡（[assets/task-brief.md](../assets/task-brief.md)）。P0 热修可事后补票（`status: done`，证据补链接），但不许长期用 S 逃记账。

**bug 与 feature 同表**：`type` 只决定附加节；**是否过七阶段与就绪门禁只由 `affects` 决定**。bug 暴露口径缺口时改 `affects: spec` 并回写 PRD/FRD；其余 bug 直接 CR + 证据，不被强行拖去写需求文档。

## 5. 日常闭环

**Bug（`affects: impl`）**：建 CR → `doing` → 红 → 绿 → 证据 → `done`。不跑 docs-ready，不写 PRD。

**Feature（`affects: spec`）**：建 CR，`spec` 列 PRD/契约章节 → `docs-ready init --scope feature --require 01-需求 --require 03-契约 --require 07-治理` → `check` / 独立评审 / `approve --review` → `doing` → 实现 → 回写口径 → 收据重跑 → `done`。

**关闭清单**（缺一不算完）：

1. 「验证证据」有真实命令、测试名或输出摘录（`docs-gate` G12 拦）；
2. CHANGELOG 加一行（面向使用者；CR 面向接手者，可选链 id，不互为镜像）；
3. 跑 `docs-gate <root> fix` 重建 CR 索引；
4. M/L 变更：评审记录含 `kind=change`、`blocking=0`，且最近连续两轮无新增 blocking；分级、判别证据与升级阀见 [layers.md §5](layers.md)；
5. `affects=spec` 另跑 `docs-ready check`，不得出现 `E-STATE-STALE`；
6. `status: done` 与 `updated` 同批更新。

改 CR 的状态**不会**让就绪收据失效（哈希已排除 `变更/` 与 `开放项.md`）；改 PRD/契约**会**——这正是想要的旋钮方向。

## 6. 视图与脚本

CR 的索引是派生物，落在 `docs/07-治理/变更/README.md` 的 `<!-- cr-index:begin/end -->` 区块，由 `docs-gate fix` 生成；**不手改**，也**不塞进 `docs/README.md`**（否则每次状态翻转都改大地图）。归档时把 `done` 的 CR 移入 `变更/archive/YYYY/`，G12、索引与两份 doc-check 的死链扫描都跳过归档（正文只追加，旧链接允许失效）。

```bash
node .agents/scripts/docs-gate.mjs <root> fix                       # 重建 CR 索引
node .agents/scripts/docs-gate.mjs <root> backlog                   # open 项：priority → batch → id
node .agents/scripts/docs-gate.mjs <root> backlog --topo            # 按 depends 拓扑；有环 exit 1
node .agents/scripts/docs-gate.mjs <root> backlog --batch B2        # 只看某批次
node .agents/scripts/docs-gate.mjs <root> backlog --stale 14        # 滞留 doing/blocked
node .agents/scripts/docs-gate.mjs <root> backlog --conflicts       # spec 指针重叠预警
```

`backlog` 直接扫 CR frontmatter，不读索引；索引坏了不影响命令。`--topo` 视图形就是原来的「开发顺序」，但可增量、可并行、没有单文件热点。

G12（`docs-gate check`）逐张校验：文件名、必填字段与枚举、`spec`/`review`/`depends` 引用存在、`affects=spec` 的 `kind=docs` 评审、M/L 的 `done` 有 `kind=change` 且 `blocking=0`、`done` 证据、`blocked_by`、索引逐行同步；警告只两条：正文 >120 行、bug 缺三节。

**无脚本降级**：照模板建 CR → 在 `变更/README.md` 的 `cr-index` 区块内按 id 插一行（保留起止标记）→ 改 `status`/`updated` → 按关闭清单人工核对 → 关闭时写 CHANGELOG。`backlog` 人工按状态与 `depends` 筛。标准不降。

## 7. 迁移与反模式

存量项目四步（不写一次性脚本）：

1. `docs-gate <root> init && docs-gate <root> fix`：建 `变更/` 与 `开放项.md`，旧件不动；旧项目的 `docs/README.md` 目录行不会被 `fix` 改写，需手改一次 07 行为「变更记录（CR）、开放项、ADR、评审记录、评审状态」。
2. 把 `执行步骤.md §三` 的 OP 行按编号搬进 `开放项.md`（去重）。
3. 把 `§二 剩余工序` / `开发顺序.md §3` 中仍在进行的 M/L 项各建一张 CR；S 项写 CHANGELOG。
4. 旧两件顶部加弃用说明，只读保留；`docs-gate` 的 G4 给 `W-LEGACY-GOV` 警告。

**零改动路径**：旧 state 的 `exact` 仍要求旧两件，文件在就保持绿灯。`hashExclude` 不需要手工补——`docs-ready` 把默认排除项与状态文件里的自定义项 **union**（旧文件即使没写 `变更/`、`开放项.md` 也会生效）。升级后首次 check 可能因排除项变化报一次 `E-STATE-STALE`，重跑独立评审 + approve 即可；之后 CR 翻转不再失效。要删旧件，只改状态文件 07 的 `exact`（新四件），再重跑 check + approve。

反模式：

- 把该建单的活标成 S 来逃记账 → 四判据是硬的；
- 在 CR 里抄规格正文 → 只放指针，超 120 行先想是不是该回写 01–06；
- 手改 `变更/README.md` → 一律 `fix` 重建；
- 建空壳 CR（无 AC、无影响面）→ 占位不产生价值；
- 用 CR 代替 ADR（决策）或开放项（未决问题）→ 三类台账各归其位；
- 用「评审者认可 / LGTM」当终态，或把 blocking 降成 medium/low 来收敛 → 终态是计数，降级要写理由；
- 自查冒充复审轮次 → 独立性是定义性的；
- non-blocking 不记账 → 下一轮重提会被当成新增，永远收敛不了。
