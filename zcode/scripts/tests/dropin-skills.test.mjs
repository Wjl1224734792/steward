/**
 * 通用 harness 技能投放集契约（防漂移）。
 *
 * shared/skills/ 是「纯技能目录投放」的单一正文源（根 README「通用 harness 安装」节，
 * 现为 10 个技能）。两条护栏：
 *  1. docs-rules 投放版正文必须与 shared/skills/steward.body.md 的两个拆分小节
 *     （「T3 文档按需升级（」「文档流水线（」）逐字一致——它是主技能拆分产物的物化拷贝，
 *     改共享正文不同步这里，投放用户拿到的规范就会和三宿主包漂移；
 *  2. 投放清单里的每个技能都要有合法 frontmatter（name 与目录同名、description 非空），
 *     且不得残留 @@SLOT 标记——投放是纯目录复制，没有构建器替你渲染槽位。
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHARED_SKILLS = join(ROOT, 'shared', 'skills');
const DROPIN_SKILLS = [
  'systematic-debugging',
  'tdd',
  'verification-before-completion',
  'project-lifecycle',
  'docs-new',
  'docs-takeover',
  'docs-feature',
  'docs-review',
  'docs-rules',
  'docs-governance',
];
// 宿主耦合、刻意不投放的技能（SLOT / 设置页 / 插件脚本依赖）；新增 shared 技能时要显式归入其中一边。
const NOT_DROPPED = new Set(['agent-settings', 'using-steward']);

function sectionFrom(text, heading) {
  const start = text.indexOf(heading);
  assert.ok(start >= 0, `找不到小节标题：${heading}`);
  return text.slice(start).replace(/\n+$/, '') + '\n';
}

/** 归一化 checkout 伪影（CRLF / 行尾空白）与排版空行（连续 3+ 换行折叠为 2），只比对实质文字。 */
function normalize(text) {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\n+$/, '\n');
}

test('投放集十个技能齐全，frontmatter 合法且无槽位残留', () => {
  for (const name of DROPIN_SKILLS) {
    const file = join(SHARED_SKILLS, name, 'SKILL.md');
    assert.ok(existsSync(file), `缺投放技能 shared/skills/${name}/SKILL.md`);
    const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    const fm = text.match(/^---\n(name: (\S+)\n)?description: (.+)\n---\n/);
    assert.ok(fm, `${name}: frontmatter 缺 description`);
    if (fm[2] !== undefined) assert.equal(fm[2], name, `${name}: frontmatter name 与目录名不一致`);
    assert.ok(fm[3].trim().length > 20, `${name}: description 过短`);
    assert.ok(!text.includes('@@SLOT'), `${name}: 投放正文不得残留 @@SLOT 标记（投放没有构建器渲染）`);
  }
  // shared/skills 下新增技能必须显式归入投放清单或 NOT_DROPPED，防止「加了技能忘了投放口径」。
  for (const entry of readdirSync(SHARED_SKILLS, { withFileTypes: true })) {
    if (!entry.isDirectory() || DROPIN_SKILLS.includes(entry.name) || NOT_DROPPED.has(entry.name)) continue;
    assert.ok(
      !existsSync(join(SHARED_SKILLS, entry.name, 'SKILL.md')),
      `shared/skills/${entry.name}/ 是技能但不在投放清单：补进 DROPIN_SKILLS 并更新各 README，或加入 NOT_DROPPED 并说明理由`,
    );
  }
});

test('docs-rules 投放版与 steward.body.md 两个拆分小节逐字一致（防漂移）', () => {
  const body = readFileSync(join(SHARED_SKILLS, 'steward.body.md'), 'utf8');
  const start = body.indexOf('## T3 文档按需升级（');
  const end = body.indexOf('## Monorepo');
  assert.ok(start >= 0 && end > start, 'steward.body.md 缺文档流水线小节（拆分锚点被改？）');
  const expected = body.slice(start, end).replace(/@@SLOT\??:[^@]+@@\n?/g, '').replace(/\n+$/, '') + '\n';
  const materialized = readFileSync(join(SHARED_SKILLS, 'docs-rules', 'SKILL.md'), 'utf8');
  assert.equal(
    normalize(sectionFrom(materialized, '## T3 文档按需升级（')),
    normalize(expected),
    'docs-rules 投放版与 steward.body.md 拆分小节漂移——共享正文与物化拷贝要一起改',
  );
});

test('project-lifecycle 投放带 references/ 与 assets/', () => {
  for (const dir of ['references', 'assets']) {
    const full = join(SHARED_SKILLS, 'project-lifecycle', dir);
    assert.ok(existsSync(full), `缺 shared/skills/project-lifecycle/${dir}`);
    assert.ok(readdirSync(full).length > 0, `shared/skills/project-lifecycle/${dir} 是空目录`);
  }
});
