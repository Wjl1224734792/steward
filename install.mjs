#!/usr/bin/env node
/**
 * install.mjs — 把通用 Agent Skills 投放集装进任意仓库或用户目录（零依赖，纯 Node 内置模块）。
 *
 * 用法：
 *   node install.mjs --dest <目标仓库>      # 项目级：<目标仓库>/.agents/{skills,scripts}
 *   node install.mjs --user                 # 用户级：~/.agents/{skills,scripts}
 *   node install.mjs --dest <仓库> --check  # 只报差异，不写盘（有差异 exit 1）
 *   node install.mjs --dest <仓库> --only project-lifecycle,tdd
 *   node install.mjs --dest <仓库> --json
 *
 * 行为：
 *   - skills/<技能>/            → <投放根>/skills/<技能>/
 *   - scripts/                  → <投放根>/scripts/（门禁脚本 + doc/ + templates/ + lib/）
 *   - 幂等：逐文件比较内容，一致则跳过；不删除目标侧多余文件（只报告）。
 *   - 不认识任何宿主插件格式；只做目录复制，装完开新会话即生效。
 *
 * 退出码：0 = 成功/已同步；1 = --check 发现差异；2 = 用法或路径错误。
 */
import {
  existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync, copyFileSync,
} from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const SRC = fileURLToPath(new URL('.', import.meta.url));
const TAG = 'install';
const SKIP = new Set(['node_modules', '.git', '.agents', 'tmp', 'dist', 'coverage']);
// 仓库自身的 wiki 页不随投放走：目标仓只该拿到技能与脚本
const EXCLUDE_FILES = new Set(['AGENTS.md']);

function die(code, msg) { console.error(`[${TAG}] ${msg}`); process.exit(code); }

const args = process.argv.slice(2);
const flags = {};
const positional = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (!a.startsWith('--')) { positional.push(a); continue; }
  const k = a.slice(2);
  if (['check', 'user', 'json', 'help', 'create'].includes(k)) flags[k] = true;
  else { flags[k] = args[i + 1]; i++; }
}
if (flags.help) {
  console.log('用法：node install.mjs --dest <目标仓库> [--create] | --user | --check | --only a,b | --json');
  process.exit(0);
}

let base;
let destRoot = null;
if (flags.user) base = join(homedir(), '.agents');
else if (flags.dest) {
  destRoot = resolve(String(flags.dest));
  if (!existsSync(destRoot) && !flags.create) {
    die(2, `目标目录不存在：${destRoot}（路径拼错了？确实要新建请加 --create）`);
  }
  base = join(destRoot, '.agents');
} else die(2, '缺 --dest <目标仓库> 或 --user。用法：node install.mjs --dest <仓库> [--check]');

const only = typeof flags.only === 'string' && flags.only.trim()
  ? new Set(flags.only.split(',').map((s) => s.trim()).filter(Boolean))
  : null;

function walk(dir, acc = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, acc);
    else acc.push(p);
  }
  return acc;
}

const ops = { added: [], updated: [], same: [], extra: [] };

function planPair(srcFile, dstFile, label) {
  if (!existsSync(dstFile)) { ops.added.push(label); return; }
  const a = readFileSync(srcFile);
  const b = readFileSync(dstFile);
  if (a.equals(b)) ops.same.push(label);
  else ops.updated.push(label);
}

function installTree(srcDir, dstDir, labelPrefix) {
  for (const f of walk(srcDir)) {
    const relp = f.slice(srcDir.length + 1).split(sep).join('/');
    if (EXCLUDE_FILES.has(relp)) continue; // 仓库自身 wiki 页不投放
    planPair(f, join(dstDir, relp), `${labelPrefix}${relp}`);
  }
}

// --- 技能 ---
const skillsDir = join(SRC, 'skills');
if (!existsSync(skillsDir)) die(2, `源目录缺 skills/：${skillsDir}`);
const skillNames = readdirSync(skillsDir, { withFileTypes: true })
  .filter((e) => e.isDirectory() && !SKIP.has(e.name))
  .map((e) => e.name)
  .filter((n) => !only || only.has(n))
  .sort();
