/**
 * docs-check.test.mjs — docs-check.mjs 行为契约（check / fix / snapshot）。
 * 运行：node --test <本目录>/
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../docs-check.mjs', import.meta.url));

function run(...args) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
  let json = null;
  try { json = JSON.parse(r.stdout); } catch { /* ignore */ }
  return { code: r.status, json, stdout: r.stdout, stderr: r.stderr };
}

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'docs-check-'));
  return {
    root,
    put(rel, content) {
      const p = join(root, rel);
      mkdirSync(join(p, '..'), { recursive: true });
      writeFileSync(p, content, 'utf8');
    },
    get(rel) { return readFileSync(join(root, rel), 'utf8'); },
    has(rel) { return existsSync(join(root, rel)); },
    cleanup() { rmSync(root, { recursive: true, force: true }); },
  };
}

const DOC_V1 = `---
read: task
version: v1.0
baseline: true
---
# 需求规格

正文。

## 修订记录
| 版本 | 日期 | 变更摘要 | 依据 | 拍板人 | 快照 |
|---|---|---|---|---|---|
| v1.0 | 2026-01-01 | 初版 | - | user | - |
`;

function baseRepo(f) {
  f.put('AGENTS.md', '# AGENTS.md\n\n索引：[docs/README.md](docs/README.md)\n');
  f.put('docs/README.md', '# 文档地图\n\n<!-- INDEX:BEGIN -->\n<!-- INDEX:END -->\n');
  f.put('docs/spec.md', DOC_V1);
}

// ---- check ----

test('check：干净仓库 exit 0', () => {
  const f = fixture();
  try {
    baseRepo(f);
    const r = run(f.root, '--json');
    assert.equal(r.code, 0, r.stdout + r.stderr);
    assert.equal(r.json.errors.length, 0);
  } finally { f.cleanup(); }
});

test('check：死链报 error', () => {
  const f = fixture();
  try {
    baseRepo(f);
    f.put('docs/spec.md', DOC_V1 + '\n见 [缺失](./nope.md)\n');
    const r = run(f.root, '--json');
    assert.equal(r.code, 1);
    assert.ok(r.json.errors.some((e) => /nope\.md/.test(e.msg)));
  } finally { f.cleanup(); }
});

test('check：frontmatter 非法（read 枚举 / dir 缺 scope）报 error', () => {
  const f = fixture();
  try {
    baseRepo(f);
    f.put('docs/a.md', '---\nread: sometimes\n---\n# A\n');
    f.put('docs/b.md', '---\nread: dir\n---\n# B\n');
    const r = run(f.root, '--json');
    assert.equal(r.code, 1);
    assert.ok(r.json.errors.some((e) => /read/.test(e.msg) && /a\.md/.test(e.file)));
    assert.ok(r.json.errors.some((e) => /scope/.test(e.msg) && /b\.md/.test(e.file)));
  } finally { f.cleanup(); }
});

test('check：空壳与占位符报 warning', () => {
  const f = fixture();
  try {
    baseRepo(f);
    f.put('docs/empty.md', '# 只有标题\n');
    f.put('docs/todo.md', '# T\n\n{{占位}}\n');
    const r = run(f.root, '--json');
    assert.ok(r.json.warnings.some((w) => /empty\.md/.test(w.file)));
    assert.ok(r.json.warnings.some((w) => /todo\.md/.test(w.file)));
  } finally { f.cleanup(); }
});

test('check：孤儿页（无入链）报 warning', () => {
  const f = fixture();
  try {
    baseRepo(f);
    f.put('docs/orphan.md', '# 孤儿\n\n内容。\n');
    const r = run(f.root, '--json');
    assert.ok(r.json.warnings.some((w) => /orphan\.md/.test(w.file) && /孤儿|入链/.test(w.msg)));
  } finally { f.cleanup(); }
});

test('check：归档 CR 的死链不报（正文只追加、不可改）', () => {
  const f = fixture();
  try {
    baseRepo(f);
    f.put('docs/07-治理/变更/archive/2026/CR-20260101-old.md', '# 旧 CR\n\n[已删契约](../../../../03-契约/已删.md)\n');
    const r = run(f.root, '--json');
    assert.equal(r.code, 0, r.stdout + r.stderr);
  } finally { f.cleanup(); }
});

test('check：docs-gate 的 {version,snapshots} manifest 不误报', () => {
  const f = fixture();
  try {
    baseRepo(f);
    const body = '---\nstatus: archived\nversion: v0.9\nsuperseded-by: ../spec.md\n---\n\n# 旧版\n\n正文。\n';
    f.put('docs/history/spec-v0.9.md', body);
    const sha = createHash('sha256').update(readFileSync(join(f.root, 'docs/history/spec-v0.9.md'))).digest('hex');
    f.put('docs/history/manifest.json', `${JSON.stringify({ version: 1, snapshots: { 'spec-v0.9.md': { sha256: sha, bytes: body.length, takenAt: '2026-01-01' } } }, null, 2)}\n`);
    const r = run(f.root, '--json');
    assert.equal(r.code, 0, r.stdout + r.stderr);
    assert.ok(!r.json.errors.some((e) => /manifest 条目文件不存在/.test(e.msg)), r.stdout);
  } finally { f.cleanup(); }
});

