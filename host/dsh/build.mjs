#!/usr/bin/env node
/**
 * DSH 侧 Steward 构建器（只作用于 DSH 侧）。
 *
 * 输入（只读）：
 *   - shared/skills/、shared/agents/            技能与角色共享正文（含 @@SLOT@@）
 *   - host/dsh/                                 DSH 宿主片段、插件代码、清单、locale、icon、roles.json
 *   - shared/scripts/                           门禁脚本 / 模板 / 文档流水线（只读复制；单一正文源）
 *   - zcode/skills/steward/references/          技能参考库（只读复制；不随脚本单源迁移）
 * 输出（唯一写入目标）：
 *   - dsh/                                      DSH 插件包（提交到仓库）
 *
 * 本脚本**不修改** zcode/、minimax/、shared/、zcode/scripts/：DSH 侧任务与另外两个宿主完全隔离。
 * 门禁脚本的单一正文源在 shared/scripts/（v1.1.0 起），本脚本自 v1.1.0 起**不再读取** zcode/scripts/；
 * 仍从 zcode/skills/steward/references/ 复制文档流水线参考库。参考库保留在 ZCode 侧，本次未迁。
 * 共享正文里少数 ZCode/MiniMax 事实（agent-config.mjs / build.mjs 脚本行、MCP 检索栈、
 * 可视化配置入口）在 DSH 输出里由本脚本按行替换，不改共享源。
 *
 * 用法：
 *   node host/dsh/build.mjs            # 同步包文件 + 渲染技能/角色 + 生成清单
 *   node host/dsh/build.mjs --check    # 只校验不写（不一致即 exit 1）
 *   node host/dsh/build.mjs --json     # 机读结果
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

const here = import.meta.dirname ?? process.cwd();
const root = resolve(here, '..', '..');
const hostDir = here;
const shared = join(root, 'shared');
const zc = join(root, 'zcode');
const outDir = join(root, 'dsh');
const checkOnly = process.argv.includes('--check');
const asJson = process.argv.includes('--json');

if (!existsSync(shared) || !existsSync(zc)) {
  console.error('[dsh-build] 本脚本只用于 Steward 源码仓库构建（需要 shared/ 与 zcode/）；插件安装目录无需运行。');
  process.exit(2);
}

const AGENTS = ['pm', 'architect', 'backend-dev', 'frontend-dev', 'qa-engineer', 'browser-tester', 'reviewer'];
const LIGHT_SKILLS = [
  'systematic-debugging',
  'tdd',
  'verification-before-completion',
  'using-steward',
  'agent-settings',
  'docs-governance',
  // 文档四个入口：新建项目 / 接手存量 / 单个功能 / 审查。正文单一源在 shared/skills（与通用投放同源），DSH 不再整篇覆盖。
  'docs-new',
  'docs-takeover',
  'docs-feature',
  'docs-review',
  // 宿主无关纯指令技能（通用投放集成员）：正文 shared/skills，随包资源见 SKILL_RESOURCES。
  'project-lifecycle',
];
const SKILL_COUNT = 14;
// 技能随包资源：shared/skills/<skill>/<dir>/ 递归同步进包，避免正文相对链接断链（对齐 zcode 侧 HOST_SKILL_RESOURCES）。
const SKILL_RESOURCES = { 'project-lifecycle': ['references', 'assets', 'scripts'] };
const SKIP_SCRIPTS = new Set(['agent-config.mjs', 'agent-config-core.mjs', 'trigger.mjs', 'build.mjs']);

const errors = [];
const warnings = [];
const synced = [];
const generated = [];
const targets = [];

function readText(p) {
  return existsSync(p) ? readFileSync(p, 'utf8').replace(/\r\n/g, '\n') : null;
}

function fmOf(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return m ? m[1] : null;
}

function fmField(fm, key) {
  const m = (fm ?? '').match(new RegExp(`^${key}:[ \\t]*(.+)$`, 'm'));
  return m ? m[1].trim().replace(/^(['"])(.*)\1$/, '$2') : '';
}

function frontmatterErrors(file, text) {
  const fm = fmOf(text);
  if (!fm) return [`[${file}] 缺 frontmatter（--- 块）`];
  const errs = [];
  if (!/^name:\s*\S/m.test(fm)) errs.push(`[${file}] frontmatter 缺 name`);
  if (!/^description:\s*\S/m.test(fm)) errs.push(`[${file}] frontmatter 缺 description`);
  return errs;
}

const BANNER = '<!-- 由 host/dsh/build.mjs 从 shared/ + host/dsh/ 生成，请勿手改；改源后重跑 node host/dsh/build.mjs。 -->';

function renderSlots(text, label) {
  const use = (slot, optional) => {
    const frag = readText(join(hostDir, `${slot}.md`));
    if (frag === null) {
      if (!optional) errors.push(`[render] ${label}：缺必填片段 host/dsh/${slot}.md`);
      return null;
    }
    return frag.replace(/\n+$/, '');
  };
  const lines = [];
  for (const line of text.split('\n')) {
    const only = line.match(/^\s*@@SLOT(\?)?:([^@]+)@@\s*$/);
    if (only) {
      const frag = use(only[2].trim(), Boolean(only[1]));
      if (frag) lines.push(frag);
      continue;
    }
    lines.push(line.replace(/@@SLOT(\?)?:([^@]+)@@/g, (m, q, slot) => use(slot.trim(), Boolean(q)) ?? ''));
  }
  const rendered = lines.join('\n');
  if (rendered.includes('@@SLOT')) errors.push(`[render] ${label}：渲染后仍残留 @@SLOT（片段内含槽位或标记写法错误）`);
  return rendered;
}

function assemble(fm, body) {
  const head = fm.replace(/\n+$/, '');
  const text = body.replace(/^\n+/, '').replace(/\n+$/, '');
  return `${head}\n\n${BANNER}\n\n${text}\n`;
}

/**
 * 主技能按需拆分：inline 执行模式与文档规范总库单独成技能，主技能里只留一行指针。
 * 正文仍来自 shared/（不复制、不改共享源），拆分只发生在 DSH 生成物里。
 * 文档的四个**入口**（docs-new / docs-takeover / docs-feature / docs-review）是
 * host/dsh 独占技能，不在这里拆：它们承载流程与出口判据，docs-rules 只放规范正文。
 */