if (skillNames.length === 0) die(2, `没有匹配的技能（--only ${[...(only ?? [])].join(',') || '空'}）`);
if (only) {
  const unknown = [...only].filter((n) => !skillNames.includes(n));
  if (unknown.length) console.warn(`[${TAG}] 警告：--only 里有未匹配的技能名：${unknown.join(', ')}（可用：${skillNames.join(', ')}）`);
}
for (const name of skillNames) {
  installTree(join(skillsDir, name), join(base, 'skills', name), `skills/${name}/`);
}

// --- 门禁脚本 ---
installTree(join(SRC, 'scripts'), join(base, 'scripts'), 'scripts/');

// --- 目标侧多余文件（只报告，不删） ---
for (const name of skillNames) {
  const dst = join(base, 'skills', name);
  if (!existsSync(dst)) continue;
  const srcSet = new Set(walk(join(skillsDir, name)).map((f) => f.slice(join(skillsDir, name).length + 1)));
  for (const f of walk(dst)) {
    const relp = f.slice(dst.length + 1);
    if (!srcSet.has(relp)) ops.extra.push(`skills/${name}/${relp.split(sep).join('/')}`);
  }
}

const total = ops.added.length + ops.updated.length;
const summary = {
  ok: flags.check ? total === 0 : true,
  target: base,
  skills: skillNames,
  added: ops.added.length,
  updated: ops.updated.length,
  unchanged: ops.same.length,
  extraInTarget: ops.extra.length,
};

if (flags.check) {
  if (flags.json) console.log(JSON.stringify({ ...summary, files: { added: ops.added, updated: ops.updated, extra: ops.extra } }, null, 2));
  else {
    console.log(`[${TAG}] 检查目标：${base}`);
    for (const f of ops.added) console.log(`  MISSING ${f}`);
    for (const f of ops.updated) console.log(`  STALE   ${f}`);
    for (const f of ops.extra) console.log(`  EXTRA   ${f}（目标侧多余，未删除）`);
    console.log(`[${TAG}] ${total === 0 ? '已同步' : `需写入 ${total} 个文件`} / ${ops.same.length} 个一致`);
  }
  process.exit(total === 0 ? 0 : 1);
}

// --- 写盘 ---
for (const f of walk(join(SRC, 'scripts'))) {
  const relp = f.slice(join(SRC, 'scripts').length + 1);
  if (EXCLUDE_FILES.has(relp.split(sep).join('/'))) continue;
  const dst = join(base, 'scripts', relp);
  if (!existsSync(dst) || !readFileSync(f).equals(readFileSync(dst))) {
    mkdirSync(dirname(dst), { recursive: true });
    copyFileSync(f, dst);
  }
}
for (const name of skillNames) {
  for (const f of walk(join(skillsDir, name))) {
    const relp = f.slice(join(skillsDir, name).length + 1);
    const dst = join(base, 'skills', name, relp);
    if (!existsSync(dst) || !readFileSync(f).equals(readFileSync(dst))) {
      mkdirSync(dirname(dst), { recursive: true });
      copyFileSync(f, dst);
    }
  }
}
// 保留标记：告诉后续读者这批文件由投放器管理
const stamp = join(base, 'skills', '.installed-by-skills-repo.json');
if (!existsSync(stamp)) {
  writeFileSync(stamp, JSON.stringify({ source: 'agent-skills drop-in', installedAt: new Date().toISOString(), skills: skillNames }, null, 2) + '\n', 'utf8');
}

if (flags.json) console.log(JSON.stringify({ ...summary, written: total }, null, 2));
else {
  console.log(`[${TAG}] 投放完成 → ${base}`);
  console.log(`  技能：${skillNames.join(', ')}`);
  console.log(`  写入 ${total} 个文件，${ops.same.length} 个已一致${ops.extra.length ? `；目标侧 ${ops.extra.length} 个多余文件未删除` : ''}`);
  console.log(`[${TAG}] 新会话起生效；验证：node ${join(base, 'scripts', 'docs-gate.mjs').replace(/\\/g, '/')} <root> --help`);
}
