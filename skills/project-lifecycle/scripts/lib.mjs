/**
 * lib.mjs — wiki-check / docs-check 共享工具（零 npm 依赖，纯 Node 内置模块）。
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep, dirname } from 'node:path';

export const SKIP_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', 'coverage', 'tmp', '.venv',
  '.steward', '.zcode', '.minimax', '.claude', '.cursor', 'playwright-report', 'test-results',
]);

/** 递归收集文件（跳过隐藏目录与 SKIP_DIRS；.github 作为公开约定目录保留）。 */
export function walk(root, dir = root, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if ((e.name.startsWith('.') && e.name !== '.github') || SKIP_DIRS.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(root, p, acc);
    else acc.push(p);
  }
  return acc;
}

export function rel(root, p) { return relative(root, p).split(sep).join('/'); }

export function readText(p) {
  return readFileSync(p, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}

/** 读文本并记住原文件的 BOM / 行尾，供原地回写时保留（最小 diff）。 */
export function readTextWithEol(p) {
  const raw = readFileSync(p, 'utf8');
  return {
    text: raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n'),
    eol: /\r\n/.test(raw) ? '\r\n' : '\n',
    bom: raw.startsWith('\uFEFF'),
  };
}

/** 按指定 BOM / 行尾回写（默认 LF 无 BOM）。 */
export function writeTextPreserving(p, text, { eol = '\n', bom = false } = {}) {
  const body = eol === '\r\n' ? text.replace(/\n/g, '\r\n') : text;
  writeFileSync(p, (bom ? '\uFEFF' : '') + body, 'utf8');
}

export function lineCount(text) {
  const t = text.replace(/\n$/, '');
  return t === '' ? 0 : t.split('\n').length;
}

/** 解析首个 frontmatter 块；返回 { data, body, hasFm }。值去引号，不引 YAML 库。 */
export function parseFrontmatter(text) {
  const lines = text.split('\n');
  if (lines[0]?.trim() !== '---') return { data: {}, body: text, hasFm: false };
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === '---');
  if (end < 0) return { data: {}, body: text, hasFm: false };
  const data = {};
  for (const l of lines.slice(1, end)) {
    const m = l.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (m) data[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, '');
  }
  return { data, body: lines.slice(end + 1).join('\n'), hasFm: true };
}

/** 提取 markdown 相对链接目标（跳过外链、纯锚点、代码围栏内的行）。返回 [{ target, line }]。 */
export function extractLinks(text) {
  const out = [];
  let inFence = false;
  text.split('\n').forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) { inFence = !inFence; return; }
    if (inFence) return;
    const re = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
    let m;
    while ((m = re.exec(l))) {
      const t = m[1];
      if (/^(https?:|mailto:|#)/i.test(t)) continue;
      out.push({ target: t.split('#')[0], line: i + 1 });
    }
  });
  return out.filter((x) => x.target);
}

/** 解析 markdown 表格为行数组（跳过表头与分隔行）。返回 [{ cells, line }]。 */
export function tableRows(text) {
  return tableBlocks(text).flatMap((b) => b.rows);
}

/** 按表格块解析：返回 [{ header, rows: [{ cells, line }], line }]（header 为第一行）。 */
export function tableBlocks(text) {
  const blocks = [];
  let cur = null;
  let inFence = false;
  text.split('\n').forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) { inFence = !inFence; cur = null; return; }
    if (inFence) return;
    const t = l.trim();
    if (!t.startsWith('|') || !t.endsWith('|')) { cur = null; return; }
    const cells = t.slice(1, -1).split('|').map((c) => c.trim());
    if (!cur) { cur = { header: cells, rows: [], line: i + 1 }; blocks.push(cur); return; }
    if (/^\|[\s:|-]+\|$/.test(t)) return; // 分隔行
    cur.rows.push({ cells, line: i + 1 });
  });
  return blocks;
}

/** 表格里可能是指针的列：表头命中入口/权威源/迁移/文档/wiki 等关键词。 */
export const POINTER_HEADER_RE = /入口|权威源|迁移|文档|wiki|路径/i;

/** 从单元格文本提取链接目标与 file:line 入口（反引号内或裸文本）。 */
export function cellTargets(cell) {
  const out = [];
  const linkRe = /\[[^\]]*\]\(([^)\s]+)\)/g;
  let m;
  while ((m = linkRe.exec(cell))) {
    if (!/^(https?:|mailto:|#)/i.test(m[1])) out.push({ target: m[1].split('#')[0], kind: 'link' });
  }
  const codeRe = /`([^`]+)`/g;
  while ((m = codeRe.exec(cell))) {
    const v = m[1].trim();
    if (/^[\w./\\-]+\.\w+(:\d+)?$/.test(v) || /^[\w./\\-]+\/$/.test(v)) out.push({ target: v, kind: 'path' });
  }
  return out;
}

/** 解析 `path[:line]` 入口，返回 { file, lineNo|null }。 */
export function parseEntry(target) {
  const m = target.match(/^(.*?):(\d+)$/);
  return m ? { file: m[1], lineNo: Number(m[2]) } : { file: target, lineNo: null };
}

export function isDir(p) { try { return statSync(p).isDirectory(); } catch { return false; } }

/** 一级模块目录候选：根下非隐藏、非 SKIP、含 package.json 或自身有 AGENTS.md 的目录。
 *  启发式排除 docs/assets/scripts/references/templates（多为文档与工具目录，不是代码模块）；
 *  项目若有同名真实模块，直接给它建 AGENTS.md 即可被识别（含 AGENTS.md 的目录恒入选）。 */
export function moduleDirs(root) {
  const NON_MODULE = new Set(['docs', 'assets', 'scripts', 'references', 'templates']);
  const out = [];
  for (const e of readdirSync(root, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name.startsWith('.') || SKIP_DIRS.has(e.name)) continue;
    const p = join(root, e.name);
    const hasAgents = existsSync(join(p, 'AGENTS.md'));
    if (!hasAgents && NON_MODULE.has(e.name)) continue;
    if (hasAgents || existsSync(join(p, 'package.json'))) out.push(e.name);
  }
  return out.sort();
}

export function die(tag, code, msg) { console.error(`[${tag}] ${msg}`); process.exit(code); }

/** 简易参数解析：位置参数 + --key value / --key=value / --flag。
 *  注意：布尔开关必须登记在 BOOL 集合里，否则会吞掉后面的位置参数。 */
const BOOL_FLAGS = new Set(['json', 'write', 'strict', 'help']);

export function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { positional.push(a); continue; }
    const eq = a.indexOf('=');
    if (eq > 2) { flags[a.slice(2, eq)] = a.slice(eq + 1); continue; }
    const k = a.slice(2);
    const next = argv[i + 1];
    if (!BOOL_FLAGS.has(k) && next !== undefined && !next.startsWith('--')) { flags[k] = next; i++; }
    else flags[k] = true;
  }
  return { positional, flags };
}

export function resolveRoot(arg) {
  const root = resolve(arg ?? '.');
  if (!existsSync(root) || !isDir(root)) return null;
  return root;
}

export { existsSync, readFileSync, readdirSync, join, resolve, relative, dirname, sep };