const SPLIT_RULES = [
  {
    skill: 'inline',
    headings: ['## 执行模式（'],
    pointer: '> **直接执行（inline）已拆出**：需要时加载 `inline` 技能（适用范围 / 硬动作 / 反模式都在里面；S、B3、维护小修可直接用，M 需显式要求，L 与 B0/B1/B2 禁止）。',
  },
  {
    skill: 'docs-rules',
    headings: ['## T3 文档按需升级（', '## 文档流水线（'],
    pointer: '> **文档规范已拆出**：文档入口是 `docs-new`（新建项目）/ `docs-takeover`（接手存量）/ `docs-feature`（单个功能与需求变更），审查是 `docs-review`；规范正文、SSOT 地图、联动表与模板索引在 `docs-rules` 技能里。',
  },
];

/**
 * Split recognized `## ` sections out of the main skill body.
 * @param {string} text rendered main skill body.
 * @returns {{ core: string, sections: Record<string, string[]> }} core body and extracted sections.
 */
function splitModeSections(text) {
  const blocks = [];
  let current = { heading: '', lines: [] };
  for (const line of text.split('\n')) {
    if (line.startsWith('## ')) {
      blocks.push(current);
      current = { heading: line, lines: [line] };
      continue;
    }
    current.lines.push(line);
  }
  blocks.push(current);

  const sections = Object.fromEntries(SPLIT_RULES.map((rule) => [rule.skill, []]));
  const pointed = new Set();
  const core = [];
  for (const block of blocks) {
    const rule = SPLIT_RULES.find((candidate) => candidate.headings.some((heading) => block.heading.startsWith(heading)));
    if (rule === undefined) {
      core.push(...block.lines);
      continue;
    }
    sections[rule.skill].push(...block.lines);
    if (!pointed.has(rule.skill)) {
      core.push(rule.pointer, '');
      pointed.add(rule.skill);
    }
  }
  const coreText = core.join('\n').replace(/\n{3,}/g, '\n\n');
  return { core: coreText, sections };
}

