#!/usr/bin/env node
/**
 * frontmatter.mjs — 极简 frontmatter 解析（零依赖，docs-gate 与 cr.mjs 共用）。
 *
 * 只解析文件首个 `---` 块里的 `key: value`，支持成对引号剥离；
 * 不实现 YAML 列表 / 多行 / 嵌套——CR 与文档头的字段都是单行标量。
 * 无 frontmatter 不算错误（返回 present:false），有但未闭合返回 closed:false。
 */

export function stripBom(text) {
  return String(text ?? '').replace(/^\uFEFF/, '');
}

export function normalizeNewlines(text) {
  return String(text ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

export function unquote(value) {
  if (value.length >= 2) {
    const first = value[0];
    const last = value[value.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) return value.slice(1, -1);
  }
  return value;
}

/**
 * @param {string} raw file content.
 * @returns {{present: boolean, closed: boolean, data: Record<string,string>, endLine: number, lines: string[]}}
 */
export function parseFrontmatter(raw) {
  const text = normalizeNewlines(stripBom(raw));
  const lines = text.split('\n');
  if (lines.length === 0 || (lines[0] ?? '').trim() !== '---') {
    return { present: false, closed: true, data: {}, endLine: -1, lines };
  }
  let end = -1;
  for (let i = 1; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (trimmed === '---' || trimmed === '...') {
      end = i;
      break;
    }
  }
  if (end < 0) return { present: true, closed: false, data: {}, endLine: -1, lines };
  const data = {};
  for (let i = 1; i < end; i += 1) {
    const m = /^([A-Za-z0-9_.\-]+)\s*:\s*(.*)$/.exec(lines[i]);
    if (!m) continue;
    data[m[1]] = unquote(m[2].trim());
  }
  return { present: true, closed: true, data, endLine: end, lines };
}
