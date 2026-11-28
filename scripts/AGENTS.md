# scripts AGENTS.md

> 定位：文档流水线的本地门禁与生成器（零 npm 依赖，纯 Node 内置模块）。全局红线见根 [AGENTS.md](../AGENTS.md)（不复制）。

## 服务与功能（本模块 wiki 索引）

| 脚本 | 一句话职责 | 入口 | 关键依赖 | 详细文档 |
|---|---|---|---|---|
| `docs-ready.mjs` | 文档就绪闭环门：init 范围声明 / check 机检 / approve 签发收据 / status | `docs-ready.mjs` | `lib/docs-state.mjs`、`.agents/docs-state.json` | `skills/project-lifecycle/references/docs-seven-phase.md` §5 |
| `docs-gate.mjs` | 文档治理门禁 G1–G12（含 M/L 评审 kind/blocking=0）+ `init` 骨架 + `fix` 索引重建 + `backlog` 变更视图 | `docs-gate.mjs` | `.agents/docs.config.json`（兼容旧 `steward.config.json`） | `skills/project-lifecycle/references/documentation.md` §1–§6、`skills/project-lifecycle/references/change-records.md` §6 |
| `doc-snapshot.mjs` | 基线文档版本快照：history/ 归档 + manifest sha256 + 修订表 + superseded-by（幂等） | `doc-snapshot.mjs` | 目标文档 frontmatter `version` | `skills/project-lifecycle/references/documentation.md` §6 |
| `take-over.mjs` | 接手存量：扫描仓库 + `--write` 生成根 AGENTS.md 与 `docs/project/` 六件 | `take-over.mjs` | `templates/` | `skills/project-lifecycle/references/docs-seven-phase.md` §3 |
| `doc/doc-init.mjs` | 建 `docs/01..07` 七阶段树 + `.agents/{rules,designs}` 骨架（幂等） | `doc/doc-init.mjs` | `.agents/docs.config.json` 的 `docTier` | `doc/README.md` |
| `doc/doc-check.mjs` | T1 存在性 / docs 索引 / 死链 / 未索引文件 | `doc/doc-check.mjs` | 同上 | `doc/README.md` |
| `doc/guard-naming.mjs` | 代码产物命名守卫：禁波次/工单/批次编号，基线只减不增 | `doc/guard-naming.mjs` | `file-naming-baseline.txt`（可选） | `doc/README.md` |
| `templates/` | T1 六件 + t3 六件 + postmortem，`take-over.mjs` 与文档模板库按需引用 | `templates/AGENTS.md` | — | `skills/project-lifecycle/references/doc-pipeline/README.md` |

## 数据资产（无 schema/SQL）

本模块无数据库；配置与状态是 JSON 文件：

| 文件 | 用途 | 权威源 | 写入者 |
|---|---|---|---|
| 目标仓 `.agents/docs.config.json` | `docTier` 与 `docsGovernance.{budgets,baseline,strict}` | 目标仓库自持 | 人工 |
| 目标仓 `.agents/docs-state.json` | 范围声明与就绪收据（哈希 + 评审引用） | `docs-ready.mjs` | `docs-ready.mjs` |
| 目标文档 `history/manifest.json` | 快照 sha256 清单 | `doc-snapshot.mjs` | `doc-snapshot.mjs` |

## 局部命令

```bash
node --test tests/docs-gate.test.mjs tests/docs-ready.test.mjs
node scripts/docs-gate.mjs <root> --help
node scripts/docs-ready.mjs <root> --help
```

## 局部红线

- 只用 `node:` 内置模块；出现第三方依赖即视为破坏投放（`tests/dropin-skills.test.mjs` 机检）。
- 配置读取顺序固定：`.agents/docs.config.json` → `steward.config.json` → `.steward/steward.config.json`（后两者只为兼容早期项目，禁止新增依赖）。
- 写盘脚本（`doc-init` / `docs-gate init|fix` / `doc-snapshot`）必须幂等；不覆盖既有正文。
- 脚本改规则（G 系列 / 退出码 / 子命令）必须同批改 `tests/docs-gate.test.mjs`，并同步 `skills/project-lifecycle/references/documentation.md` 与 `change-records.md`。