function withBanner(fullText) {
  const m = fullText.match(/^---\n[\s\S]*?\n---\n/);
  if (!m) return `${BANNER}\n\n${fullText.replace(/^\n+/, '').replace(/\n+$/, '')}\n`;
  const head = m[0].replace(/\n+$/, '');
  const rest = fullText.slice(m[0].length).replace(/^\n+/, '').replace(/\n+$/, '');
  return `${head}\n\n${BANNER}\n\n${rest}\n`;
}

/**
 * 共享正文里属于 ZCode/MiniMax 事实、但 DSH 需要不同表述的行，在这里按行替换；
 * 只改 DSH 生成物，不改 shared/。
 */
function dshRewrite(text, label) {
  const lines = [];
  for (const line of text.split('\n')) {
    if (line.startsWith('| `agent-config.mjs')) continue; // DSH 没有该脚本：路由走项目 steward.config.json
    if (line.startsWith('| `build.mjs')) continue; // DSH 构建器是 host/dsh/build.mjs，不随包提供
    if (line.startsWith('**检索工具栈（宿主 MCP')) {
      lines.push('**检索工具栈（DSH 宿主工具，团队全员继承可用）**：`web_search`（网页搜索）、`web_fetch`（抓取正文）、`research`（多来源证据包）、`platform_search`（GitHub / V2EX / B站 / Reddit 等站点内搜索）、`domain_search`（包 / 论文 / 漏洞 / 金融等垂直源）。各角色的查证纪律已写进自身提示词；这些工具不可用时如实标注「检索不可用」，不阻塞流程，不得凭记忆臆造 API。');
      continue;
    }
    if (line.includes('**可视化配置入口**')) {
      lines.push('- **配置入口**：用户要「看得见、改得动」子代理的模型与思考强度时，加载 `steward:agent-settings` 技能。两个入口：① **设置 → Steward** 的模型表格逐角色选 provider / model / effort——写的是原生 Config（namespace `steward`）；运行情况去**会话标题栏 Steward 图标打开的右侧栏看板**（每会话一份，首次派发自动打开）看；② 项目根 `steward.config.json` 的 `modelRouting.<role>`（**优先级更高**，跟代码一起进仓库），改完跑 `scripts/validate-config.mjs` 校验。本插件不带 `steward_config` 工具。**不要凭记忆写模型名**（模型不存在会在派发时直接失败）。');
      continue;
    }
    if (line.startsWith('## 调度规则（')) {
      const board = readText(join(hostDir, 'skills/steward/board.md'));
      if (board === null) errors.push('[render] 缺 host/dsh/skills/steward/board.md（任务板协议）');
      else lines.push(board.replace(/\n+$/, ''), '');
      lines.push(line);
      continue;
    }
    lines.push(line);
  }
  if (lines.join('\n') === text) warnings.push(`[render] ${label}：DSH 行替换没有命中任何目标行（共享正文可能已改，检查 build.mjs 的 dshRewrite）`);
  return lines.join('\n');
}

/**
 * 角色正文里属于 ZCode/MiniMax 事实的检索纪律行（优先宿主 MCP / context7），
 * DSH 没有这些 MCP，按行替换成 DSH 原生检索与「读依赖源码」口径，保留原编号。
 */
function dshAgentRewrite(text) {
  const lines = [];
  for (const line of text.split('\n')) {
    if (line.includes('context7') || line.includes('宿主 MCP') || line.includes('MCP 不可用')) {
      const prefix = line.match(/^\s*\d+\.\s*/);
      lines.push(`${prefix === null ? '- ' : prefix[0]}库/框架 API 拿不准时先查证再写：优先读仓库既有用法与依赖源码（node_modules 类型定义），其次用 \`web_search\` / \`web_fetch\` 查官方文档或 \`research\` 做多来源核对——绝不凭记忆臆造 API；检索不可用时如实标注并直接读仓库。`);
      continue;
    }
    lines.push(line);
  }
  return lines.join('\n');
}

