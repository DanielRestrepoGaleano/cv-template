'use strict';

/* ── Click-to-edit: click CV text to locate and edit it inline ────────────
 * Preview elements carry a data-edit path (e.g. "experiencia.0.cargo").
 * Clicking one focuses the matching editor field and lets the user edit the
 * text directly in the document (contenteditable). Changes are committed on
 * blur/Enter and never applied silently.
 * ─────────────────────────────────────────────────────────────────────────── */

let _inlineActive = null;

function _getPath(obj, path) {
  return path.split('.').reduce(function (cur, key) {
    return (cur == null) ? undefined : cur[key];
  }, obj);
}

function _setPath(obj, path, value) {
  const parts = path.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (cur[key] == null) cur[key] = /^\d+$/.test(parts[i + 1]) ? [] : {};
    cur = cur[key];
  }
  const last = parts[parts.length - 1];
  cur[last] = value;
}

function _findEditorControl(path) {
  const container = document.getElementById('form-container');
  if (!container) return null;
  const FIELD_PATHS = ['nombre', 'profesion', 'perfil', 'contacto.direccion', 'contacto.telefono', 'contacto.email'];
  if (FIELD_PATHS.indexOf(path) !== -1) {
    return container.querySelector('[data-field="' + path + '"]');
  }
  let m = path.match(/^links\.(\d+)\.(label|url)$/);
  if (m) return container.querySelector('[data-array="links"][data-index="' + m[1] + '"][data-key="' + m[2] + '"]');
  m = path.match(/^experiencia\.(\d+)\.logros\.(\d+)$/);
  if (m) return container.querySelector('[data-array="experiencia"][data-index="' + m[1] + '"][data-key="logros"]');
  m = path.match(/^experiencia\.(\d+)\.(cargo|ubicacion|fecha|descripcion)$/);
  if (m) return container.querySelector('[data-array="experiencia"][data-index="' + m[1] + '"][data-key="' + m[2] + '"]');
  m = path.match(/^educacion\.(\d+)\.(titulo|institucion|fecha)$/);
  if (m) return container.querySelector('[data-array="educacion"][data-index="' + m[1] + '"][data-key="' + m[2] + '"]');
  m = path.match(/^habilidades\.(\d+)\.(categoria|tecnologias)$/);
  if (m) return container.querySelector('[data-array="habilidades"][data-index="' + m[1] + '"][data-key="' + m[2] + '"]');
  m = path.match(/^certificaciones\.(\d+)$/);
  if (m) return container.querySelector('[data-array="certificaciones"][data-index="' + m[1] + '"]');
  return null;
}

function _getCaretOffset(el, x, y) {
  try {
    let node = null;
    let offset = 0;
    if (document.caretRangeFromPoint) {
      const r = document.caretRangeFromPoint(x, y);
      if (r) { node = r.startContainer; offset = r.startOffset; }
    } else if (document.caretPositionFromPoint) {
      const p = document.caretPositionFromPoint(x, y);
      if (p) { node = p.offsetNode; offset = p.offset; }
    }
    if (!node || !el.contains(node)) return null;
    const pre = document.createRange();
    pre.selectNodeContents(el);
    pre.setEnd(node, offset);
    return pre.toString().length;
  } catch (_) { return null; }
}

function focusEditorForPath(path, charOffset) {
  const panel = document.getElementById('editor-panel');
  if (panel && panel.classList.contains('collapsed')) {
    panel.classList.remove('collapsed');
    if (typeof updateToolbar === 'function') updateToolbar();
  }
  const control = _findEditorControl(path);
  if (!control) return;
  control.scrollIntoView({ behavior: 'smooth', block: 'center' });
  try { control.focus({ preventScroll: true }); } catch (_) { control.focus(); }
  if (typeof charOffset === 'number') {
    let selOffset = charOffset;
    const m = path.match(/^experiencia\.(\d+)\.logros\.(\d+)$/);
    if (m) {
      const exp = (cvData[currentLang].experiencia || [])[parseInt(m[1], 10)] || {};
      const j = parseInt(m[2], 10);
      let base = 0;
      for (let k = 0; k < j; k++) base += String((exp.logros || [])[k] || '').length + 1;
      selOffset = base + charOffset;
    } else if (path === 'contacto.direccion') {
      selOffset = null; // <br> separators make offsets ambiguous
    }
    if (selOffset != null && typeof control.setSelectionRange === 'function') {
      const len = (control.value || '').length;
      const pos = Math.max(0, Math.min(len, selOffset));
      try { control.setSelectionRange(pos, pos); } catch (_) { /* input may not support selection */ }
    }
  }
  control.classList.add('field-highlight');
  setTimeout(function () { control.classList.remove('field-highlight'); }, 1600);
}

