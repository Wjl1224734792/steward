<!-- 模板：变更记录（CR）。落位 docs/07-治理/变更/CR-YYYYMMDD-<ascii-slug>.md；规则见 ../../change-records.md -->

# CR-YYYYMMDD-<ascii-slug>

> 一变更一文件，文件名即 id。只放指针与证据，不复制 PRD/契约正文；状态字段可变，正文只追加。
> 索引由 `docs-gate <root> fix` 生成；待办与依赖用 `docs-gate <root> backlog [--topo]`。

```yaml
---
title: <变更标题>
type: feature              # feature | bug | chore | refactor | migration
affects: impl              # spec = 改动需求/契约/数据/页面口径/测试方案（必须过就绪门禁）；impl = 纯实现
status: proposed           # proposed | approved | doing | blocked | done | dropped
priority: P2               # P0 | P1 | P2 | P3
size: M                    # S | M | L（S 不建单；省略 = M，M/L 的 done 需 kind=change 评审）
updated: YYYY-MM-DD
# 以下按需填写：
# owner: <人/代理>
# batch: <PRD 批次号>
# depends: CR-YYYYMMDD-<slug>, CR-YYYYMMDD-<slug>
# spec: docs/03-契约/API.md#POST-/orders, docs/06-测试/黄金集.md#GT-12
# review: <逗号分隔的评审记录路径>  # affects=spec 至少一条 kind=docs；M/L 的 done 至少一条 kind=change，且全部 approved/blocking=0
# blocked_by: OP-NN | CR-YYYYMMDD-<slug> | <外部依赖>
# tracker: "#123"
---
```

## 问题与影响

谁受影响，现状为什么不行，不做的代价。

## 验收标准（AC）

- [ ] AC1：<输入/操作> → <可观察结果>
- [ ] AC2：

## 非目标

这次明确不做的事。

## 影响面与实施顺序

涉及文件/模块、先后依赖、并行注意；多人并行时列出 `spec` 指针防撞。

## 验证证据

真实命令、测试名、输出摘录（`status: done` 前必填）。

## 回滚

反向操作或 revert 边界。

<!-- type=bug 时必填以下三节；其它类型删除 -->
## 复现

最小复现步骤与频率。

## 根因

根因（不是现象）。

## 回归测试

锁住根因的测试文件名与用例名。
