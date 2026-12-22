'use strict';

/* ── Shared pure helpers ─────────────────────────────────────────────────── */

/** Escape a value for safe insertion into HTML attribute or text content. */
function escHtml(s) {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Split a multiline value into non-empty, trimmed lines. */
function splitLines(value) {
  return String(value || '').split('\n').map(function (line) { return line.trim(); }).filter(Boolean);
}

/** Produce a safe filename slug from a candidate name. */
function toFilename(name) {
  return String(name || 'CV').trim().replace(/\s+/g, '_').replace(/[^\w-]/g, '');
}
