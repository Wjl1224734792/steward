#!/usr/bin/env node
/**
 * wiki-check.mjs — AGENTS 仓库 wiki 结构检查（只读，零 npm 依赖）。
 *
 * 用法：
 *   node wiki-check.mjs <仓库根> [--json] [--budget-root 100] [--budget-module 150]
 *
 * 检查（对应 references/repo-wiki.md §7 的 ✅ 项）：
 *   1. 根 AGENTS.md 存在、无 frontmatter、行数预算（默认 100）。
 *   2. 一级模块覆盖：含 package.json 的目录缺 AGENTS.md → warning。
 *   3. 根总图 ↔ 模块页一一对应：总图链接指向不存在页面 → error；
 *      存在的模块页未被总图收录 → warning。
 *   4. 模块页功能表/数据资产表指针存在性（file:line 行号越界仅 warning）。
 *   5. 模块页无 frontmatter、行数预算（默认 150）；表格死链与重复键。
 *
 * 退出码：0 = 通过（可有 warning）；1 = 有 error；2 = 用法/目录错误。
 */
import {
  walk, rel, readText, lineCount, parseFrontmatter, extractLinks, tableRows, tableBlocks,
  cellTargets, parseEntry, isDir, moduleDirs, die, parseArgs, resolveRoot,
  POINTER_HEADER_RE, existsSync, join,
} from './lib.mjs';

const TAG = 'wiki-check';
const { positional, flags } = parseArgs(process.argv.slice(2));
const root = resolveRoot(positional[0]);
if (!root) die(TAG, 2, `目录不存在：${positional[0] ?? '.'}`);
const asJson = flags.json === true;
const budgetRoot = Number(flags['budget-root'] ?? 100);
const budgetModule = Number(flags['budget-module'] ?? 150);

const errors = [];
const warnings = [];
const err = (msg, file, line) => errors.push({ msg, file: file ?? null, line: line ?? null });
const warn = (msg, file, line) => warnings.push({ msg, file: file ?? null, line: line ?? null });

// ---- 1. 根 AGENTS ----
const rootAgentsPath = join(root, 'AGENTS.md');
let rootText = '';
if (!existsSync(rootAgentsPath)) {
  err('缺根 AGENTS.md（仓库 wiki 入口未建立）', 'AGENTS.md');
} else {
  rootText = readText(rootAgentsPath);
  const fm = parseFrontmatter(rootText);
  if (fm.hasFm) err('AGENTS.md 不得带 frontmatter（宿主原样注入）', 'AGENTS.md', 1);
  const n = lineCount(rootText);
  if (n > budgetRoot) warn(`根 AGENTS.md 超预算：${n} 行 > ${budgetRoot}（正文拆 rules/docs，入口只留指针）`, 'AGENTS.md');
}

// ---- 2/3. 模块覆盖与总图对应 ----
const mods = moduleDirs(root);
const modPages = new Map(); // 模块名 -> 相对路径
for (const m of mods) {
  const p = join(root, m, 'AGENTS.md');
  if (existsSync(p)) modPages.set(m, `${m}/AGENTS.md`);
  else if (existsSync(join(root, m, 'package.json'))) {
    warn(`模块目录 ${m}/ 含 package.json 但缺 AGENTS.md（模块 wiki 页未建）`, `${m}/`);
  }
}

