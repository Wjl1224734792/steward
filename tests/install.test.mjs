/**
 * install.mjs 契约：幂等、只报差异、--only 子集。
 */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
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
    assert.ok(existsSync(join(agents, 'skills', 'project-lifecycle', 'references', 'doc-pipeline', 'README.md')));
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

test('--dest 指向不存在的目录时拒绝（需 --create）', () => {
  const dir = mkdtempSync(join(tmpdir(), 'install-'));
  const missing = join(dir, 'typo-path');
  try {
    const r = run(['--dest', missing]);
    assert.equal(r.code, 2, '拼错路径应 exit 2 而不是静默建树');
    assert.match(r.stderr, /--create/);
    const r2 = run(['--dest', missing, '--create']);
    assert.equal(r2.code, 0, r2.stdout + r2.stderr);
    assert.ok(existsSync(join(missing, '.agents', 'skills', 'tdd', 'SKILL.md')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--only 有未匹配名字时告警但不失败；仓库 wiki 页不投放', () => {
  const dir = mkdtempSync(join(tmpdir(), 'install-'));
  try {
    const r = run(['--dest', dir, '--only', 'tdd,bogus']);
    assert.equal(r.code, 0, '部分未知名不应失败');
    assert.match(r.stderr, /未匹配的技能名.*bogus/);
    assert.ok(!existsSync(join(dir, '.agents', 'scripts', 'AGENTS.md')), 'scripts/AGENTS.md 是仓库 wiki，不该投放');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('目标侧遗留的旧技能目录会被 --check 报 EXTRA 且 exit 1', () => {
  const dir = mkdtempSync(join(tmpdir(), 'install-'));
  try {
    assert.equal(run(['--dest', dir]).code, 0);
    const stale = join(dir, '.agents', 'skills', 'docs-new');
    mkdirSync(stale, { recursive: true });
    writeFileSync(join(stale, 'SKILL.md'), '---\nname: docs-new\ndescription: leftover from an older release\n---\n', 'utf8');
    const r = run(['--dest', dir, '--check']);
    assert.equal(r.code, 1, '整目录残留应视为未同步');
    assert.match(r.stdout, /EXTRA\s+skills\/docs-new\//);
    assert.match(r.stdout, /未管理技能|不在投放集内/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
