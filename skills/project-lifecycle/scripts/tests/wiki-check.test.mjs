/**
 * wiki-check.test.mjs — wiki-check.mjs 行为契约（fixture 临时目录，零依赖）。
 * 运行：node --test <本目录>/
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../wiki-check.mjs', import.meta.url));

function run(root, ...extra) {
  const r = spawnSync(process.execPath, [SCRIPT, root, '--json', ...extra], { encoding: 'utf8' });
  let json = null;
  try { json = JSON.parse(r.stdout); } catch { /* 人读输出或崩溃 */ }
  return { code: r.status, json, stdout: r.stdout, stderr: r.stderr };
}

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'wiki-check-'));
  return {
    root,
    put(rel, content) {
      const p = join(root, rel);
      mkdirSync(join(p, '..'), { recursive: true });
      writeFileSync(p, content, 'utf8');
    },
    cleanup() { rmSync(root, { recursive: true, force: true }); },
  };
}

const ROOT_AGENTS = `# AGENTS.md — demo

## 子系统总图
| 模块 | 一句话职责 | 模块 wiki |
|---|---|---|
| backend/ | API | [backend/AGENTS.md](backend/AGENTS.md) |

## 命令速查
npm test
`;

const MODULE_AGENTS = `# backend AGENTS.md

> 定位：API。全局红线见根 AGENTS.md。

## 服务与功能（本模块 wiki 索引）
| 功能/服务 | 一句话职责 | 入口 | 关键依赖 | 详细文档 |
|---|---|---|---|---|
| 订单创建 | 落单 | \`src/order.ts:3\` | - | - |

## 数据资产（有 schema/SQL 的模块必写）
| 表/模型 | 用途 | schema 权威源 | 迁移位置 |
|---|---|---|---|
| orders | 订单 | \`db/schema.ts\` | \`db/migrations/\` |
`;

function cleanRepo(f) {
  f.put('AGENTS.md', ROOT_AGENTS);
  f.put('backend/AGENTS.md', MODULE_AGENTS);
  f.put('backend/package.json', '{"name":"backend"}');
  f.put('backend/src/order.ts', 'a\nb\nc\nd\n');
  f.put('backend/db/schema.ts', 'export const orders = {};\n');
  f.put('backend/db/migrations/.keep', '');
}

test('干净仓库通过（exit 0，无 error）', () => {
  const f = fixture();
  try {
    cleanRepo(f);
    const r = run(f.root);
    assert.equal(r.code, 0, r.stdout + r.stderr);
    assert.ok(r.json, '应有 --json 输出');
    assert.equal(r.json.errors.length, 0);
  } finally { f.cleanup(); }
});

test('缺根 AGENTS.md 报 error', () => {
  const f = fixture();
  try {
    cleanRepo(f);
    rmSync(join(f.root, 'AGENTS.md'));
    const r = run(f.root);
    assert.equal(r.code, 1);
    assert.ok(r.json.errors.some((e) => /AGENTS\.md/.test(e.msg)));
  } finally { f.cleanup(); }
});

test('模块目录缺 AGENTS.md 报 warning；总图指向不存在的模块页报 error', () => {
  const f = fixture();
  try {
    cleanRepo(f);
    f.put('frontend/package.json', '{"name":"frontend"}'); // 有 package.json 无 AGENTS
    const r = run(f.root);
    assert.ok(r.json.warnings.some((w) => /frontend/.test(w.msg)), '缺模块页应 warning');
    // 总图加一行指向不存在页面
    f.put('AGENTS.md', ROOT_AGENTS.replace('| backend/ | API | [backend/AGENTS.md](backend/AGENTS.md) |',
      '| backend/ | API | [backend/AGENTS.md](backend/AGENTS.md) |\n| ghost/ | x | [ghost/AGENTS.md](ghost/AGENTS.md) |'));
    const r2 = run(f.root);
    assert.equal(r2.code, 1);
    assert.ok(r2.json.errors.some((e) => /ghost/.test(e.msg)));
  } finally { f.cleanup(); }
});

test('功能表入口文件不存在报 error；行号越界仅 warning', () => {
  const f = fixture();
  try {
    cleanRepo(f);
    f.put('backend/AGENTS.md', MODULE_AGENTS.replace('src/order.ts:3', 'src/missing.ts:1'));
    const r = run(f.root);
    assert.equal(r.code, 1);
    assert.ok(r.json.errors.some((e) => /missing\.ts/.test(e.msg)));
    f.put('backend/AGENTS.md', MODULE_AGENTS.replace('src/order.ts:3', 'src/order.ts:999'));
    const r2 = run(f.root);
    assert.equal(r2.code, 0, '行号越界不应 error');
    assert.ok(r2.json.warnings.some((w) => /999|行号/.test(w.msg)));
  } finally { f.cleanup(); }
});

test('AGENTS 带 frontmatter 报 error；超预算报 warning（可覆盖）', () => {
  const f = fixture();
  try {
    cleanRepo(f);
    f.put('AGENTS.md', '---\nname: x\n---\n' + ROOT_AGENTS);
    const r = run(f.root);
    assert.equal(r.code, 1);
    assert.ok(r.json.errors.some((e) => /frontmatter/i.test(e.msg)));
    f.put('AGENTS.md', ROOT_AGENTS + '\n'.repeat(120));
    const r2 = run(f.root);
    assert.ok(r2.json.warnings.some((w) => /预算|100/.test(w.msg)));
    const r3 = run(f.root, '--budget-root', '300');
    assert.ok(!r3.json.warnings.some((w) => /预算.*root|根.*预算/.test(w.msg)), '覆盖后不应再报');
  } finally { f.cleanup(); }
});

test('用法错误 exit 2', () => {
  const r = run(join(tmpdir(), 'definitely-not-exist-' + Date.now()));
  assert.equal(r.code, 2);
});