// --- 1. 渲染技能 / 角色 ---
{
  const fm = readText(join(hostDir, 'skills/steward/frontmatter.md'));
  const body = readText(join(shared, 'skills/steward.body.md'));
  if (fm === null) errors.push('[render] 缺 host/dsh/skills/steward/frontmatter.md');
  if (body === null) errors.push('[render] 缺 shared/skills/steward.body.md');
  if (fm !== null && body !== null) {
    const rendered = dshRewrite(renderSlots(body, 'skills/steward'), 'skills/steward');
    const split = splitModeSections(rendered);
    targets.push({ out: join(outDir, 'skills/steward/SKILL.md'), text: assemble(fm, split.core) });
    for (const rule of SPLIT_RULES) {
      const skillFm = readText(join(hostDir, 'skills', rule.skill, 'frontmatter.md'));
      if (skillFm === null) { errors.push(`[render] 缺 host/dsh/skills/${rule.skill}/frontmatter.md`); continue; }
      const section = (split.sections[rule.skill] ?? []).join('\n').replace(/^\n+/, '').replace(/\n+$/, '');
      if (section === '') {
        errors.push(`[split] ${rule.skill}：没在主技能正文里找到要拆的小节（共享正文标题可能已改，检查 build.mjs 的 SPLIT_RULES）`);
        continue;
      }
      targets.push({ out: join(outDir, 'skills', rule.skill, 'SKILL.md'), text: assemble(skillFm, section) });
    }
  }

  for (const s of LIGHT_SKILLS) {
    // 宿主可整体覆盖一个小技能（正文与入口是宿主事实，不适合槽位拼接）；否则用 shared 正文。
    const override = readText(join(hostDir, 'skills', s, 'SKILL.md'));
    const src = override ?? readText(join(shared, 'skills', s, 'SKILL.md'));
    if (src === null) { errors.push(`[render] 缺 shared/skills/${s}/SKILL.md`); continue; }
    targets.push({ out: join(outDir, 'skills', s, 'SKILL.md'), text: withBanner(renderSlots(src, `skills/${s}`)) });
  }

  for (const a of AGENTS) {
    const afm = readText(join(hostDir, 'agents', `${a}.frontmatter.md`));
    const abody = readText(join(shared, 'agents', `${a}.body.md`));
    if (afm === null) { errors.push(`[render] 缺 host/dsh/agents/${a}.frontmatter.md`); continue; }
    if (abody === null) { errors.push(`[render] 缺 shared/agents/${a}.body.md`); continue; }
    targets.push({ out: join(outDir, 'roles', `${a}.md`), text: assemble(afm, dshAgentRewrite(renderSlots(abody, `agents/${a}`))) });
  }
}

// --- 2. 包文件 / 脚本 / 模板 / 参考库：host/dsh 与 zcode 侧只读源 → dsh/ ---
function syncFile(src, dst, label, { binary = false } = {}) {
  if (!existsSync(src)) { errors.push(`[sync] 缺源文件 ${label}`); return; }
  const same = existsSync(dst) && (binary ? readFileSync(src).equals(readFileSync(dst)) : readFileSync(src, 'utf8') === readFileSync(dst, 'utf8'));
  if (same) return;
  if (checkOnly) { errors.push(`[sync] ${label} 与源不一致（跑 node host/dsh/build.mjs）`); return; }
  mkdirSync(dirname(dst), { recursive: true });
  copyFileSync(src, dst);
  synced.push(`dsh/${label}`);
}

