# AGENTS.md — agent-skills 投放集

> 全局红线与仓库约定权威在本文件；技能正文在 `skills/`，门禁脚本在 `scripts/`，
> 仓库契约测试在 `tests/`。偏离就停下说明，不猜。

## 子系统总图

| 模块 | 一句话职责 | 模块 wiki |
|---|---|---|
| `skills/` | 四个宿主无关技能（项目全生命周期 + 调试 / TDD / 完成前验证三件纪律），唯一正文源 | [skills/AGENTS.md](skills/AGENTS.md) |
| `scripts/` | 文档门禁脚本与模板库（零 npm 依赖），投放时拷到目标仓 `.agents/scripts/` | [scripts/AGENTS.md](scripts/AGENTS.md) |
| `tests/` | 仓库契约测试：投放集完整性、断链、门禁脚本端到端、投放器幂等 | `node --test tests/` |
| `install.mjs` | 一键投放器：`--dest <仓库>` / `--user` / `--check` / `--only` | 本文件 §命令速查 |

## 全局红线

- **只写纯技能**：不引入任何宿主插件格式（plugin.json / marketplace / 斜杠命令 / hooks / 子代理名册）。技能正文只用 Agent Skills 标准 frontmatter（`name` / `description`），不得出现 `@@SLOT@@` 或宿主专有名词。
- **零 npm 依赖**：`scripts/` 与 `install.mjs` 只允许 `node:` 内置模块；技能自带脚本同理。由 `tests/dropin-skills.test.mjs` 机检。
- **删技能要同批改清单**：`skills/` 下每个目录必须登记在 `tests/dropin-skills.test.mjs` 的 `DROPIN_SKILLS`，否则测试失败。
- 不提交密钥；发现密钥立即报告。

## 文档索引（改什么先读什么）

| 改什么 | 先读什么 |
|---|---|
| 某个技能的行为 / 措辞 | 该技能 `SKILL.md` + 其 `references/`；契约有变则同步 `tests/dropin-skills.test.mjs` |
| 文档门禁 / 快照 / 就绪收据 | `scripts/docs-gate.mjs` 头部注释（G1–G12）+ `skills/project-lifecycle/references/documentation.md` |
| 七阶段建树 / 档位判据 / 变更联动 | `skills/project-lifecycle/references/docs-seven-phase.md` |
| 变更记账 / CR / backlog / 旧治理文档迁移 | `skills/project-lifecycle/references/change-records.md` |
| 责任层 / 评审分级 / 轮次收敛 / 多代理组装 | `skills/project-lifecycle/references/layers.md` |
| 七阶段模板与写作规范 | `skills/project-lifecycle/references/doc-pipeline/README.md`（索引）+ `scripts/templates/` |
| 投放方式 / 安装矩阵 | `README.md`「安装」节 + `install.mjs` 头部注释 |
| 版本与变更记录 | `CHANGELOG.md` 顶部最新版本节 |

## 命令速查

```bash
# 仓库契约测试（唯一门禁）
node --test tests/
node --test skills/project-lifecycle/scripts/tests/

# 技能自带机检（对本仓库或任意目标仓库）
node skills/project-lifecycle/scripts/wiki-check.mjs .
node skills/project-lifecycle/scripts/docs-check.mjs .

# 投放演练（不写盘）
node install.mjs --dest <目标仓库> --check
node install.mjs --dest <目标仓库>
node install.mjs --user
```

## 完成定义（DoD）

- `node --test tests/` 全绿，贴真实输出。
- 改了技能正文 → 在 `tmp/` 演练目录跑过 `node install.mjs --dest <演练目录> --check` 无差异。
- 改了 `scripts/` → `node --test tests/docs-gate.test.mjs tests/docs-ready.test.mjs` 全绿。
- 行为 / 契约变化同步对应 `SKILL.md` 与 `CHANGELOG.md`。
- 本仓库不设 `docs/07-治理` 台账（显式缺省）：审查层由独立评审代理 + `tests/` + `CHANGELOG` 承担；M/L 变更的评审结论与证据落在 `CHANGELOG`。
