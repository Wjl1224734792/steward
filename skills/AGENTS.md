# skills AGENTS.md

> 定位：十个宿主无关技能的正文源，纯 `SKILL.md + references/assets/scripts` 目录形态。全局红线见根 [AGENTS.md](../AGENTS.md)（不复制）。

## 服务与功能（本模块 wiki 索引）

| 技能 | 一句话职责 | 入口 | 关键依赖 | 详细文档 |
|---|---|---|---|---|
| `project-lifecycle` | 项目全生命周期规范：接手/新建/功能/缺陷/维护/演进/发布 + AGENTS 仓库 wiki + 文档三类治理 | `project-lifecycle/SKILL.md` | `project-lifecycle/scripts/wiki-check.mjs`、`project-lifecycle/scripts/docs-check.mjs` | `project-lifecycle/references/repo-wiki.md` |
| `systematic-debugging` | 系统化调试纪律：复现 → 缩小 → 假设 → 验证 → 根因 | `systematic-debugging/SKILL.md` | 无 | — |
| `tdd` | 测试先行纪律：红 → 绿 → 重构，测行为不测实现 | `tdd/SKILL.md` | 无 | — |
| `verification-before-completion` | 完成前验证纪律：必须复跑门禁并贴真实输出 | `verification-before-completion/SKILL.md` | 无 | — |
| `docs-new` | 文档入口 · 新建项目：建七阶段树 + 就绪机检 + 独立评审 + 收据 | `docs-new/SKILL.md` | `scripts/docs-ready.mjs`、`scripts/doc/doc-init.mjs`、`scripts/docs-gate.mjs` | `docs-rules/SKILL.md` |
| `docs-takeover` | 文档入口 · 接手存量：盘点 → 落位 01..07 → 补缺口 → 收据 | `docs-takeover/SKILL.md` | `scripts/take-over.mjs`、`scripts/docs-ready.mjs`、`scripts/doc/doc-check.mjs` | `docs-rules/SKILL.md` |
| `docs-feature` | 文档入口 · 单个功能或需求变更：影响面 → 只改受影响阶段 | `docs-feature/SKILL.md` | `scripts/docs-ready.mjs` | `docs-rules/SKILL.md` |
| `docs-review` | 文档入口 · 独立评审与闭环：全新上下文实例逐份评审 + 签发收据 | `docs-review/SKILL.md` | `scripts/docs-ready.mjs` | `docs-rules/references/doc-pipeline/templates/REVIEW-RECORD.md` |
| `docs-rules` | 文档规范与模板总库（不是入口）：写作规则、SSOT 地图、联动表、22 件模板 | `docs-rules/SKILL.md` | `scripts/doc/doc-init.mjs`、`scripts/doc/guard-naming.mjs` | `docs-rules/references/doc-pipeline/README.md` |
| `docs-governance` | 文档治理增量层：三类分治、体积预算、拆册、读契约、版本快照、归档轮转 | `docs-governance/SKILL.md` | `scripts/docs-gate.mjs`、`scripts/doc-snapshot.mjs` | `docs-governance/SKILL.md` |

> 投放后脚本路径变成 `.agents/scripts/...`；本表按仓库根相对路径书写，便于机检。

## 局部目录与依赖方向

```text
skills/
├── <技能>/SKILL.md          # 唯一入口，frontmatter 只含 name/description
├── project-lifecycle/scripts/  # 技能自带机检脚本（随技能一起投放）
└── docs-rules/references/doc-pipeline/  # 模板与规范库，其它 docs-* 技能只引用不复刻
```

依赖方向：`docs-*` 六件 → `docs-rules`（规范与模板）→ `.agents/scripts/`（门禁脚本）。反向依赖禁止：`docs-rules` 不引用任何入口技能。

## 局部命令

```bash
node --test tests/dropin-skills.test.mjs      # 投放清单与 frontmatter 契约
node --test tests/skills-integrity.test.mjs   # 断链与脚本 import
node --test skills/project-lifecycle/scripts/tests/   # 技能自带机检脚本
```

## 局部红线

- 新增技能必须同时：建目录、写 SKILL.md、登记 `tests/dropin-skills.test.mjs`、更新根 README 技能表。
- 技能正文不得出现宿主专有名词（`steward` / 插件名 / 斜杠命令 / 子代理名册），由 `tests/dropin-skills.test.mjs` 机检。
- `docs-rules` 是规范与模板的唯一副本；其他技能只写指针，不复制正文。