function syncDir(src, dst, label) {
  if (!existsSync(dst)) {
    if (checkOnly) errors.push(`[sync] ${label} 缺失（跑 node host/dsh/build.mjs）`);
    else mkdirSync(dst, { recursive: true });
  }
  for (const e of existsSync(src) ? readdirSync(src, { withFileTypes: true }) : []) {
    const s = join(src, e.name);
    const d = join(dst, e.name);
    if (e.isDirectory()) { syncDir(s, d, `${label}/${e.name}`); continue; }
    syncFile(s, d, `${label}/${e.name}`);
  }
}

for (const f of ['package.json', 'cordis.patch.yml', 'index.js', 'client.js', 'icon.svg']) {
  syncFile(join(hostDir, f), join(outDir, f), f);
}
// 插件页介绍文档（DSH 插件管理器读取 locale 的 meta.detail 或包根 README）
for (const f of readdirSync(hostDir).filter((name) => /^README(?:\.[a-z]{2})?\.md$/.test(name))) {
  syncFile(join(hostDir, f), join(outDir, f), f);
}
for (const name of existsSync(join(hostDir, 'locale')) ? readdirSync(join(hostDir, 'locale')) : []) {
  if (!name.endsWith('.json')) continue;
  syncFile(join(hostDir, 'locale', name), join(outDir, 'locale', name), `locale/${name}`);
}
for (const f of readdirSync(join(shared, 'scripts')).filter((name) => name.endsWith('.mjs'))) {
  if (SKIP_SCRIPTS.has(f)) continue;
  syncFile(join(shared, 'scripts', f), join(outDir, 'scripts', f), `scripts/${f}`);
}
syncDir(join(shared, 'scripts', 'templates'), join(outDir, 'scripts', 'templates'), 'scripts/templates');
syncDir(join(shared, 'scripts', 'doc'), join(outDir, 'scripts', 'doc'), 'scripts/doc');
// DSH 自有门禁脚本（文档治理）：与 shared/scripts 同名即为冲突，必须显式报错
if (existsSync(join(hostDir, 'scripts'))) {
  const sharedNames = new Set(readdirSync(join(shared, 'scripts')).filter((n) => n.endsWith('.mjs')));
  for (const n of readdirSync(join(hostDir, 'scripts')).filter((x) => x.endsWith('.mjs'))) {
    if (sharedNames.has(n)) errors.push(`[sync] host/dsh/scripts/${n} 与 shared/scripts/${n} 同名，会覆盖共享脚本`);
  }
  syncDir(join(hostDir, 'scripts'), join(outDir, 'scripts'), 'scripts');
}
syncDir(join(zc, 'skills', 'steward', 'references'), join(outDir, 'skills', 'steward', 'references'), 'skills/steward/references');
for (const [skill, dirs] of Object.entries(SKILL_RESOURCES)) {
  for (const dir of dirs) syncDir(join(shared, 'skills', skill, dir), join(outDir, 'skills', skill, dir), `skills/${skill}/${dir}`);
}

// --- 3. 运行期清单（Host 插件读取） ---
function addManifest(rel, value) {
  targets.push({ out: join(outDir, rel), text: JSON.stringify(value, null, 2) + '\n' });
}

