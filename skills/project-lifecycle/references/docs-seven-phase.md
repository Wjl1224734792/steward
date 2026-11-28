# 七阶段文档树（T0–T3）

> 本文件回答三件事：文档建到哪一档、东西放哪个阶段、接手或变更时按什么顺序补。
> 三类文档的待遇、体积预算、读契约、版本快照与就绪门禁的**判据**在 [documentation.md](documentation.md)；
> 变更记账（CR）、bug 与 feature 同轨、`backlog` 视图在 [change-records.md](change-records.md)；
> AGENTS 两层 wiki 在 [repo-wiki.md](repo-wiki.md)。本文件只写「放哪、建什么、改哪些」，不复制它们的规则。

## 1. 先判档，再动手

| 档位 | 建什么 | 触发判据 | 成本 |
|---|---|---|---|
| **T0** | 根 `AGENTS.md` ≤100 行：红线 / 子系统总图 / 命令速查 / 文档索引 | **所有项目默认** | 每轮注入 |
| **T1** | T0 + `docs/project/` 六件薄记忆（架构 / 决策 / 运行手册 / 变更日志 / 健康 / 宪法），每件 ≤120 行，摘要 + 链接 | 有持续维护需求——多数仓库的实际落点 | 低 |
| **T2** | T1 + 每轮变更包（`01-approval` / `02-spec` / `02-impact` / `03-plan` / `04-evidence` / `05-record`） | 需要可追溯的变更留痕，但不必建七阶段 | 中 |
| **T3** | T2 + `docs/01-需求 … 07-治理` 全量 + `docs/README.md` 地图 + 各域 `history/` | 新项目从零 / L 级需求 / 合规审计 / 多端或多人并行 / 仓库已有七阶段树 | 高（需门禁） |

- 配置写在目标仓 `.agents/docs.config.json` 的 `docTier`（缺省按 `1` 处理；`--tier` 可临时覆盖）。
- 脚本只在 `< 3` / `>= 3` 分叉：T2 的变更包是流程约定，不额外开机检。
- **宁可低一档**：空壳七阶段树会撞 `E-PHASE-EMPTY` / `E-DOC-THIN`，比没有更难维护。每个 T3 文档都要能回答「它防的是哪种漂移」，答不出就别建。
- 文档只有这七个阶段，**不再加第八个目录**：专项进 `04-专项`，工程化与部署进 `02-架构`。

## 2. 七阶段税制（T3 才有）

| 阶段 | 放什么 | 不放什么 | 模板（`doc-pipeline/templates/`） |
|---|---|---|---|
| `01-需求` | PRD：背景痛点（可量化）/ 数字目标 / In-Out 与批次 / 角色权限 / FR 编号 / AC；FRD：FR→FP 追溯总表 / 字段与校验 / 规则顺序 / 状态流转 / 权限与数据范围 / 错误码号段 | 技术实现（归 02 / 03）；无编号的需求散文 | `PRD.md`、`FRD.md` |
| `02-架构` | 架构总纲（分层 / 上下文图 / 选型表 / 安全收口点）+ `{X}工程化`（后端 / 前端 / 部署 / AI / 数据）+ 横切域（可观测性 / 性能 / 成本） | 接口字段明细（归 03）；理想架构冒充现状 | `ENGINEERING.md`、`DEPLOYMENT.md`、`OBSERVABILITY.md` |
| `03-契约` | 数据模型（ER + 可落库 DDL + 审计 / 幂等 / 软删口径）+ API（BaseURL / 认证 / 信封 / 错误码号段 / 端点清单 / 权限） | 业务规则散文（归 01）；与 ORM schema 不一致的手写字段表 | `DATA-MODEL.md`、`API.md` |
| `04-专项` | 算法 / AI / 规则引擎 / 领域法规等**有独立口径**的专项 | 无则 `na` 并写理由，不建空目录 | `DESIGN.md` |
| `05-页面` | `页面设计.md`（IA + 路由表 + 验收锚点）→ **逐页布局稿**（区域 / 栅格 / 断点 / 四态 / 滚动归属）→ `页面详设-<端>.md` + 组件清单 | 视觉 token 数值（只引 `.agents/designs/DESIGN.md`）；只有 P1–Pn 骨架、没有逐页布局 | `PAGE-DESIGN.md`、`PAGE-LAYOUT.md`、`PAGE-DETAIL.md`、`FRONTEND-RULES.md` |
| `06-测试` | 测试方案（金字塔 / 工具 / 覆盖率阈值）+ 黄金集（编号｜依据｜场景｜输入｜期望阻断/放行｜错误码，期望写死数字边界）+ NFR 验证映射 | run 级测试报告（留 `tmp/<run>/reports/`） | `TEST-PLAN.md`、`GOLDEN-SET.md` |
| `07-治理` | `变更/`（一变更一 CR）+ `开放项.md` + `评审状态.md` + `ADR-索引.md` + `adr/` + `评审记录/`；分层与轮转见 [documentation.md §5.4](documentation.md) | 单条评审落在根层；手写的进度总表；run 报告、QA 报告 | `ADR.md`、`REVIEW-RECORD.md`、`CHANGE-RECORD.md` |