// 总图表：取「子系统总图」节内的表格行；无该节时退化为全文链接扫描
const linkedPages = new Set();
const reportedLines = new Set(); // 表格已报过的 file:line，避免同一条死链两路重复上报
if (rootText) {
  const secMatch = rootText.match(/##\s*子系统总图[\s\S]*?(?=\n##\s|\n$|$)/);
  const scope = secMatch ? secMatch[0] : rootText;
  for (const block of tableBlocks(scope)) {
    const pointerCols = block.header
      .map((h, idx) => (POINTER_HEADER_RE.test(h) ? idx : -1))
      .filter((idx) => idx >= 0);
    for (const row of block.rows) {
    const cells = pointerCols.length ? pointerCols.map((i) => row.cells[i]).filter(Boolean) : row.cells;
    for (const cell of cells) {
      for (const t of cellTargets(cell)) {
        if (!t.target.endsWith('AGENTS.md')) continue;
        const targetRel = rel(root, join(root, t.target));
        linkedPages.add(targetRel);
        if (!existsSync(join(root, t.target))) {
          err(`根总图指向不存在的模块页：${t.target}`, 'AGENTS.md', row.line);
          reportedLines.add(row.line);
        }
      }
    }
    }
  }
  // 总图普通链接也收（非表格形态）；表格行已报过的跳过
  for (const l of extractLinks(scope)) {
    if (!l.target.endsWith('AGENTS.md')) continue;
    linkedPages.add(rel(root, join(root, l.target)));
    if (reportedLines.has(l.line)) continue;
    if (!existsSync(join(root, l.target))) err(`根总图链接死链：${l.target}`, 'AGENTS.md', l.line);
  }
  for (const [m, pageRel] of modPages) {
    if (!linkedPages.has(pageRel)) warn(`模块页 ${pageRel} 未被根总图收录（总图与模块一一对应）`, 'AGENTS.md');
  }
}

// ---- 4/5. 模块页检查 ----
for (const [m, pageRel] of modPages) {
  const abs = join(root, pageRel);
  const text = readText(abs);
  const fm = parseFrontmatter(text);
  if (fm.hasFm) err('AGENTS.md 不得带 frontmatter（宿主原样注入）', pageRel, 1);
  const n = lineCount(text);
  if (n > budgetModule) warn(`模块页超预算：${n} 行 > ${budgetModule}（细节下沉 docs，不加第三层 AGENTS）`, pageRel);

  // 表格指针（只校验「指针列」：入口 / 权威源 / 迁移 / 文档 / wiki / 路径）
  const seenKeys = new Map();
  const tableLines = new Set();
  for (const block of tableBlocks(text)) {
    const pointerCols = block.header
      .map((h, idx) => (POINTER_HEADER_RE.test(h) ? idx : -1))
      .filter((idx) => idx >= 0);
    for (const row of block.rows) {
    tableLines.add(row.line);
    const key = row.cells[0];
    if (key && !/^(功能|服务|表|模型|模块|文档|改什么|用途)/.test(key)) {
      if (seenKeys.has(key)) warn(`表格重复键「${key}」（一行一实体，稳定键唯一）`, pageRel, row.line);
      else seenKeys.set(key, row.line);
    }
    for (const idx of pointerCols) {
      const cell = row.cells[idx];
      if (!cell) continue;
      for (const t of cellTargets(cell)) {
        const { file, lineNo } = parseEntry(t.target);
        const targetAbs = join(root, m, file);
        const targetFromRoot = join(root, file);
        const hit = existsSync(targetAbs) ? targetAbs : (existsSync(targetFromRoot) ? targetFromRoot : null);
        if (!hit) {
          err(`表格指针不存在：${t.target}`, pageRel, row.line);
        } else if (lineNo != null && !isDir(hit)) {
          const total = lineCount(readText(hit));
          if (lineNo > total) warn(`入口行号越界：${t.target}（文件共 ${total} 行，行号漂移按缺陷修）`, pageRel, row.line);
        }
      }
    }
    }
  }
  // 普通链接死链（表格行已由上面覆盖，跳过避免重复上报）
  for (const l of extractLinks(text)) {
    if (tableLines.has(l.line)) continue;
    const a = join(root, m, l.target);
    const b = join(root, l.target);
    if (!existsSync(a) && !existsSync(b)) err(`链接死链：${l.target}`, pageRel, l.line);
  }
}

// ---- 输出 ----
if (asJson) {
  console.log(JSON.stringify({ ok: errors.length === 0, errors, warnings }, null, 2));
} else {
  console.log(`[${TAG}] ${root}`);
  for (const e of errors) console.log(`  ERROR ${e.file ?? ''}${e.line ? ':' + e.line : ''} — ${e.msg}`);
  for (const w of warnings) console.log(`  WARN  ${w.file ?? ''}${w.line ? ':' + w.line : ''} — ${w.msg}`);
  console.log(`[${TAG}] ${errors.length} error / ${warnings.length} warning`);
}
process.exit(errors.length ? 1 : 0);