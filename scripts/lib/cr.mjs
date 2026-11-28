#!/usr/bin/env node
/**
 * cr.mjs — 变更记录（CR）台账：扫描、校验、索引渲染、backlog 视图（零依赖）。
 *
 * 约定：
 *   - 一变更一文件：docs/07-治理/变更/CR-YYYYMMDD-<ascii-slug>.md；文件名即 id，不设 id 字段；
 *   - frontmatter 只认单行标量（lib/frontmatter.mjs）；列表字段用英文逗号分隔；
 *   - 正文只放指针与证据，不复制规格正文；
 *   - 变更/archive/ 下的 CR 不参与校验与视图（已归档，历史不再变动）；
 *   - 索引 docs/07-治理/变更/README.md 是派生物，只由 `docs-gate fix` 生成，不手改。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeNewlines, parseFrontmatter } from './frontmatter.mjs';
import { parseReviewRecord } from './docs-state.mjs';

export const CR_DIR = 'docs/07-治理/变更';
export const CR_INDEX = `${CR_DIR}/README.md`;
export const CR_FILE_RE = /^CR-(\d{8})-[a-z0-9][a-z0-9-]*\.md$/;
export const CR_TYPES = ['feature', 'bug', 'chore', 'refactor', 'migration'];
export const CR_AFFECTS = ['spec', 'impl'];
export const CR_STATUSES = ['proposed', 'approved', 'doing', 'blocked', 'done', 'dropped'];
export const CR_PRIORITIES = ['P0', 'P1', 'P2', 'P3'];
export const CR_SIZES = ['S', 'M', 'L'];
/** 仍在进行/待办的状态（backlog 默认只看这些）。 */
export const CR_OPEN_STATUSES = ['proposed', 'approved', 'doing', 'blocked'];
export const CR_MAX_BODY_LINES = 120;
export const CR_INDEX_BEGIN = '<!-- cr-index:begin -->';
export const CR_INDEX_END = '<!-- cr-index:end -->';
export const CR_INDEX_HEAD = ['| ID | 类型 | 状态 | 优先级 | 规模 | 主题 | 更新 |', '|---|---|---|---|---|---|---|'];
/** 进入这些状态后，affects=spec 的 CR 必须已挂评审记录。 */
export const CR_REVIEW_REQUIRED_STATUSES = ['approved', 'doing', 'done'];

const readText = (abs) => {
  try {
    return readFileSync(abs, 'utf8');
  } catch {
    return '';
  }
};

