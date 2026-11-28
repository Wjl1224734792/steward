#!/usr/bin/env node
/**
 * docs-check.mjs — 通用文档治理机检 + 索引修复 + 基线快照（零 npm 依赖）。
 *
 * 用法：
 *   node docs-check.mjs <仓库根> [--json] [--budget 400]            # check（默认，只读）
 *   node docs-check.mjs <仓库根> fix [--json]                       # 重建 docs/README.md 索引区块（幂等）
 *   node docs-check.mjs <仓库根> snapshot <docPath> --next vX.Y [--note 摘要] [--ref 依据] [--by 拍板人] [--json]
 *
 * check 项（对应 references/documentation.md §8.2 的可机检项；不假设任何目录树形态）：
 *   死链 / 活文档体积预算 / frontmatter 合法性 / 空壳与占位符 /
 *   孤儿页（无入链）/ 文档头版本与修订表最新行一致 / 快照 sha256 与 manifest 一致。
 *
 * snapshot 六步（documentation.md §6.4 手工 SOP 的脚本化，幂等）：
 *   快照进 history/ + archived/superseded-by → 现版 bump + 修订表追加 →
 *   history/README.md 索引行 → manifest.json sha256 → 版本与修订表一致校验。
 *
 * 退出码：0 = 通过/skip；1 = 有 error 或操作失败；2 = 用法/目录错误。
 */
import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import {
  walk, rel, readText, readTextWithEol, writeTextPreserving, lineCount,
  parseFrontmatter, extractLinks, tableRows, isDir, die, parseArgs, resolveRoot,
  existsSync, readFileSync, join, dirname,
} from './lib.mjs';

const TAG = 'docs-check';
const { positional, flags } = parseArgs(process.argv.slice(2));
const root = resolveRoot(positional[0]);
if (!root) die(TAG, 2, `目录不存在：${positional[0] ?? '.'}`);
const sub = positional[1] && ['fix', 'snapshot'].includes(positional[1]) ? positional[1] : 'check';
const asJson = flags.json === true;
const budget = Number(flags.budget ?? 400);

const errors = [];
const warnings = [];
const err = (msg, file, line) => errors.push({ msg, file: file ?? null, line: line ?? null });
const warn = (msg, file, line) => warnings.push({ msg, file: file ?? null, line: line ?? null });

const INDEX_BEGIN = '<!-- INDEX:BEGIN -->';
const INDEX_END = '<!-- INDEX:END -->';
const READ_ENUM = new Set(['always', 'dir', 'task', 'on-demand']);
const VERSION_RE = /^v?\d+\.\d+(\.\d+)?$/;

function mdFiles() {
  // 默认范围：docs/ 全量 + 仓库根 *.md + 任意层 AGENTS.md（模块页）。
  // 排除模板目录（含占位链接、本就待物化）与技能/依赖目录，避免把「文档规范样本」当项目文档误报。
  return walk(root)
    .filter((f) => /\.md$/i.test(f))
    .filter((f) => {
      const r = rel(root, f);
      if (/(^|\/)templates?(\/|$)/.test(r)) return false;
      if (/(^|\/)skills?(\/|$)/.test(r)) return false;
      if (r.startsWith('docs/')) return true;
      if (!r.includes('/')) return true;
      return /(^|\/)AGENTS\.md$/.test(r);
    });
}

function sha256(p) { return createHash('sha256').update(readFileSync(p)).digest('hex'); }

