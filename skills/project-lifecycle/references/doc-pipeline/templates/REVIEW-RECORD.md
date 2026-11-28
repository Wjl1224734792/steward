<!-- 来源：eng-doc-pipeline templates.md（2026-10-28 快照）；改编记录见 ../PROVENANCE.md -->

<!-- 模板：REVIEW-RECORD.md -->

## 评审记录模板（`docs/07-治理/评审记录/评审记录-YYYYMMDD-<主题>.md`）

> 一份记录同时服务两类评审：`kind=docs`（文档就绪，跨文档，供 `docs-ready approve`）与 `kind=change`（本次变更，供 G12）。分级、轮次与终止条件见 [layers.md §5](../../layers.md)。

```markdown
# 评审记录：<主题> ｜ YYYY-MM-DD

## 结论（先行）
<可 / 修复后可 / 不可>。评审范围：<N 份文档 / 本次变更 diff>；独立性：<独立上下文 / 同上下文（不计轮）>。

## 一、Findings

| id | severity | 位置（file:line） | 问题 | 根因 | 处置 | 判别证据 |
|---|---|---|---|---|---|---|
| F1 | critical/high/medium/low | <file:line> | <问题> | <根因> | 修 / 需拍板 / 延（OP-01） / 接受（理由） | 红：<命令与失败断言>；绿：<命令> |

> critical/high = blocking。medium/low 必须落 `开放项.md` 或 S 级 CR 的 id；无 id 不算延期。

## 二、需拍板项（仅处置 = 需拍板）

| id | 分歧 | 选项 A/B 与影响 | 拍板结果 |
|---|---|---|---|

## 三、轮次

| 轮次 | 日期 | 独立性 | 新增 blocking | 已修 | 延期 | 未决 blocking |
|---|---|---|---|---|---|---|
| R1 | YYYY-MM-DD | 独立 / 同上下文 | 0 | 0 | 0 | 0 |

> 终止：未决 blocking=0，且最近连续两轮（含首轮）新增 blocking=0。

## 四、关键数字清点
<实体数 / 模块数 / 用例数 / 参数值 —— 各文档间是否一致>

## 五、遗留开放项
<只引用 `开放项.md` 的 OP 编号，不复制正文>

<!-- 机读块：docs-ready approve 与 docs-gate G12 只认这里；status 只有 approved / changes-requested，blocking 必须等于未决 critical+high 数 -->
<!-- docs-review:begin -->
{"status":"<approved|changes-requested>","blocking":<数字>,"scope":"<new|takeover|feature>","kind":"<docs|change>","reviewedAt":"<ISO8601>"}
<!-- docs-review:end -->
```