/** 英文逗号分隔的列表字段。 */
export function splitList(value) {
  return String(value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/** 去掉 `#anchor` 后的仓库相对路径。 */
export function stripAnchor(value) {
  return String(value ?? '').split('#')[0].trim();
}

/** CR id = 文件名去扩展名。 */
export function crId(name) {
  return name.replace(/\.md$/i, '');
}

/** depends 值归一化为 id（容忍误写 `.md`）。 */
export function depId(value) {
  const text = String(value ?? '').trim();
  return text.toLowerCase().endsWith('.md') ? text.slice(0, -3) : text;
}

/** 正文（frontmatter 之后）；无 frontmatter 时返回全文。 */
export function bodyOf(change) {
  const { fm, text } = change;
  if (fm.present && fm.closed) return fm.lines.slice(fm.endLine + 1).join('\n');
  return normalizeNewlines(text);
}

/** 正文行数（末尾空行不计）。 */
export function bodyLineCount(change) {
  const lines = bodyOf(change).split('\n');
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines.length;
}

/** 扫 docs/07-治理/变更/ 顶层的 CR（不递归，archive/ 自然排除；README.md 跳过）。 */
export function scanChanges(root) {
  const dir = join(root, CR_DIR);
  if (!existsSync(dir)) return [];
  const changes = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    // 不跟随符号链接：避免 CR 实体逃出 变更/ 而不被 G12 管辖。
    if (!entry.isFile() || entry.isSymbolicLink()) continue;
    if (!entry.name.toLowerCase().endsWith('.md')) continue;
    if (entry.name === 'README.md' || entry.name.startsWith('.')) continue;
    const abs = join(dir, entry.name);
    const text = readText(abs);
    const fm = parseFrontmatter(text);
    changes.push({
      abs,
      rel: `${CR_DIR}/${entry.name}`,
      name: entry.name,
      id: crId(entry.name),
      text,
      fm,
      data: fm.data,
    });
  }
  // 固定码位序，避免 localeCompare 依赖 ICU 导致「A 机生成、B 机校验」误报。
  changes.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return changes;
}

/** 取 `## <名称>` 小节正文；不存在返回 null。 */
export function sectionText(body, name) {
  const lines = normalizeNewlines(body).split('\n');
  const start = lines.findIndex((line) => /^##\s+/.test(line) && line.includes(name));
  if (start < 0) return null;
  const out = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^##\s+/.test(lines[i])) break;
    out.push(lines[i]);
  }
  return out.join('\n');
}

/** 小节里是否有「真内容」：非空、不是注释、不是模板占位。 */
export function hasRealContent(text) {
  if (text === null) return false;
  return normalizeNewlines(text)
    .split('\n')
    .map((line) => line.trim())
    .some((line) => line !== ''
      && !line.startsWith('<!--')
      && !/^(待补|TBD|（待填）|\(待填\)|\{\{.*\}\})$/i.test(line)
      // 模板自带的说明行不算证据（否则 status=done 抄一行模板就能过 G12）。
      && !line.includes('前必填')
      && !line.includes('真实命令、测试名、输出摘录'));
}

/**
 * 校验单张 CR。
 * @returns {{errors: {code: string, message: string}[], warnings: {code: string, message: string}[]}}
 */
export function validateChange(root, change) {
  const errors = [];
  const warnings = [];
  const err = (code, message) => errors.push({ code, message });
  const warn = (code, message) => warnings.push({ code, message });
  const d = change.data;

  if (!CR_FILE_RE.test(change.name)) {
    err('E-CR-NAME', `文件名必须是 CR-YYYYMMDD-<ascii-slug>.md（收到 ${change.name}）`);
  }
  if (!change.fm.present || !change.fm.closed) {
    err('E-CR-FRONTMATTER', '缺 frontmatter 或首个 --- 块未闭合');
    return { errors, warnings };
  }

  if (!String(d.title ?? '').trim()) err('E-CR-FIELD', '缺必填字段 title');
  if (!CR_TYPES.includes(d.type)) err('E-CR-FIELD', `type 非法：${d.type ?? '（空）'}（只允许 ${CR_TYPES.join('|')}）`);
  if (!CR_AFFECTS.includes(d.affects)) err('E-CR-FIELD', `affects 非法：${d.affects ?? '（空）'}（只允许 spec|impl；spec=改动口径）`);
  if (!CR_STATUSES.includes(d.status)) err('E-CR-FIELD', `status 非法：${d.status ?? '（空）'}（只允许 ${CR_STATUSES.join('|')}）`);
  if (d.priority !== undefined && d.priority !== '' && !CR_PRIORITIES.includes(d.priority)) {
    err('E-CR-FIELD', `priority 非法：${d.priority}（只允许 P0|P1|P2|P3）`);
  }
  if (d.size !== undefined && d.size !== '' && !CR_SIZES.includes(d.size)) {
    err('E-CR-FIELD', `size 非法：${d.size}（只允许 S|M|L；S 不建单）`);
  }
  const updated = String(d.updated ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(updated) || Number.isNaN(Date.parse(updated))) {
    err('E-CR-FIELD', `updated 非法：${updated || '（空）'}（应形如 2026-11-28）`);
  }

  for (const item of splitList(d.spec)) {
    const path = stripAnchor(item);
    if (!path) continue;
    if (!existsSync(join(root, path))) err('E-CR-REF', `spec 指向的文件不存在：${path}`);
  }
  const reviews = splitList(d.review).map(stripAnchor).filter(Boolean);
  for (const review of reviews) {
    if (!existsSync(join(root, review))) {
      err('E-CR-REF', `review 指向的文件不存在：${review}`);
    }
  }
  const size = d.size || 'M';
  const needsReview =
    (CR_REVIEW_REQUIRED_STATUSES.includes(d.status) && d.affects === 'spec') ||
    (d.status === 'done' && (size === 'M' || size === 'L'));
  if (needsReview && reviews.length === 0) {
    err(
      'E-CR-REVIEW',
      d.affects === 'spec'
        ? `affects=spec 且 status=${d.status} 时必须挂 review（文档就绪评审，kind=docs）`
        : `size=${size} 且 status=done 时必须挂 review（变更评审，kind=change）`,
    );
  }
  if (reviews.length > 0) {
    const records = reviews.map((path) => ({ path, rec: parseReviewRecord(readText(join(root, path))) }));
    const hasDocsReview = records.some((r) => r.rec && (r.rec.kind === 'docs' || r.rec.kind === undefined));
    if (d.affects === 'spec' && CR_REVIEW_REQUIRED_STATUSES.includes(d.status) && !hasDocsReview) {
      err('E-CR-REVIEW-KIND', `affects=spec 且 status=${d.status} 至少需要一份 kind=docs 的文档就绪评审`);
    }
    if (d.status === 'done' && (size === 'M' || size === 'L')) {
      if (!records.some((r) => r.rec && r.rec.kind === 'change')) {
        err('E-CR-REVIEW-KIND', 'status=done 的 M/L 变更必须有 kind=change 的评审记录');
      }
      const bad = records.filter((r) => !(r.rec && r.rec.status === 'approved' && Number(r.rec.blocking ?? 0) === 0));
      if (bad.length > 0) {
        err('E-CR-REVIEW-BLOCK', `done 时所有评审记录必须 approved 且 blocking=0：${bad.map((r) => r.path).join('、')}`);
      }
    }
  }
  for (const dep of splitList(d.depends)) {
    if (!existsSync(join(root, CR_DIR, `${depId(dep)}.md`))) err('E-CR-REF', `depends 指向的 CR 不存在：${dep}`);
  }

  if (d.status === 'done' && !hasRealContent(sectionText(bodyOf(change), '验证证据'))) {
    err('E-CR-EVIDENCE', 'status=done 必须填「## 验证证据」（真实命令/测试名/输出摘录）');
  }
  if (d.status === 'blocked' && !String(d.blocked_by ?? '').trim()) {
    err('E-CR-BLOCKED', 'status=blocked 必须填 blocked_by（OP / CR / 外部依赖）');
  }
  if (d.type === 'bug') {
    const missing = ['复现', '根因', '回归测试'].filter((name) => sectionText(bodyOf(change), name) === null);
    if (missing.length > 0) warn('W-CR-BUG-SECTIONS', `bug 缺小节：${missing.join('、')}`);
  }
  if (bodyLineCount(change) > CR_MAX_BODY_LINES) {
    warn('W-CR-LONG', `正文 ${bodyLineCount(change)} 行 > ${CR_MAX_BODY_LINES} 行：CR 只放指针与证据，规格正文回写到 01–06 阶段文档`);
  }

  return { errors, warnings };
}

// --- 索引（派生视图） --------------------------------------------------------

const escapeCell = (value) => String(value ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ').trim();

/** 一张 CR 的索引行（缺省 priority=P2 / size=M，与文档一致）。 */
export function indexRowOf(change) {
  const d = change.data;
  return `| [${change.id}](${change.id}.md) | ${escapeCell(d.type)} | ${escapeCell(d.status)} | ${escapeCell(d.priority || 'P2')} | ${escapeCell(d.size || 'M')} | ${escapeCell(d.title)} | ${escapeCell(d.updated)} |`;
}

/** 索引区块完整行（含起止标记），按 id 升序。 */
export function renderIndexBlock(changes) {
  return [CR_INDEX_BEGIN, ...CR_INDEX_HEAD, ...changes.map(indexRowOf), CR_INDEX_END];
}

/** 从 README 文本里取索引行：只认 cr-index 区块内的 `| [` 行（与 docs-gate fix 的修复范围一致）。 */
function extractIndexBlockRows(text) {
  const lines = normalizeNewlines(text).split('\n');
  const begin = lines.findIndex((line) => line.includes(CR_INDEX_BEGIN));
  const end = lines.findIndex((line) => line.includes(CR_INDEX_END));
  if (begin < 0 || end < 0 || end < begin) return null;
  return lines
    .slice(begin, end + 1)
    .map((line) => line.trim())
    .filter((line) => line.startsWith('| ['));
}

/** 索引与磁盘逐行对比；完全一致（含顺序、且区块外无手工行）返回 null。 */
export function indexMismatch(text, changes) {
  const expected = changes.map(indexRowOf);
  const allRows = normalizeNewlines(text)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('| ['));
  const block = extractIndexBlockRows(text);
  if (block === null) {
    // 没有标记区块又要记账：无法区分「索引」与「正文表格」，直接判缺失（fix 会建区块）。
    if (changes.length === 0) return null;
    return { missing: expected, extra: [], strayCount: 0, noMarkers: true };
  }
  const missing = expected.filter((row) => !block.includes(row));
  const extra = block.filter((row) => !expected.includes(row));
  const strayCount = allRows.length - block.length; // 区块外的手工行：fix 会清掉
  const ordered = strayCount === 0 && block.length === expected.length && block.every((row, i) => row === expected[i]);
  if (ordered) return null;
  return { missing, extra, strayCount, noMarkers: false };
}

// --- backlog 视图 ------------------------------------------------------------

const PRIORITY_RANK = { P0: 0, P1: 1, P2: 2, P3: 3 };

function compareItems(a, b) {
  const pa = PRIORITY_RANK[a.data.priority || 'P2'];
  const pb = PRIORITY_RANK[b.data.priority || 'P2'];
  if (pa !== pb) return pa - pb;
  // 批次：有批次的排在前，backlog（未分批）排在后。
  const ba = String(a.data.batch ?? '').trim() || '\uffff';
  const bb = String(b.data.batch ?? '').trim() || '\uffff';
  if (ba !== bb) return ba < bb ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** open 项按 priority → batch → id 排序；可按 batch 过滤。 */
export function sortBacklog(changes, { batch } = {}) {
  return changes
    .filter((change) => CR_OPEN_STATUSES.includes(change.data.status))
    .filter((change) => (batch ? String(change.data.batch ?? '').trim() === batch : true))
    .slice()
    .sort(compareItems);
}

function findCycle(items, byId) {
  const state = new Map();
  const stack = [];
  let cycle = null;
  const dfs = (id) => {
    state.set(id, 1);
    stack.push(id);
    for (const raw of splitList(byId.get(id).data.depends)) {
      const dep = depId(raw);
      if (!byId.has(dep)) continue;
      const s = state.get(dep) ?? 0;
      if (s === 0) {
        if (dfs(dep)) return true;
      } else if (s === 1) {
        const at = stack.indexOf(dep);
        cycle = stack.slice(at).concat(dep);
        return true;
      }
    }
    state.set(id, 2);
    stack.pop();
    return false;
  };
  for (const item of items) {
    if ((state.get(item.id) ?? 0) === 0 && dfs(item.id)) break;
  }
  return cycle;
}

/**
 * 拓扑排序（只在给定集合内连边；集合外的 depends 视为已满足的外部约束）。
 * @returns {{ordered: object[], cycle: string[]|null}}
 */
export function topoOrder(items) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const indegree = new Map(items.map((item) => [item.id, 0]));
  const adj = new Map(items.map((item) => [item.id, []]));
  for (const item of items) {
    for (const raw of splitList(item.data.depends)) {
      const dep = depId(raw);
      if (!byId.has(dep)) continue;
      indegree.set(item.id, indegree.get(item.id) + 1);
      adj.get(dep).push(item.id);
    }
  }
  const ready = items.filter((item) => indegree.get(item.id) === 0).sort(compareItems);
  const ordered = [];
  while (ready.length > 0) {
    const item = ready.shift();
    ordered.push(item);
    for (const next of adj.get(item.id)) {
      indegree.set(next, indegree.get(next) - 1);
      if (indegree.get(next) === 0) {
        ready.push(byId.get(next));
        ready.sort(compareItems);
      }
    }
  }
  if (ordered.length === items.length) return { ordered, cycle: null };
  return { ordered, cycle: findCycle(items, byId) };
}

/** doing/blocked 且 updated 早于 days 天的项。 */
export function staleItems(items, days, now = Date.now()) {
  const cutoff = now - days * 24 * 60 * 60 * 1000;
  return items.filter((item) => {
    if (!['doing', 'blocked'].includes(item.data.status)) return false;
    const at = Date.parse(String(item.data.updated ?? ''));
    return !Number.isNaN(at) && at < cutoff;
  });
}

/** spec 指针重叠的 open 项（多人并行预警）。 */
export function findConflicts(items) {
  const map = new Map();
  for (const item of items) {
    for (const raw of splitList(item.data.spec)) {
      const path = stripAnchor(raw);
      if (!path) continue;
      if (!map.has(path)) map.set(path, new Set());
      map.get(path).add(item.id);
    }
  }
  return [...map.entries()]
    .filter(([, ids]) => ids.size > 1)
    .map(([path, ids]) => ({ path, ids: [...ids].sort() }))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}
