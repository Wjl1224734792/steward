/**
 * doc-check.test.mjs — 七阶段索引检查的端到端契约。
 *
 * 覆盖：新项目由 docs-gate init 建出的 07 活文档与 CR 索引不被 E-UNINDEXED 误报
 * （07 根层活文档由 docs/README 的目录行覆盖，CR 由 变更/README.md 单独索引）。
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';

const SCRIPTS = join(import.meta.dirname, '..', 'scripts');
const GATE = join(SCRIPTS, 'docs-gate.mjs');
const CHECK = join(SCRIPTS, 'doc', 'doc-check.mjs');
const T1 = ['CONSTITUTION', 'ARCHITECTURE', 'DECISIONS', 'RUNBOOK', 'CHANGELOG', 'HEALTH'];

function run(script, args) {
  const res = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  return { code: res.status, out: `${res.stdout ?? ''}${res.stderr ?? ''}` };
}

function write(root, rel, content) {
  const abs = join(root, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content, 'utf8');
}

test('doc-check accepts the 07 living docs and the CR index created by docs-gate init', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'doc-check-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  write(root, 'AGENTS.md', '# AGENTS\n\n文档地图见 docs/README.md，项目记忆见 docs/project/。\n');
  for (const name of T1) write(root, `docs/project/${name}.md`, `# ${name}\n\n摘要见正文。\n`);
  assert.equal(run(GATE, [root, 'init']).code, 0);
  const res = run(CHECK, [root]);
  assert.equal(res.code, 0, `新项目不应因 07 活文档或 CR 索引报 E-UNINDEXED：${res.out}`);
});

test('doc-check does not require a stale 评审记录/README.md to be indexed', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'doc-check-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  write(root, 'AGENTS.md', '# AGENTS\n\n文档地图见 docs/README.md。\n');
  for (const name of T1) write(root, `docs/project/${name}.md`, `# ${name}\n\n摘要见正文。\n`);
  assert.equal(run(GATE, [root, 'init']).code, 0);
  write(root, 'docs/07-治理/评审记录/README.md', '# 评审记录索引\n\n| 日期 | 主题 | 结论 | 文件 |\n|---|---|---|---|\n');
  const res = run(CHECK, [root]);
  assert.equal(res.code, 0, `评审记录/README.md 已停建，存量文件不应触发 E-UNINDEXED：${res.out}`);
});

test('doc-check skips dead links inside archived change records', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'doc-check-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  write(root, 'AGENTS.md', '# AGENTS\n\n文档地图见 docs/README.md。\n');
  for (const name of T1) write(root, `docs/project/${name}.md`, `# ${name}\n\n摘要见正文。\n`);
  assert.equal(run(GATE, [root, 'init']).code, 0);
  write(root, 'docs/07-治理/变更/archive/2026/CR-20260101-old.md', '# 旧 CR\n\n[已删契约](../../../../03-契约/已删.md)\n');
  const res = run(CHECK, [root]);
  assert.equal(res.code, 0, `归档 CR 正文只追加，不应因死链报错：${res.out}`);
});