{
  const skills = [];
  const skillsRoot = join(outDir, 'skills');
  // Skills rendered in this run are not on disk yet at this point: prefer the
  // in-memory targets, otherwise a description edit would leave the manifest
  // one build behind and make `--check` fail on an otherwise clean tree.
  const pending = new Map(targets.map((target) => [target.out, target.text]));
  const renderedNames = targets
    .filter((target) => target.out.startsWith(`${skillsRoot}\\`) || target.out.startsWith(`${skillsRoot}/`))
    .filter((target) => target.out.endsWith(`${basename('SKILL.md')}`))
    .map((target) => basename(dirname(target.out)));
  const names = [...new Set([...(existsSync(skillsRoot) ? readdirSync(skillsRoot) : []), ...renderedNames])];
  for (const name of names) {
    const file = join(skillsRoot, name, 'SKILL.md');
    const text = pending.get(file) ?? readText(file);
    if (text === null) continue;
    const fm = fmOf(text);
    const skillName = fmField(fm, 'name') || name;
    const description = fmField(fm, 'description');
    if (skillName === '' || description === '') { errors.push(`[dsh] skills/${name}/SKILL.md 缺 name/description，无法生成运行期清单`); continue; }
    skills.push({ name: skillName, description, path: `skills/${name}/SKILL.md`, dir: `skills/${name}` });
  }
  skills.sort((a, b) => a.name.localeCompare(b.name));
  if (skills.length !== SKILL_COUNT) {
    errors.push(
      `[dsh] 技能清单应有 ${SKILL_COUNT} 项（主技能 1 + 拆分 2（inline / docs-rules）+ 文档 5（四入口 + docs-governance）+ 通用轻量 6（systematic-debugging / tdd / verification-before-completion / using-steward / agent-settings / project-lifecycle）），实际 ${skills.length} 项；`
      + '多出来的多半是改名后没删掉的旧目录（dsh/skills/<旧名>/）',
    );
  }
  addManifest('skills/manifest.json', { version: 1, skills });

  let metaRoles = [];
  const rolesMeta = readText(join(hostDir, 'roles.json'));
  if (rolesMeta === null) {
    errors.push('[dsh] 缺 host/dsh/roles.json');
  } else {
    try {
      metaRoles = JSON.parse(rolesMeta).roles ?? [];
    } catch (e) {
      errors.push(`[dsh] host/dsh/roles.json JSON 解析失败：${e.message}`);
    }
  }
  const metaIds = metaRoles.map((role) => role.id);
  for (const a of AGENTS) if (!metaIds.includes(a)) errors.push(`[dsh] host/dsh/roles.json 缺角色 ${a}`);
  for (const id of metaIds) if (!AGENTS.includes(id)) errors.push(`[dsh] host/dsh/roles.json 出现未知角色 ${id}`);
  if (new Set(metaIds).size !== metaIds.length) errors.push('[dsh] host/dsh/roles.json 角色 id 重复');
  const roles = [];
  for (const a of AGENTS) {
    const meta = metaRoles.find((role) => role.id === a) ?? {};
    const fm = fmOf(readText(join(hostDir, 'agents', `${a}.frontmatter.md`)) ?? '');
    const name = fmField(fm, 'name') || a;
    if (name !== a) errors.push(`[dsh] host/dsh/agents/${a}.frontmatter.md 的 name（${name}）必须等于角色 id`);
    if (typeof meta.title !== 'string' || meta.title === '') errors.push(`[dsh] roles.json 角色 ${a} 缺 title`);
    if (typeof meta.summary !== 'string' || meta.summary === '') errors.push(`[dsh] roles.json 角色 ${a} 缺 summary`);
    roles.push({ id: a, name: meta.title ?? a, description: meta.summary ?? '', path: `roles/${a}.md` });
  }
  addManifest('roles/manifest.json', { version: 1, roles });
}

// --- 4. 写入渲染 / 清单目标并校验 ---
for (const t of targets) {
  if (readText(t.out) === t.text) continue;
  const rel = t.out.slice(root.length + 1).replace(/\\/g, '/');
  if (checkOnly) { errors.push(`[render] ${rel} 与生成结果不一致（手改或未重建；跑 node host/dsh/build.mjs）`); continue; }
  mkdirSync(dirname(t.out), { recursive: true });
  writeFileSync(t.out, t.text, 'utf8');
  generated.push(rel);
}

// frontmatter 校验（DSH 全部技能与角色）
for (const name of existsSync(join(outDir, 'skills')) ? readdirSync(join(outDir, 'skills')) : []) {
  const file = join(outDir, 'skills', name, 'SKILL.md');
  if (existsSync(file)) errors.push(...frontmatterErrors(`dsh/skills/${name}`, readFileSync(file, 'utf8')));
}
for (const f of existsSync(join(outDir, 'roles')) ? readdirSync(join(outDir, 'roles')).filter((x) => x.endsWith('.md')) : []) {
  errors.push(...frontmatterErrors(`dsh/roles/${f}`, readFileSync(join(outDir, 'roles', f), 'utf8')));
}