// ================= check =================
function doCheck() {
  const files = mdFiles();
  const inbound = new Map(); // rel -> count
  for (const f of files) inbound.set(rel(root, f), 0);

  for (const f of files) {
    const r = rel(root, f);
    const text = readText(f);
    const fm = parseFrontmatter(text);
    const inHistory = /(^|\/)(history|archive)\//.test(r);
    const inChangeArchive = /(^|\/)变更\/archive\//.test(r);
    const isStaleReviewIndex = /(^|\/)07-治理\/评审记录\/README\.md$/.test(r);

    // 死链（归档 CR 正文只追加、不可改，跳过死链扫描；已停建的评审记录索引不再维护旧链接）
    if (!inChangeArchive && !isStaleReviewIndex) {
      for (const l of extractLinks(text)) {
        const target = join(dirname(f), l.target);
        if (!existsSync(target)) {
          err(`死链：${l.target}`, r, l.line);
        } else {
          const tr = rel(root, target);
          if (inbound.has(tr)) inbound.set(tr, inbound.get(tr) + 1);
        }
      }
    }

    // 变更记录（CR）由 docs-gate G12 校验：这里只查死链，不套通用 frontmatter / 预算 / 占位符规则。
    if (/(^|\/)变更\//.test(r)) continue;
    if (isStaleReviewIndex) continue;

    // AGENTS 入口纯净（与 wiki-check 重叠但独立可跑）
    if (r.endsWith('AGENTS.md')) {
      if (fm.hasFm) err('AGENTS.md 不得带 frontmatter', r, 1);
      continue;
    }

    // frontmatter 合法性
    if (fm.hasFm) {
      const d = fm.data;
      if (d.read && !READ_ENUM.has(d.read)) err(`frontmatter read 非法值「${d.read}」（always/dir/task/on-demand）`, r, 1);
      if (d.read === 'dir' && !d.scope) err('read: dir 必须带 scope（生效目录）', r, 1);
      if (d.status && !['active', 'archived'].includes(d.status)) err(`status 非法值「${d.status}」`, r, 1);
      if (d.status === 'archived' && !inHistory) err('status: archived 必须在 history/ 或 archive/ 区', r, 1);
      if (d.version && !VERSION_RE.test(d.version)) err(`version 形状非法「${d.version}」（vX.Y 或 X.Y）`, r, 1);
      if (d['superseded-by']) {
        const t = join(dirname(f), d['superseded-by']);
        if (!existsSync(t)) err(`superseded-by 指向不存在文件：${d['superseded-by']}`, r, 1);
        if (!inHistory) err('superseded-by 只应出现在历史快照', r, 1);
      }
    }

    // 体积预算（历史/归档区与记录类文档不计：记录文档靠索引 + 归档轮转，不设行数上限）
    const isRecordDoc = /(^|\/)CHANGELOG\.md$/i.test(r) || /评审记录|复盘|postmortem/i.test(r);
    if (!inHistory && !isRecordDoc) {
      const n = lineCount(text);
      const b = Number(fm.data.budget) > 0 ? Number(fm.data.budget) : budget;
      if (n > b) warn(`超预算：${n} 行 > ${b}（拆册或登记基线债务）`, r);
    }

    // 空壳与占位符（只认「整行占位」；正文里讲述占位符写法的行不算）
    if (!inHistory) {
      const body = fm.body.replace(/^#.*$/gm, '').trim();
      if (body === '') warn('空壳文档（只有标题，无正文）', r);
      const plain = fm.body.replace(/`[^`\n]*`/g, '');
      const placeholderLine = /^\s*(?:[-*]\s*)?\{\{[^}\n]+\}\}\s*$/m.test(plain)
        || /^\s*(?:[-*]\s*)?待补\s*$/m.test(plain);
      if (placeholderLine) warn('含整行 {{占位}} / 待补（就绪门禁判缺件）', r);
    }

    // 版本一致：文档头 version = 修订表最新行（版本索引登记的是被快照的旧版，不参与本校验）
    if (fm.data.version && !inHistory) {
      const v = fm.data.version;
      const revRows = tableRows(fm.body).filter((row) => VERSION_RE.test(row.cells[0] ?? ''));
      if (revRows.length) {
        const latest = revRows[revRows.length - 1].cells[0];
        if (latest !== v) err(`版本不一致：文档头 ${v} ≠ 修订表最新行 ${latest}`, r);
      }
    }
  }

  // 孤儿页（docs/ 下无入链、非索引/非历史）
  for (const [r, count] of inbound) {
    if (!r.startsWith('docs/') || count > 0) continue;
    if (/(^|\/)(README|INDEX)\.md$/i.test(r) || /(^|\/)(history|archive)\//.test(r)) continue;
    warn('孤儿页：无任何入链（收缩候选，见 documentation.md §3.5）', r);
  }

  // 快照哈希与 manifest 一致（manifest.json 不是 md，单独扫）
  const manifests = walk(root).filter((f) => /(^|[/\\])history[/\\]manifest\.json$/.test(f));
  for (const f of manifests) {
    const r = rel(root, f);
    let manifest;
    try { manifest = JSON.parse(readText(f)); } catch { err('manifest.json 解析失败', r); continue; }
    const source = !Array.isArray(manifest) && manifest && typeof manifest === 'object'
      && manifest.snapshots && typeof manifest.snapshots === 'object'
      ? manifest.snapshots
      : manifest;
    const entries = Array.isArray(source) ? source : Object.entries(source).map(([k, v]) => ({ file: k, ...(typeof v === 'object' ? v : { sha256: v }) }));
    for (const e of entries) {
      const name = e.file ?? e.name;
      const want = e.sha256 ?? e.hash;
      if (!name || !want) continue;
      const p = join(dirname(f), name);
      if (!existsSync(p)) { err(`manifest 条目文件不存在：${name}`, r); continue; }
      if (sha256(p) !== want) err(`快照哈希与 manifest 不一致（快照被手改？）：${name}`, r);
    }
  }
}

// ================= fix =================
function buildIndexBlock() {
  const docsDir = join(root, 'docs');
  if (!isDir(docsDir)) return null;
  const rows = walk(docsDir)
    .filter((f) => /\.md$/i.test(f))
    .map((f) => rel(docsDir, f))
    .filter((r) => r !== 'README.md' && !/(^|\/)(history|archive)\//.test(r) && !/(^|\/)变更\//.test(r))
    .sort()
    .map((r) => `- [${r}](${r})`);
  return [INDEX_BEGIN, ...rows, INDEX_END].join('\n');
}

function doFix() {
  const readme = join(root, 'docs', 'README.md');
  const block = buildIndexBlock();
  if (block == null) { warn('未发现 docs/ 目录，跳过索引重建'); return; }
  const prev = existsSync(readme) ? readTextWithEol(readme) : { text: '# 文档地图\n\n', eol: '\n', bom: false };
  let text = prev.text;
  if (text.includes(INDEX_BEGIN) && text.includes(INDEX_END)) {
    const re = new RegExp(`${INDEX_BEGIN}[\\s\\S]*?${INDEX_END}`);
    text = text.replace(re, block);
  } else {
    text = text.replace(/\n$/, '') + '\n\n' + block + '\n';
  }
  if (!existsSync(readme) || prev.text !== text) {
    mkdirSync(dirname(readme), { recursive: true });
    writeTextPreserving(readme, text, prev);
    console.log(`[${TAG}] 索引区块已重建：docs/README.md`);
  } else {
    console.log(`[${TAG}] 索引已是最新（skip）`);
  }
}

// ================= snapshot =================
function doSnapshot() {
  const docRel = positional[2];
  if (!docRel) die(TAG, 2, '用法：snapshot <docPath> --next vX.Y');
  const next = String(flags.next ?? '');
  if (!VERSION_RE.test(next)) die(TAG, 2, `--next 非法：「${next}」（形如 vX.Y 或 X.Y）`);
  const docAbs = join(root, docRel);
  if (!existsSync(docAbs)) die(TAG, 2, `文档不存在：${docRel}`);

  const { text, eol, bom } = readTextWithEol(docAbs);
  const fm = parseFrontmatter(text);
  const cur = fm.data.version;
  if (!cur) die(TAG, 1, `文档缺 frontmatter version，不猜版本：${docRel}`);
  if (!VERSION_RE.test(cur)) die(TAG, 1, `现版 version 形状非法：${cur}`);

  const dir = dirname(docAbs);
  const base = docRel.split('/').pop().replace(/\.md$/i, '');
  const histDir = join(dir, 'history');
  const snapName = `${base}-${cur}.md`;
  const snapAbs = join(histDir, snapName);
  const manifestAbs = join(histDir, 'manifest.json');
  const norm = (v) => String(v ?? '').replace(/^v/, '');
  // 版本号写法跟随现版（现版写 v1.0 就写 v1.1；写 1.0 就写 1.1），避免风格漂移
  const nextForDoc = cur.startsWith('v') ? `v${norm(next)}` : norm(next);
  const sameVersion = norm(cur) === norm(next);

  if (sameVersion) {
    // 重复执行同一命令：现版版本已是目标版本。
    // 判据 = 修订表最新行也已是该版本（说明上次执行完整走完）；否则是手改 version。
    const revLatest = tableRows(fm.body).filter((row) => VERSION_RE.test(row.cells[0] ?? '')).pop()?.cells[0];
    if (norm(revLatest) === norm(next)) {
      if (asJson) console.log(JSON.stringify({ ok: true, skipped: true, reason: 'already-snapshotted' }));
      else console.log(`[${TAG}] skip：现版与修订表已是 ${next}（幂等）`);
      process.exit(0);
    }
    die(TAG, 1, `现版版本已是 ${next} 但修订表最新行是 ${revLatest ?? '(无)'}——疑似手改 version，先人工确认`);
  }

  const note = String(flags.note ?? '基线冻结');
  const ref = String(flags.ref ?? '-');
  const by = String(flags.by ?? '-');
  const today = new Date().toISOString().slice(0, 10);
  const supersededTarget = `../${base}.md`;

  // 1) 快照：原文 + frontmatter 注入 archived/version/superseded-by + 取代提示
  let snapText;
  if (fm.hasFm) {
    const lines = text.split('\n');
    const end = lines.findIndex((l, i) => i > 0 && l.trim() === '---');
    const fmLines = lines.slice(1, end).filter((l) => !/^(status|superseded-by):/.test(l));
    fmLines.push('status: archived', `superseded-by: ${supersededTarget}`);
    snapText = ['---', ...fmLines, '---', '', `> 已被 ${next} 取代 → [现版](${supersededTarget})`, '', ...lines.slice(end + 1)].join('\n');
  } else {
    snapText = `---\nstatus: archived\nversion: ${cur}\nsuperseded-by: ${supersededTarget}\n---\n\n> 已被 ${next} 取代 → [现版](${supersededTarget})\n\n${text}`;
  }
  mkdirSync(histDir, { recursive: true });
  writeTextPreserving(snapAbs, snapText, { eol, bom });

  // 2) 现版 bump + 修订表追加
  let newText = text.replace(new RegExp(`^(version:\\s*)${cur.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'm'), `$1${nextForDoc}`);
  const revHeader = '| 版本 | 日期 | 变更摘要 | 依据 | 拍板人 | 快照 |';
  const newRow = `| ${nextForDoc} | ${today} | ${note} | ${ref} | ${by} | history/${snapName} |`;
  if (/##\s*修订记录/.test(newText)) {
    const lines = newText.split('\n');
    let lastRow = -1;
    let inRev = false;
    for (let i = 0; i < lines.length; i++) {
      if (/##\s*修订记录/.test(lines[i])) { inRev = true; continue; }
      if (inRev && /^##\s/.test(lines[i])) break;
      if (inRev && /^\|/.test(lines[i].trim())) lastRow = i;
    }
    if (lastRow >= 0) lines.splice(lastRow + 1, 0, newRow);
    else lines.push('', revHeader, '|---|---|---|---|---|---|', newRow);
    newText = lines.join('\n');
  } else {
    newText = newText.replace(/\n$/, '') + `\n\n## 修订记录\n${revHeader}\n|---|---|---|---|---|---|\n${newRow}\n`;
  }
  writeTextPreserving(docAbs, newText, { eol, bom });

  // 3) history/README.md 索引行（登记被快照的旧版；行插在表头 + 分隔行之后）
  const histIdx = join(histDir, 'README.md');
  const idxHeader = '| 版本 | 日期 | 摘要 | 依据 | 快照 |';
  const idxSep = '|---|---|---|---|---|';
  const idxRow = `| ${cur} | ${today} | ${note} | ${ref} | [${snapName}](${snapName}) |`;
  let idxText = existsSync(histIdx) ? readText(histIdx) : `# 版本索引\n\n${idxHeader}\n${idxSep}\n`;
  if (!idxText.includes(idxHeader)) idxText = idxText.replace(/\n$/, '') + `\n\n${idxHeader}\n${idxSep}\n`;
  const idxLines = idxText.split('\n');
  const isSep = (l) => /^\|[\s:|-]+\|$/.test(l.trim());
  const isRow = (l) => /^\|/.test(l.trim()) && !isSep(l) && !l.includes('版本 |');
  let lastIdxRow = -1;
  for (let i = 0; i < idxLines.length; i++) if (isRow(idxLines[i])) lastIdxRow = i;
  if (lastIdxRow < 0) {
    // 还没有任何数据行：锚在表头分隔行之后（而不是文件顶部）
    const headerAt = idxLines.findIndex((l) => l.includes('版本 |'));
    const sepAt = idxLines.findIndex((l, i) => i > headerAt && headerAt >= 0 && isSep(l));
    lastIdxRow = sepAt >= 0 ? sepAt : (headerAt >= 0 ? headerAt : idxLines.length - 1);
  }
  idxLines.splice(lastIdxRow + 1, 0, idxRow);
  writeTextPreserving(histIdx, idxLines.join('\n'), { eol });

  // 4) manifest sha256
  let manifest = {};
  if (existsSync(manifestAbs)) { try { manifest = JSON.parse(readText(manifestAbs)); } catch { manifest = {}; } }
  manifest[snapName] = { sha256: sha256(snapAbs), bytes: readFileSync(snapAbs).length, takenAt: new Date().toISOString() };
  writeTextPreserving(manifestAbs, JSON.stringify(manifest, null, 2) + '\n', { eol });

  // 5) 版本与修订表一致校验（版本索引登记的是旧版，不参与本校验）
  const after = parseFrontmatter(readText(docAbs));
  const revLatest = tableRows(after.body).filter((row) => VERSION_RE.test(row.cells[0] ?? '')).pop()?.cells[0];
  if (norm(after.data.version) !== norm(next) || norm(revLatest) !== norm(next)) {
    die(TAG, 1, `快照后版本校验失败：文档头=${after.data.version} 修订表最新行=${revLatest} 期望=${nextForDoc}`);
  }

  const summary = { ok: true, skipped: false, snapshot: `history/${snapName}`, from: cur, to: nextForDoc };
  if (asJson) console.log(JSON.stringify(summary, null, 2));
  else console.log(`[${TAG}] 快照完成：${docRel} ${cur} → ${nextForDoc}；快照 history/${snapName}；manifest 已记哈希`);
}

// ================= main =================
if (sub === 'snapshot') {
  doSnapshot();
} else if (sub === 'fix') {
  doFix();
  for (const w of warnings) console.warn(`  WARN  ${w.msg}`);
  if (asJson) console.log(JSON.stringify({ ok: true, action: 'fix', warnings }));
} else {
  doCheck();
  if (asJson) {
    console.log(JSON.stringify({ ok: errors.length === 0, errors, warnings }, null, 2));
  } else {
    console.log(`[${TAG}] ${root}`);
    for (const e of errors) console.log(`  ERROR ${e.file ?? ''}${e.line ? ':' + e.line : ''} — ${e.msg}`);
    for (const w of warnings) console.log(`  WARN  ${w.file ?? ''}${w.line ? ':' + w.line : ''} — ${w.msg}`);
    console.log(`[${TAG}] ${errors.length} error / ${warnings.length} warning`);
  }
  process.exit(errors.length ? 1 : 0);
}