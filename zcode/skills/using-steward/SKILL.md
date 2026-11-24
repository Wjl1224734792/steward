---
name: using-steward
description: Steward 技能路由。当用户不知道用 Steward 的哪个入口/技能、问「该用哪个模式/从哪开始」、或在功能交付、Bug 修复、只出计划、维护、接手、文档流水线、项目全生命周期、主代理直接执行（inline）、调试、TDD、完成前验证之间做选择时，先读本技能做路由。Use when the user is unsure which Steward mode or skill to use, or asks where to start.
---

<!-- 由 zcode/scripts/build.mjs 从 shared/ + host/zcode/ 生成，请勿手改；改源后重跑 build.mjs。 -->

# Steward 技能路由（不知道用哪个时先读这个）

> 本技能只做路由，不替代主技能。选定入口后按对应技能/命令执行；不要把路由本身当成流程，也不要新造角色。

## 先判断：这是哪类事？

| 用户意图 | 路由 | 要点 |
|---|---|---|
| 开发新功能 / 改现有功能 | `/steward <需求>` | 主技能；S/M/L 定级，M/L 走计划批准门 |
| 修 Bug / 行为不对 | `/steward:fix <Bug>` | B0–B3 分流；B2/B3 先写失败测试 |
| 只要方案，先别动手 | `/steward:plan <需求>` | 到批准门停止，不实施 |
| 想让我直接做 / 别派子代理 | `/steward:inline <需求>` | 仅 S / B3 / 维护小修；M 需显式要求；L 与 B0/B1/B2 禁止 |
| 维护 / 体检 / 还债 | `/steward:maintain` | 八类扫描 → backlog → 小修 → HEALTH |
| 接手存量项目（开发侧） | `/steward:take-over` | 先盘点后动手 |
| 新建项目 / 从零搭文档基线 | `/steward:docs-new` | docTier=3；建树 01→07 → 机检 → 独立评审 → 签发收据 |
| 接手存量仓库补文档 | `/steward:docs-takeover` | docTier=3；先盘点落位再按缺口补齐（只建文档基线，与开发侧 `/steward:take-over` 区分） |
| 单个功能 / 需求变更要动哪些文档 | `/steward:docs-feature` | docTier=3；SSOT 影响面扫描 → 只改受影响阶段（其余显式 na） |
| 审查文档 / 文档齐了吗 / 能不能开工 | `/steward:docs-review` | docTier=3；机检 → reviewer 全新实例评审 → 签发收据 |
| 文档越写越长要拆分 / 归档 / 版本快照 | `steward:docs-governance` | docTier=3 增量层，按需加载技能 |
| 需求模糊 / 不知道从哪开始 | `/steward:plan` 或 Stage 0.1 | 最多 3 个 P0 问题；S 级不追问 |
| 配置子代理模型 / 思考强度 | `steward:agent-settings` | ZCode 用宿主默认模型；按角色换模型请到 MiniMax 宿主 |
| 新项目全流程 / 长期维护 / 交接，要全生命周期纪律 | `steward:project-lifecycle` | 勘察→立约→小步实施→复跑验证→落档交接；零脚本纯指令，与主技能流程互补 |

## 轻量技能什么时候加载

| 信号 | 加载 |
|---|---|
| Bug 说不通、要复现 / 缩小 / 根因 | `steward:systematic-debugging` |
| 实现或修 Bug 要测试先行 | `steward:tdd` |
| 准备说「完成 / 修好了 / 全绿」 | `steward:verification-before-completion` |
| 想改子代理用的模型 / 思考强度 | `steward:agent-settings` |
| 新项目起步 / 长期维护 / 交接，要全生命周期纪律 | `steward:project-lifecycle` |

派单时在 prompt 里点名「加载 `steward:xxx` 并遵守」；不要默认塞给所有任务。

## 三条纪律

1. **不新造角色/流程**：只用 7 个角色 + 6 个轻量技能（含本路由、子代理模型配置与项目全生命周期）+ 主技能；需要新角色先给方案，不直接加。
2. **S 级直接做**：≤3 文件、单层、无 UI / 无 schema，可走 inline（主技能「执行模式」节；用户要求或配置 `execution.mode: "inline"`），不派全员、不建深文档；计划与 verify 仍不可省。
3. **不确定就先走只出计划模式**：先把方案 / 影响面 / 风险摆出来，再决定做不做；不要猜着写。

## 反例

- 用户说「加个按钮」就直接写代码：没定级、没看 UI 约定、没走计划门。
- 明明是 Bug 却走 feature 六阶段：复现和失败测试都缺。
- 一上来派 7 个角色：S 级也开批准门，流程税高于改动本身。
- 把 inline 当免检：跳过计划、baseline 或 verify，自己写又自己判通过。
- 不知道用哪个就硬猜一个模式：不读本表、不说明假设。

## 边界

- 本技能只做「把用户带到正确入口」，不执行流程；路由表与主技能冲突时以主技能正文为准。
- 需求澄清（Stage 0.1）是主技能内的一节；文档流水线在 docTier=3 有四个独立入口——新建项目 `steward:docs-new` / 接手存量 `steward:docs-takeover` / 单个功能与需求变更 `steward:docs-feature` / 审查与闭环 `steward:docs-review`（规范总库 `steward:docs-rules`，治理增量层 `steward:docs-governance`），按路由表选，流程在各入口技能正文。