- `docs/README.md` 是**文档地图**（每目录一行 + 状态 + 入口），不是文件清单；新增 / 删除 / 重命名文档必须同步它。
- 各域 `history/` 只放基线快照（不可变 + `manifest.json`），现版路径永不带版本号（[documentation.md §6](documentation.md)）。
- 写作规范、SSOT 地图与改名联动表的完整版在 [doc-pipeline/README.md](doc-pipeline/README.md)；写具体文档前先读它，不凭记忆写。
- **部署是 `delivery` 门**：`docs-state` 里 `部署` 阶段 `gate=delivery`（不拦开发，先开档记现状），`01-需求 … 07-治理` 为 `gate=dev`；交付前用 `docs-ready check --gate delivery` 收口。
- `scripts/templates/t3/` 六件是轻量场景骨架；完整模板以 `doc-pipeline/templates/` 为准，不重复维护正文。

## 3. 建树与接手（八步）

1. **盘点**：通读 `README` / 现有文档 / 代码骨架 / 门禁，产出带 `file:line` 证据的现状表：每份文档应落哪一阶段、是否过时、与代码是否一致。
2. **判档**：按 §1 定 T0 / T1 / T2 / T3，写一句理由；用户没同意就不要擅自升到 T3。
3. **落位映射表**（需拍板）：`现有文件 → docs/0X-阶段/`，动作列写 `mv` / 合并 / 归档 / 删；归属有争议的列进评审记录等用户拍板。
4. **`git mv` 迁移**：保历史，禁复制正文；迁完全局搜旧路径（含根 `AGENTS.md` 与 `docs/README.md`）。
5. **补缺**：按 §2 补目录与索引骨架，**宁缺勿空壳**——不手建 `.gitkeep` 充数（`doc-init` 骨架自带的占位由脚本管理，补上首篇文档后删），不写 `{{占位}}`、不写「待补」。一边补一边把在做的 M/L 项落成 CR（`变更/` + `开放项.md`，规则见 [change-records.md](change-records.md)）。
6. **三处索引同步**：`docs/README.md` 地图 + 根 `AGENTS.md` 文档索引 + 各域 `history/README.md`（有快照时）。
7. **记基线债务**：存量项目先跑 `docs-gate --baseline-write`，把超限与缺依据记成清单，此后**只减不增**。
8. **出口自检**：能否回答「改需求 / 架构 / 契约 / 表结构 / 页面 / 测试分别先读什么」；答不出的那一格就是还没建好。

**补文档纪律**：补文档期间不动产品代码——接手期的代码改动单独立项，按 `project-lifecycle` 的功能或缺陷模式走；回填时区分「现状」与「待改」，别把现状写成目标（否则开发会照文档实现旧行为）；先补 `gate=dev` 的阶段，`部署` 属 `delivery`，交付前收口。

