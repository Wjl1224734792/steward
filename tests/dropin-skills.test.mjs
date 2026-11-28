/**
 * 投放集契约（防漂移）。
 *
 * skills/ 是本仓库唯一正文源：四个技能必须是纯目录形态（SKILL.md + 可选
 * references/assets/scripts），frontmatter 合法，且不得残留任何宿主专有标记
 * ——投放是纯目录复制，没有构建器替你渲染槽位。
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SKILLS = join(ROOT, 'skills');

export const DROPIN_SKILLS = [
  'systematic-debugging',
  'tdd',
  'verification-before-completion',
  'project-lifecycle',
];

test('投放集四个技能齐全，frontmatter 合法且无槽位残留', () => {
  for (const name of DROPIN_SKILLS) {
    const file = join(SKILLS, name, 'SKILL.md');
    assert.ok(existsSync(file), `缺投放技能 skills/${name}/SKILL.md`);
    const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    const fm = text.match(/^---\n(name: (\S+)\n)?description: (.+)\n---\n/);
    assert.ok(fm, `${name}: frontmatter 缺 description`);
    if (fm[2] !== undefined) assert.equal(fm[2], name, `${name}: frontmatter name 与目录名不一致`);
    assert.ok(fm[3].trim().length > 20, `${name}: description 过短`);
    assert.ok(fm[3].length <= 1024, `${name}: description ${fm[3].length} 字符，超过 Agent Skills 规范上限 1024`);
    assert.ok(!text.includes('@@SLOT'), `${name}: 投放正文不得残留 @@SLOT 标记（投放没有构建器渲染）`);
    assert.ok(!/steward/i.test(text), `${name}: 投放正文不得出现宿主插件专有名词 steward`);
  }
});

test('skills/ 下不得有未登记的技能目录（防止加了技能忘了进投放清单）', () => {
  for (const entry of readdirSync(SKILLS, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    assert.ok(
      DROPIN_SKILLS.includes(entry.name),
      `skills/${entry.name}/ 未登记进投放清单：补进 DROPIN_SKILLS 并更新 README`,
    );
    assert.ok(existsSync(join(SKILLS, entry.name, 'SKILL.md')), `skills/${entry.name}/ 缺 SKILL.md`);
  }
});

test('project-lifecycle 投放带 references/ assets/ scripts/', () => {
  for (const dir of ['references', 'assets', 'scripts']) {
    const full = join(SKILLS, 'project-lifecycle', dir);
    assert.ok(existsSync(full), `缺 skills/project-lifecycle/${dir}`);
    assert.ok(readdirSync(full).length > 0, `skills/project-lifecycle/${dir} 是空目录`);
  }
});

test('门禁脚本齐全且零 npm 依赖（只 import node: 内置模块）', () => {
  const expected = [
    'docs-ready.mjs', 'docs-gate.mjs', 'doc-snapshot.mjs', 'take-over.mjs',
    'lib/docs-state.mjs',
    'doc/doc-init.mjs', 'doc/doc-check.mjs', 'doc/guard-naming.mjs',
  ];
  for (const rel of expected) {
    const abs = join(ROOT, 'scripts', rel);
    assert.ok(existsSync(abs), `缺 scripts/${rel}`);
    const text = readFileSync(abs, 'utf8');
    for (const m of text.matchAll(/from\s+'([^']+)'/g)) {
      const spec = m[1];
      assert.ok(
        spec.startsWith('node:') || spec.startsWith('./') || spec.startsWith('../'),
        `scripts/${rel} 引入了非内置依赖：${spec}`,
      );
    }
  }
  assert.ok(existsSync(join(ROOT, 'scripts', 'templates', 'AGENTS.md')), '缺 scripts/templates/AGENTS.md');
  assert.ok(readdirSync(join(ROOT, 'scripts', 'templates', 't3')).length > 0, 'scripts/templates/t3 是空目录');
});
