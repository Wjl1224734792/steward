/**
 * install.mjs 契约：幂等、只报差异、--only 子集。
 */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = join(ROOT, 'install.mjs');

function run(args) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
  return { code: r.status, stdout: r.stdout, stderr: r.stderr };
}

test('项目级投放：写入 skills/ 与 scripts/，二次 --check 报已同步', () => {
  const dir = mkdtempSync(join(tmpdir(), 'install-'));
  try {
    const r1 = run(['--dest', dir]);
    assert.equal(r1.code, 0, r1.stdout + r1.stderr);
    const agents = join(dir, '.agents');
    assert.ok(existsSync(join(agents, 'skills', 'project-lifecycle', 'SKILL.md')));
    assert.ok(existsSync(join(agents, 'skills', 'docs-rules', 'references', 'doc-pipeline', 'README.md')));
    assert.ok(existsSync(join(agents, 'scripts', 'docs-gate.mjs')));
    assert.ok(existsSync(join(agents, 'scripts', 'templates', 'AGENTS.md')));
    const r2 = run(['--dest', dir, '--check']);
    assert.equal(r2.code, 0, '二次 check 应 0（已同步）');
    assert.match(r2.stdout, /已同步/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--check 在空目录上报差异并 exit 1', () => {
  const dir = mkdtempSync(join(tmpdir(), 'install-'));
  try {
    const r = run(['--dest', dir, '--check']);
    assert.equal(r.code, 1);
    assert.match(r.stdout, /MISSING/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--only 只装指定技能', () => {
  const dir = mkdtempSync(join(tmpdir(), 'install-'));
  try {
    const r = run(['--dest', dir, '--only', 'tdd']);
    assert.equal(r.code, 0, r.stdout + r.stderr);
    const names = readdirSync(join(dir, '.agents', 'skills'), { withFileTypes: true })
      .filter((e) => e.isDirectory()).map((e) => e.name);
    assert.deepEqual(names, ['tdd']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('用法错误 exit 2', () => {
  const r = run([]);
  assert.equal(r.code, 2);
});