```bash
node .agents/scripts/take-over.mjs <root>              # 只扫描，出盘点报告（先跑这个）
node .agents/scripts/take-over.mjs <root> --write      # 根 AGENTS.md + docs/project/ 六件（缺什么补什么，不覆盖）
node .agents/scripts/doc/doc-init.mjs <root> --tier 3 --write   # 01..07 + rules/designs + docs/README.md（幂等）
node .agents/scripts/docs-gate.mjs <root> init                  # 07 分层（变更/ 开放项）+ 各域 history/ + 自动索引区块
node .agents/scripts/docs-gate.mjs <root> --baseline-write      # 存量记基线（只减不增）
node .agents/scripts/doc/doc-check.mjs <root>                   # T1 / 索引 / 死链
```

探测不到的项会留 `{{...}}` / `TODO(拍板)`：**未确认的占位符不许当事实引用，也不许拿去派单**。

## 4. 变更入口（五步，不拍板不动文档）

1. **影响面扫描**：PRD 的 FR（新增 / 改口径 / 改批次）、FRD 功能点、契约端点与错误码、数据模型、页面与布局、黄金集、相关 CR 的 `depends` 与影响面、种子数据；来源优先读 `02-impact.md` 的「文档」小节与任务单必读清单。
2. **需拍板项打包给用户**：批次归属（本次 or 延后）/ 口径选项 / 范围 In-Out / 工作量影响。
3. **用户拍板**：选型级落 `adr/ADR-NNNN-*.md`；需求级 bump PRD 版本 + 修订记录；动契约则契约升版。已批准过任务单或计划（`01-approval.md`）时直接引用该结论，不重复追问。
4. **同批落档**（按下表全表执行，含「零改动」产物也要点名）：

   | 改了什么 | 同批必须改 |
   |---|---|
   | PRD 的 FR 新增 / 改口径 / 改批次 | FRD 对应 FP + FR↔FP 追溯表 + PRD 版本与修订记录 |
   | FRD 功能点（字段 / 规则 / 状态 / 异常 / 权限） | 契约（数据模型 / API / 错误码）+ 黄金集 + 页面详设 |
   | 接口 / schema / 错误码 | 契约 + ORM schema 与迁移（schema 是机读唯一事实来源） |
   | 页面 / 组件 / 路由 / 布局 / 断点 | 路由表 + 布局稿 + 详设；视觉 token 只引 `DESIGN.md` |
   | 领域参数（费率 / 上限 / 生效日） | 参数 SSOT 清单 + 需求相关节 + 黄金集期望值 |
   | 技术选型 | **先写** ADR 再改代码 |
   | 完成一个任务 | 对应 CR 置 `done` + 验证证据 + `docs-gate fix`；依赖变化同批改 `depends` |

5. **声明范围 + 机检**：只点亮本次确实要动的阶段，其余 `na` 并写可复核理由（例：纯后端 / 无界面 → `05-页面` 标 `na`）。口径变更在 CR 里记 `affects: spec`；纯实现/bug 记 `affects: impl`，不点亮七阶段。`docs-state.json` 已存在时 `init` 会跳过：直接编辑该文件把阶段改回 `required` 或写 `na` 理由——`na` 没有 CLI 入口。

   ```bash
   node .agents/scripts/docs-ready.mjs <root> init --scope feature --require 03-契约 --require 07-治理 --write
   node .agents/scripts/docs-ready.mjs <root> check        # 有任务单/计划时加 --plan <文件>
   ```

细节写进既有文档的对应章节，**不新建平行副本**；同主题只一份，正文用引用 + 章节号，不复制。

## 5. 闭环：机检 → 独立评审 → 收据

**不绿不许开发。** 顺序固定：