test('check：超预算报 warning，--budget 覆盖', () => {
  const f = fixture();
  try {
    baseRepo(f);
    f.put('docs/big.md', '# Big\n' + 'x\n'.repeat(450));
    const r = run(f.root, '--json');
    assert.ok(r.json.warnings.some((w) => /big\.md/.test(w.file) && /预算/.test(w.msg)));
    const r2 = run(f.root, '--json', '--budget', '500');
    assert.ok(!r2.json.warnings.some((w) => /big\.md/.test(w.file) && /预算/.test(w.msg)), '覆盖后不应再报预算');
  } finally { f.cleanup(); }
});

// ---- fix ----

test('fix：重建索引区块且幂等', () => {
  const f = fixture();
  try {
    baseRepo(f);
    const r1 = run(f.root, 'fix', '--json');
    assert.equal(r1.code, 0, r1.stdout + r1.stderr);
    const idx = f.get('docs/README.md');
    assert.ok(idx.includes('spec.md'), '索引应含 spec.md');
    const r2 = run(f.root, 'fix', '--json');
    assert.equal(r2.code, 0);
    assert.equal(f.get('docs/README.md'), idx, '二次 fix 不应改变内容');
  } finally { f.cleanup(); }
});

// ---- snapshot ----

test('fix：不把 变更/ 写进 docs/README 索引区块', () => {
  const f = fixture();
  try {
    baseRepo(f);
    f.put('docs/07-治理/变更/CR-20260101-demo.md', '---\ntitle: 演示\ntype: chore\naffects: impl\nstatus: doing\nupdated: 2026-01-01\n---\n\n## 问题与影响\n\n演示。\n');
    const r = run(f.root, 'fix', '--json');
    assert.equal(r.code, 0, r.stdout + r.stderr);
    assert.ok(!f.get('docs/README.md').includes('变更/CR-'), 'CR 由 变更/README.md 单独索引，不进 docs/README 区块');
  } finally { f.cleanup(); }
});