// 包契约（DSH 宿主可加载性）
{
  let pkg = null;
  try {
    pkg = JSON.parse(readFileSync(join(outDir, 'package.json'), 'utf8'));
  } catch (e) {
    errors.push(`[dsh] dsh/package.json 解析失败：${e.message}`);
  }
  if (pkg !== null) {
    if (pkg.dsh?.bundle?.patch !== './cordis.patch.yml') errors.push('[dsh] package.json 的 dsh.bundle.patch 必须是 ./cordis.patch.yml');
    if (pkg.dsh?.client?.platform !== 'web') errors.push('[dsh] package.json 的 dsh.client.platform 必须是 web');
    for (const sub of ['./client', './locale/*.json', './icon']) {
      if (pkg.exports?.[sub] === undefined) errors.push(`[dsh] package.json exports 缺 ${sub}`);
    }
    for (const f of ['index.js', 'client.js', 'cordis.patch.yml', 'icon.svg', 'locale/en.json', 'locale/zh.json']) {
      if (!existsSync(join(outDir, f))) errors.push(`[dsh] 缺运行期文件 ${f}`);
    }
    const icon = join(outDir, 'icon.svg');
    if (existsSync(icon)) {
      if (statSync(icon).size > 256 * 1024) errors.push('[dsh] icon.svg 超过 256 KiB（宿主会拒绝）');
      if (!/^\s*<svg[\s>]/.test(readText(icon) ?? '')) errors.push('[dsh] icon.svg 不是 SVG 根元素');
    }
    for (const loc of ['en', 'zh']) {
      let json = null;
      try {
        json = JSON.parse(readFileSync(join(outDir, 'locale', `${loc}.json`), 'utf8'));
      } catch (e) {
        errors.push(`[dsh] locale/${loc}.json 解析失败：${e.message}`);
      }
      if (json === null) continue;
      if (typeof json.meta?.title !== 'string' || json.meta.title === '' || typeof json.meta?.description !== 'string' || json.meta.description === '') {
        errors.push(`[dsh] locale/${loc}.json 必须含 meta.title 与 meta.description`);
      }
      // 插件管理页的长介绍：locale 的 meta.detail 指向包内 Markdown（DSH 读不到就没有介绍）
      const detail = json.meta?.detail;
      if (typeof detail !== 'string' || !/^README(?:\.[a-z]{2})?\.md$/.test(detail)) {
        errors.push(`[dsh] locale/${loc}.json 的 meta.detail 必须是包根 README*.md 文件名（当前：${String(detail)}）`);
        continue;
      }
      const detailPath = join(outDir, detail);
      if (!existsSync(detailPath)) {
        errors.push(`[dsh] locale/${loc}.json 的 meta.detail（${detail}）指向的文件不存在`);
        continue;
      }
      const bytes = statSync(detailPath).size;
      if (bytes === 0) errors.push(`[dsh] ${detail} 为空，插件页会显示空介绍`);
      if (bytes > 1024 * 1024) errors.push(`[dsh] ${detail} 超过 1 MiB（DSH 插件页读取上限）`);
    }
    const patch = readText(join(outDir, 'cordis.patch.yml')) ?? '';
    if (!patch.includes(`name: ${pkg.name}`)) errors.push(`[dsh] cordis.patch.yml 未插入 name: ${pkg.name} 的 row`);
    if (typeof pkg.version !== 'string' || pkg.version === '') errors.push('[dsh] package.json 缺 version');
    if (typeof pkg.peerDependencies?.['@deepseek-ai/schemastery'] !== 'string') {
      errors.push('[dsh] package.json 必须声明 @deepseek-ai/schemastery peerDependency（原生 Config 需要）');
    }
    if (!Array.isArray(pkg.dsh?.client?.inject) || !pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-settings')) {
      errors.push('[dsh] package.json dsh.client.inject 必须包含 @deepseek-ai/dsh-client-ui-settings（configForms）');
    }
  }
}