1. **机检**：`docs-ready check` 清零 error。`E-PLAN-DOCSREAD`（任务必读为空或指向不存在的文档）、`E-PLAN-NA-CONFLICT`（读了被标 `na` 的阶段）、`E-DOC-PLACEHOLDER` / `E-DOC-THIN`（占位或空壳）都是硬错；`W-TRACE-FR` / `W-TRACE-FP`（追溯断链）由评审复核，`--strict` 时升 error。计划任务必须声明 `docsRead`（字符串数组，路径真实存在；`docTier=3` 时 G11 判空）——派单/任务卡原样带上「先读这些文档再动手」。
2. **独立评审**：派一个**全新上下文、只读**的实例（有子代理就派，没有就新开只读会话），只给材料：`.agents/docs-state.json`、`docs/README.md`、受影响阶段文件清单、判据（有 `02-spec.md` / `02-impact.md` / `03-plan.json` 就带上），不给实施上下文。逐条判：
   ① 阶段产物齐不齐、是不是空壳；② 跨文档数字与口径是否一致（实体数 / 端点 / FR / FP / AC / 参数值）；③ FR↔FP 追溯无孤儿；④ AC 可测且覆盖 FR；⑤ 契约与 schema 一致；⑥ 页面布局逐页可落地（有 UI 时）；⑦ 黄金集期望值写死数字边界；⑧ `na` 的理由站得住。
   结论先行（可 / 修复后可 / 不可）+ Findings 表（severity / `file:line` / 根因 / 处置 / 判别证据）+ 需拍板项（只列不私改），结尾单行 `RESULT=approved|changes-requested blocking=<数字>`。只有结论「可」且 `blocking=0` 才写 `approved`；「修复后可」= `changes-requested`。分级、轮次与终止见 [layers.md §5](layers.md)。
3. **落盘**：当前代理把结论写进 `docs/07-治理/评审记录/评审记录-YYYYMMDD-<主题>.md`（结构照 `doc-pipeline/templates/REVIEW-RECORD.md`），末尾追加机读块，并在 `评审状态.md` 表尾加一行（有该表时 `approve` 会核对 `E-REVIEW-UNINDEXED`；没有则跳过该检查）：

   ```markdown
   <!-- docs-review:begin -->
   {"status":"approved","blocking":0,"scope":"feature","kind":"docs","reviewedAt":"2026-11-28T10:00:00+08:00"}
   <!-- docs-review:end -->
   ```

   `status` 只有 `approved` / `changes-requested`；`blocking` 必须等于评审员给出的数字。**不许改结论不改文档**——那是伪造收据。
4. **签发**：`docs-ready approve --review <评审记录>`；`docs-ready status` 为 `READY`（`approved=true`、`stale=false`）才允许开始实现类任务。补文档、调研、评审不受限。
5. **失效与复审**：口径类文档（需求 / 契约 / 数据模型 / 接口 / 页面口径 / 测试方案）改一次，收据立即失效（机检码 `E-STATE-STALE`），必须重跑机检 + 重审；只改 `变更/` / `开放项.md` / `评审状态.md` / `评审记录/` 不影响收据（默认排除项与状态文件自定义项取并集，旧状态文件无需手改；见 [change-records.md §7](change-records.md)）。复审只复核上轮 blocking + 改动后的联动产物，但要重新通读，发现新 blocking 照写；复审记录另起一篇或同篇追加，机读块 `reviewedAt` 更新。变更评审（`kind=change`）的轮次、终止与升级阀见 [layers.md §5](layers.md)。

## 6. 脚本对接（工具集未装时按人工清单）

脚本在目标仓 `.agents/scripts/`（零 npm 依赖，`--json` 机读，exit 0 通过 / 1 有 error / 2 用法错误）。**退出码非 0 一律如实上报，不许解释掉。**