test('snapshot：快照+bump+索引+manifest，版本与修订表一致', () => {
  const f = fixture();
  try {
    baseRepo(f);
    const r = run(f.root, 'snapshot', 'docs/spec.md', '--next', 'v1.1', '--note', '阈值调整', '--ref', 'ADR-x', '--by', 'user', '--json');
    assert.equal(r.code, 0, r.stdout + r.stderr);
    assert.ok(f.has('docs/history/spec-v1.0.md'), '快照文件应存在');
    const snap = f.get('docs/history/spec-v1.0.md');
    assert.ok(/status:\s*archived/.test(snap));
    assert.ok(/superseded-by:.*spec\.md/.test(snap));
    const cur = f.get('docs/spec.md');
    assert.ok(/version:\s*v1\.1/.test(cur), '现版应 bump');
    assert.ok(/\|\s*v1\.1\s*\|/.test(cur), '修订表应有新行');
    const histIdx = f.get('docs/history/README.md');
    assert.ok(/v1\.0/.test(histIdx), '历史索引应有旧版本行');
    // 位置断言：索引行必须在表头与分隔行之后（防「写到标题之上」畸形表）
    const idxLines = histIdx.split('\n');
    const headerAt = idxLines.findIndex((l) => l.includes('版本 |'));
    const rowAt = idxLines.findIndex((l) => /^\|\s*v1\.0\s*\|/.test(l));
    const titleAt = idxLines.findIndex((l) => /^#\s/.test(l));
    assert.ok(headerAt >= 0, '应有表头');
    assert.ok(titleAt >= 0 && headerAt > titleAt, '表头应在标题之后');
    assert.ok(rowAt > headerAt, '版本索引数据行应在表头之后，实际行号 ' + rowAt);
    const manifest = JSON.parse(f.get('docs/history/manifest.json'));
    const entry = manifest['spec-v1.0.md'] ?? Object.values(manifest).find((e) => /spec-v1\.0/.test(JSON.stringify(e)));
    assert.ok(entry, 'manifest 应有条目');
    const sha = createHash('sha256').update(readFileSync(join(f.root, 'docs/history/spec-v1.0.md'))).digest('hex');
    assert.ok(JSON.stringify(manifest).includes(sha), 'manifest 哈希应与磁盘一致');
    // check 应通过（版本与修订表一致、快照哈希正常）
    const c = run(f.root, '--json');
    assert.equal(c.code, 0, c.stdout + c.stderr);
  } finally { f.cleanup(); }
});

test('snapshot：幂等（version 已等于 --next 且哈希一致 → skip exit 0）', () => {
  const f = fixture();
  try {
    baseRepo(f);
    run(f.root, 'snapshot', 'docs/spec.md', '--next', 'v1.1', '--note', 'x');
    const before = f.get('docs/spec.md');
    const r = run(f.root, 'snapshot', 'docs/spec.md', '--next', 'v1.1', '--json');
    assert.equal(r.code, 0);
    assert.equal(f.get('docs/spec.md'), before, '幂等不应改文件');
    assert.ok(/skip/i.test(r.stdout));
  } finally { f.cleanup(); }
});

test('snapshot：缺 version 报错 exit 1；--next 非法 exit 2', () => {
  const f = fixture();
  try {
    baseRepo(f);
    f.put('docs/nover.md', '# 无版本\n');
    const r = run(f.root, 'snapshot', 'docs/nover.md', '--next', 'v1.0');
    assert.equal(r.code, 1);
    const r2 = run(f.root, 'snapshot', 'docs/spec.md', '--next', 'banana');
    assert.equal(r2.code, 2);
  } finally { f.cleanup(); }
});

test('check：版本三处不一致报 error；快照哈希被篡改报 error', () => {
  const f = fixture();
  try {
    baseRepo(f);
    run(f.root, 'snapshot', 'docs/spec.md', '--next', 'v1.1', '--note', 'x');
    // 篡改现版 version
    f.put('docs/spec.md', f.get('docs/spec.md').replace('version: v1.1', 'version: v9.9'));
    const r = run(f.root, '--json');
    assert.ok(r.json.errors.some((e) => /一致|version/i.test(e.msg)));
    // 恢复 version，篡改快照
    f.put('docs/spec.md', f.get('docs/spec.md').replace('version: v9.9', 'version: v1.1'));
    f.put('docs/history/spec-v1.0.md', f.get('docs/history/spec-v1.0.md') + '\n手改一行\n');
    const r2 = run(f.root, '--json');
    assert.ok(r2.json.errors.some((e) => /哈希|sha256|manifest/i.test(e.msg)));
  } finally { f.cleanup(); }
});

test('用法错误 exit 2', () => {
  const r = run(join(tmpdir(), 'definitely-not-exist-' + Date.now()));
  assert.equal(r.code, 2);
});

test('snapshot 缺 --next exit 2；连续两次快照行序正确', () => {
  const f = fixture();
  try {
    baseRepo(f);
    assert.equal(run(f.root, 'snapshot', 'docs/spec.md').code, 2, '缺 --next 应 exit 2');
    run(f.root, 'snapshot', 'docs/spec.md', '--next', 'v1.1', '--note', 'a', '--json');
    f.put('docs/spec.md', f.get('docs/spec.md').replace(/version: v1\.1/, 'version: v1.1'));
    const r2 = run(f.root, 'snapshot', 'docs/spec.md', '--next', 'v1.2', '--note', 'b', '--json');
    assert.equal(r2.code, 0, r2.stdout + r2.stderr);
    const lines = f.get('docs/history/README.md').split('\n');
    const headerAt = lines.findIndex((l) => l.includes('版本 |'));
    const v10 = lines.findIndex((l) => /^\|\s*v1\.0\s*\|/.test(l));
    const v11 = lines.findIndex((l) => /^\|\s*v1\.1\s*\|/.test(l));
    assert.ok(headerAt >= 0 && v10 > headerAt, 'v1.0 行在表头之后');
    assert.ok(v11 > v10, 'v1.1 行应在 v1.0 之后（追加不前置）');
  } finally { f.cleanup(); }
});

test('fix 无 docs/ 目录时 exit 0 且给出提示', () => {
  const f = fixture();
  try {
    f.put('AGENTS.md', '# A\n');
    const r = run(f.root, 'fix', '--json');
    assert.equal(r.code, 0);
    assert.ok(r.json.warnings.some((w) => /docs\/ 目录/.test(w.msg)), '应提示未发现 docs/');
  } finally { f.cleanup(); }
});

test('--budget=50 等号形式生效', () => {
  const f = fixture();
  try {
    baseRepo(f);
    f.put('docs/big.md', '# Big\n' + 'x\n'.repeat(450));
    const r = run(f.root, '--json', '--budget=500');
    assert.ok(!r.json.warnings.some((w) => /big\.md/.test(w.file) && /预算/.test(w.msg)));
    const r2 = run(f.root, '--json', '--budget=50');
    assert.ok(r2.json.warnings.some((w) => /big\.md/.test(w.file) && /预算/.test(w.msg)));
  } finally { f.cleanup(); }
});