function _isMultilinePath(path) {
  return path === 'perfil' || path === 'contacto.direccion' ||
    /^experiencia\.\d+\.logros\.\d+$/.test(path) ||
    /^experiencia\.\d+\.descripcion$/.test(path);
}

function _normalizeEditedValue(path, raw) {
  const value = String(raw == null ? '' : raw).replace(/\r\n/g, '\n');
  if (_isMultilinePath(path)) {
    return value.replace(/[ \t]+\n/g, '\n').trim();
  }
  return value.replace(/\s+/g, ' ').trim();
}

function _commitInlineEdit() {
  if (!_inlineActive) return;
  const active = _inlineActive;
  _inlineActive = null;
  const el = active.el;
  const value = _normalizeEditedValue(active.path, el.innerText != null ? el.innerText : el.textContent);
  el.removeAttribute('contenteditable');
  el.classList.remove('inline-editing');
  _setPath(cvData[currentLang], active.path, value);
  saveToStorage();
  renderCV();
  _syncEditorControl(active.path);
}

function _syncEditorControl(path) {
  const control = _findEditorControl(path);
  if (!control) return;
  const m = path.match(/^experiencia\.(\d+)\.logros\.(\d+)$/);
  if (m) {
    const exp = cvData[currentLang].experiencia[parseInt(m[1], 10)];
    control.value = (exp && exp.logros ? exp.logros : []).join('\n');
    return;
  }
  const value = _getPath(cvData[currentLang], path);
  control.value = value == null ? '' : value;
}

function _cancelInlineEdit() {
  if (!_inlineActive) return;
  const active = _inlineActive;
  _inlineActive = null;
  active.el.removeAttribute('contenteditable');
  active.el.classList.remove('inline-editing');
  active.el.textContent = active.original;
}

function _setCaretFromPoint(el, x, y) {
  try {
    let range = null;
    if (document.caretRangeFromPoint) {
      range = document.caretRangeFromPoint(x, y);
    } else if (document.caretPositionFromPoint) {
      const pos = document.caretPositionFromPoint(x, y);
      if (pos) {
        range = document.createRange();
        range.setStart(pos.offsetNode, pos.offset);
        range.collapse(true);
      }
    }
    if (range && el.contains(range.startContainer)) {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }
  } catch (_) { /* ignore caret-positioning failures */ }
}

function _startInlineEdit(el, path, x, y) {
  if (_inlineActive && _inlineActive.el !== el) _commitInlineEdit();
  if (_inlineActive && _inlineActive.el === el) return;

  _inlineActive = { el: el, path: path, original: el.textContent, multiline: _isMultilinePath(path) };
  el.setAttribute('contenteditable', 'true');
  el.setAttribute('spellcheck', 'false');
  el.classList.add('inline-editing');
  el.focus();
  if (typeof x === 'number' && typeof y === 'number') _setCaretFromPoint(el, x, y);
}

function _handlePreviewClick(event) {
  const target = event.target && event.target.closest ? event.target.closest('[data-edit]') : null;
  if (!target) return;
  // Keep normal link navigation working.
  if (target.closest('a')) return;
  if (target.isContentEditable) return;
  event.preventDefault();
  const path = target.getAttribute('data-edit');
  const caretOffset = _getCaretOffset(target, event.clientX, event.clientY);
  focusEditorForPath(path, caretOffset);
  _startInlineEdit(target, path, event.clientX, event.clientY);
}

function _handlePreviewKeydown(event) {
  if (!_inlineActive) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    _cancelInlineEdit();
    renderCV();
  } else if (event.key === 'Enter') {
    const allowNewline = _inlineActive.multiline && !event.ctrlKey && !event.metaKey;
    if (!allowNewline) {
      event.preventDefault();
      _commitInlineEdit();
    }
  }
}

function _handlePreviewFocusOut(event) {
  if (_inlineActive && event.target === _inlineActive.el) {
    _commitInlineEdit();
  }
}

function initInlineEditing() {
  const preview = document.getElementById('cv-preview');
  if (!preview || preview.__cvInlineBound) return;
  preview.__cvInlineBound = true;
  preview.addEventListener('click', _handlePreviewClick);
  preview.addEventListener('keydown', _handlePreviewKeydown);
  preview.addEventListener('focusout', _handlePreviewFocusOut);
}