| 脚本 | 何时跑 | 失败怎么办 |
|---|---|---|
| `doc/doc-init.mjs <root> --tier 3 --write` | 首次建 T3 树；换机器后补骨架 | 幂等，只补缺；报错先看 `--tier` |
| `doc/doc-check.mjs <root>` | 每次改文档、每次交付前 | 按 `E-UNINDEXED` / 死链逐条修；补 `docs/README.md` 或索引区块 |
| `doc/guard-naming.mjs <root>` | 代码产物新增 / 重命名后 | 禁波次 / 工单 / 批次编号；基线只减不增，新增违规先改文件名再重跑 |
| `docs-gate.mjs <root> check` | 交付收尾、评审前、维护循环 | G1–G12：体积超限就拆册（documentation.md §3），frontmatter / 07 分层 / ADR / 版本 / 快照 / CR / M/L 评审按提示修 |
| `docs-gate.mjs <root> backlog [--topo] [--stale N] [--conflicts]` | 每次决定「下一步做什么」 | 有环先解 `depends`；`--conflicts` 的 spec 重叠先分工再开工 |
| `docs-gate.mjs <root> fix` | 归档轮转后、索引类报错 | 重写 docs/README 与 变更/README 的索引区块、补 manifest 缺项，不动正文 |
| `docs-gate.mjs <root> --baseline-write` | 接手存量时一次 | 记基线，此后只减不增 |
| `docs-ready.mjs <root> init --scope <new\|takeover\|feature>` | 声明本轮范围 | 项目形态不符就把阶段改 `na` 并写理由 |
| `docs-ready.mjs <root> check [--plan <文件>]` | 范围声明后、评审前 | 清零 error；warning 交评审复核 |
| `docs-ready.mjs <root> approve --review <记录>` | 评审通过后 | 缺机读块 / 未进评审状态表 / 哈希过期都会拒签 |
| `doc-snapshot.mjs <doc> --next vX.Y` | 基线冻结（范围 / 验收 / 契约口径 major 变化） | **先快照再改口径**；快照文件禁手改（G8 会报） |

**没有脚本时**：按 [documentation.md §8.2](documentation.md) 的 15 项人工清单逐项核对 + 一份独立评审记录 + 自写凭据（状态 / 指纹 / 评审引用 / 时间）。少一项都算没做，不许因为「没脚本」跳过。

## 7. 分工与反模式

| 问题 | 看哪里 |
|---|---|
| AGENTS 怎么分层、根页与模块页各写什么 | [repo-wiki.md](repo-wiki.md) |
| 三类文档怎么分、预算多少、怎么拆册、怎么快照 | [documentation.md](documentation.md) |
| 写 PRD / FRD / 契约 / 页面的具体条款与模板 | [doc-pipeline/README.md](doc-pipeline/README.md) |
| 一次变更怎么记账、bug 与 feature 怎么同轨、backlog 怎么看 | [change-records.md](change-records.md) |
| 放哪、建什么档、接手与变更的顺序 | 本文件 |
| 谁写、谁审、谁治理；多角色怎么组装 | 按 [layers.md §0–§4](layers.md) 的义务卡组装：不设专职文档工程师，谁决策谁写，评审归独立实例，治理归当前代理收尾 + 机器门禁；角色名随意，义务不可缺。 |

| 反模式 | 症状 | 正解 |
|---|---|---|
| 无判据一律 T3 | 小仓库被空目录与空壳文档压垮 | §1 判档，宁可低一档 |
| 为「完整」建空目录 | `E-PHASE-EMPTY` / `E-DOC-THIN` 反复打回 | 宁缺勿空壳，`na` 写理由 |
| 复制旧文档不 `git mv` | 两份「现版」互相打架，历史断链 | 步骤 4，迁完搜旧路径 |
| 只改代码不改文档 | 契约 / 参数 / 布局 / 黄金集漂移 | §4 联动表同批落档 |
| 每个 bug 都被迫当需求走一遍 | 小修复被文档仪式拖死，最后没人建单 | 用 CR 的 `affects: impl` 区分：只有触口径的才回写 PRD/FRD |
| 手写进度总表 / 全局波次 | 两人各改一次就撞行，两周后必腐 | 一变更一 CR；跨单元视图一律 `backlog` 派生 |
| 跳过 ① 直接写接口 | 契约必返工 | 需求 → 架构 → 契约冻结，顺序不可省 |
| 自写自批 / 改结论不改文档 | 门禁形同关闭 | 独立评审 + 机读块 + 哈希失效 |
| 用「评审者认可 / LGTM」当终态 | 评审者可以无限「再改改」，收敛不了 | 终态是 blocking 计数 + 连续两轮无新增（layers.md §5） |
| 把 blocking 降成 medium/low 来收敛 | 数字好看，缺陷留着 | 六条 blocking 判据是实质性的；降级写理由 |
| 缺层不显式 | 以为有人管，实际没人承担 | 在 CR/ADR/AGENTS 写明由谁兼；门禁按缺失处理 |
| 索引不同步 | `E-UNINDEXED`、检索失效 | 三处索引同步写进收尾清单 |
