'use strict';

/* ── Safe minimal Markdown renderer for assistant chat messages ───────────
 * All user/model text is HTML-escaped before any formatting is applied.
 * Supports headings, bold/italic, inline code, fenced code, lists, links,
 * blockquotes, horizontal rules and simple pipe tables.
 * ─────────────────────────────────────────────────────────────────────────── */

function _mdInline(text) {
  const codes = [];
  let s = escHtml(String(text == null ? '' : text));
  s = s.replace(/`([^`]+)`/g, function (_, code) {
    const idx = codes.length;
    codes.push('<code>' + code + '</code>');
    return '\u0000CODE' + idx + '\u0000';
  });
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/\u0000CODE(\d+)\u0000/g, function (_, idx) { return codes[Number(idx)]; });
  return s;
}

function _renderChatMarkdown(text) {
  const lines = String(text == null ? '' : text).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;

  const isListItem = function (line) { return /^\s*[-*+•]\s+/.test(line); };
  const isOrdered = function (line) { return /^\s*\d+[.)]\s+/.test(line); };
  const isHeading = function (line) { return /^(#{1,6})\s+/.test(line); };
  const isQuote = function (line) { return /^\s*>\s?/.test(line); };
  const isHr = function (line) { return /^\s*([-*_])(\s*\1){2,}\s*$/.test(line); };
  const isTableStart = function (line, next) {
    return line.indexOf('|') !== -1 && next && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(next);
  };

  while (i < lines.length) {
    const line = lines[i];

    if (/^\s*```/.test(line)) {
      const code = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) { code.push(lines[i]); i++; }
      if (i < lines.length) i++;
      out.push('<pre><code>' + escHtml(code.join('\n')) + '</code></pre>');
      continue;
    }

    if (!line.trim()) { i++; continue; }

    let m = line.match(/^(#{1,6})\s+(.*)$/);
    if (m) {
      const level = Math.min(6, m[1].length + 1);
      out.push('<h' + level + '>' + _mdInline(m[2]) + '</h' + level + '>');
      i++;
      continue;
    }

    if (isHr(line)) { out.push('<hr>'); i++; continue; }

    if (isQuote(line)) {
      const quote = [];
      while (i < lines.length && isQuote(lines[i])) {
        quote.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      out.push('<blockquote>' + quote.map(_mdInline).join('<br>') + '</blockquote>');
      continue;
    }

    if (isTableStart(line, lines[i + 1])) {
      const parseRow = function (row) {
        return row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); });
      };
      const header = parseRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() !== '' && lines[i].indexOf('|') !== -1) {
        rows.push(parseRow(lines[i]));
        i++;
      }
      out.push('<table class="chat-table"><thead><tr>' +
        header.map(function (c) { return '<th>' + _mdInline(c) + '</th>'; }).join('') +
        '</tr></thead><tbody>' +
        rows.map(function (r) {
          return '<tr>' + r.map(function (c) { return '<td>' + _mdInline(c) + '</td>'; }).join('') + '</tr>';
        }).join('') +
        '</tbody></table>');
      continue;
    }

    if (isListItem(line)) {
      const items = [];
      while (i < lines.length && isListItem(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+•]\s+/, ''));
        i++;
      }
      out.push('<ul>' + items.map(function (it) { return '<li>' + _mdInline(it) + '</li>'; }).join('') + '</ul>');
      continue;
    }

    if (isOrdered(line)) {
      const items = [];
      while (i < lines.length && isOrdered(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ''));
        i++;
      }
      out.push('<ol>' + items.map(function (it) { return '<li>' + _mdInline(it) + '</li>'; }).join('') + '</ol>');
      continue;
    }

    const para = [];
    while (i < lines.length && lines[i].trim() !== '' &&
           !/^\s*```/.test(lines[i]) && !isHeading(lines[i]) && !isHr(lines[i]) &&
           !isQuote(lines[i]) && !isListItem(lines[i]) && !isOrdered(lines[i]) &&
           !isTableStart(lines[i], lines[i + 1])) {
      para.push(lines[i]);
      i++;
    }
    if (!para.length) { para.push(lines[i]); i++; }
    out.push('<p>' + para.map(_mdInline).join('<br>') + '</p>');
  }

  return out.join('');
}