// DSH 原生机制契约：角色是派单注入的章程（不注册 Agent Preset）、路由项目文件优先于面板设置、
// 任务板走 Agent Teams；客户端半只用原生 configForms / 原生跳转，不自建 HTTP 桥。
{
  const host = readText(join(outDir, 'index.js')) ?? '';
  const client = readText(join(outDir, 'client.js')) ?? '';
  for (const [needle, label] of [
    ['export const Config', '原生 Config（Steward 面板的设置命名空间）'],
    ['settings.describe', '原生设置读取（面板写入走 configForms）'],
    ['commands.register', '原生人类命令注册'],
    ['skills.register', '原生技能注册'],
    ['agentPreset', '派发时选择子代理组合'],
    ['startActivation', '经 ctx.subagents 委派'],
    ['dispatchPrompt', '派单时注入角色章程'],
    ['steward.config.json', '项目级路由来源'],
    ['agentTeams', 'Agent Teams 任务板（团队模式）'],
  ]) {
    if (!host.includes(needle)) errors.push(`[dsh] index.js 缺少 ${label}`);
  }
  for (const [needle, label] of [
    ['agentPresets.register', 'index.js 注册了 Agent Preset：角色会变成用户可选的会话模式（应改为派单注入章程）'],
    ['steward_config', 'index.js 仍带 steward_config 工具（已移除：路由改走项目配置 + 面板）'],
    ['/api/dsh-steward', 'index.js 仍含旧的自定义 HTTP 桥（/api/dsh-steward）'],
  ]) {
    if (host.includes(needle)) errors.push(`[dsh] ${label}`);
  }
  if (!client.includes('configForms')) errors.push('[dsh] client.js 必须通过 configForms 读写原生设置');
  if (client.includes('/api/dsh-steward')) errors.push('[dsh] client.js 仍含旧的自定义 HTTP 桥；应改用 configForms');
  for (const [needle, label] of [
    ['sidebarRightTabs.register', '右侧栏 tab 类型注册（每会话一份看板）'],
    ['sidebar.right.pane.tab', '右侧栏看板正文（sidebar.right.pane.tab）'],
    ['sidebar.right.pane.tab.title', '右侧栏看板标题'],
    ['conversation.session.header.utilities', '会话标题栏的看板入口'],
    ['settings.section', '设置页分区（settings.section，只配模型）'],
    ['uiWorkspace', '跳转子会话的兜底（ctx.uiWorkspace.openSession）'],
  ]) {
    if (!client.includes(needle)) errors.push(`[dsh] client.js 缺少 ${label}`);
  }
  for (const [needle, label] of [
    ["name: 'main'", 'client.js 又注册了整页看板（main slot）：看板应只在右侧栏按会话打开'],
    ['sidebar.panellist', 'client.js 又注册了左侧导航入口（sidebar.panellist）：看板应只在右侧栏打开'],
  ]) {
    if (client.includes(needle)) errors.push(`[dsh] ${label}`);
  }
}

// --- 5. 输出 ---
const result = { ok: errors.length === 0, errors, warnings, synced, generated };
if (asJson) {
  console.log(JSON.stringify(result, null, 2));
} else {
  if (synced.length && !checkOnly) console.log(`[dsh-build] 已同步 ${synced.length} 个包文件/脚本/模板/参考库文件：\n  ${synced.join('\n  ')}`);
  if (generated.length) console.log(`[dsh-build] 已生成 ${generated.length} 个技能/角色/清单文件：\n  ${generated.join('\n  ')}`);
  for (const w of warnings) console.log(`[dsh-build] ⚠ ${w}`);
  if (errors.length) {
    console.error(`[dsh-build] FAIL — ${errors.length} 个错误：`);
    for (const e of errors) console.error(`  ✗ ${e}`);
    process.exit(1);
  }
  console.log(`[dsh-build] PASS — DSH 包${checkOnly ? '校验' : '构建'}完成：包文件同步、技能/角色渲染、运行期清单与包契约合法（未触碰 ZCode / MiniMax / shared）`);
}
