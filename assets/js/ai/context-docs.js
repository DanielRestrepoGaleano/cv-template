'use strict';

/* ── Context documents for the AI Coach ───────────────────────────────────
 * Certificates, courses or notes are read locally (PDF/DOCX/TXT/MD), their
 * text is stored in localStorage (capped) and sent to an AI provider only
 * when the user explicitly sends a chat message. Files are never uploaded.
 * ─────────────────────────────────────────────────────────────────────────── */

const CONTEXT_DOC_MAX_CHARS = 12000;
const CONTEXT_DOC_MAX_FILE_BYTES = 10 * 1024 * 1024;
const CONTEXT_DOC_MAX_DOCS = 8;

let cvContextDocs = [];

function _ctxMsg(es, en) {
  return currentLang === 'es' ? es : en;
}

function loadContextDocs() {
  const raw = storageRead(STORAGE_KEYS.docs);
  if (!raw) { cvContextDocs = []; return; }
  try {
    const parsed = JSON.parse(raw);
    cvContextDocs = Array.isArray(parsed) ? parsed.filter(function (d) {
      return d && typeof d === 'object' && typeof d.name === 'string' && typeof d.text === 'string';
    }) : [];
  } catch (_) {
    cvContextDocs = [];
  }
}

function saveContextDocs() {
  return storageWrite(STORAGE_KEYS.docs, JSON.stringify(cvContextDocs));
}

function getContextDocs() { return cvContextDocs; }

function contextDocsListHtml() {
  if (!cvContextDocs.length) {
    return '<p class="context-docs-empty">' + _ctxMsg('Sin documentos de contexto.', 'No context documents yet.') + '</p>';
  }
  return cvContextDocs.map(function (doc) {
    const size = doc.size ? (Math.round(doc.size / 1024) + ' KB') : '';
    return '<div class="context-doc-item">' +
      '<span class="context-doc-name">' + escHtml(doc.name) + '</span>' +
      '<span class="context-doc-meta">' + escHtml(size) + '</span>' +
      '<button type="button" class="btn-remove" title="' + _ctxMsg('Eliminar', 'Remove') + '" onclick="removeContextDoc(\'' + escHtml(doc.id) + '\')">×</button>' +
      '</div>';
  }).join('');
}

function contextDocsHtml() {
  const isEs = currentLang === 'es';
  const title = isEs ? '📎 Documentos de contexto (IA)' : '📎 Context documents (AI)';
  const help = isEs
    ? 'Sube certificados, cursos o notas (PDF con texto, DOCX, TXT o MD). La IA los lee y sugiere si conviene añadirlos; no se envían hasta que preguntes en el chat.'
    : 'Add certificates, courses or notes (text PDF, DOCX, TXT or MD). The AI reads them and suggests whether to add them; nothing is sent until you ask in chat.';
  const uploadLbl = isEs ? 'Subir documento' : 'Add document';
  return `
    <div class="form-section" id="context-docs-section">
      <p class="form-section-title">${title}</p>
      <p class="backup-help">${help}</p>
      <div class="context-docs-actions">
        <label class="btn-add" for="context-doc-input">${uploadLbl}</label>
        <input type="file" id="context-doc-input" accept=".pdf,.docx,.txt,.md" style="display:none" onchange="handleContextDocUpload(this)">
      </div>
      <div id="context-docs-list" class="context-docs-list">${contextDocsListHtml()}</div>
      <div id="context-docs-status" class="backup-status" style="display:none"></div>
    </div>`;
}

function refreshContextDocsList() {
  const list = document.getElementById('context-docs-list');
  if (list) list.innerHTML = contextDocsListHtml();
}

function _contextDocStatus(ok, text) {
  const el = document.getElementById('context-docs-status');
  if (!el) return;
  el.className = 'backup-status ' + (ok ? 'ok' : 'err');
  el.textContent = text;
  el.style.display = 'block';
}

async function _extractContextDocText(file) {
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.pdf')) return _extractPDF(file);
  if (name.endsWith('.docx')) return _extractDOCX(file);
  return file.text();
}

async function handleContextDocUpload(input) {
  const files = Array.from(input.files || []);
  if (!files.length) return;
  const isEs = currentLang === 'es';
  _contextDocStatus(true, isEs ? 'Procesando documentos…' : 'Processing documents…');
  input.value = '';

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    try {
      if (cvContextDocs.length >= CONTEXT_DOC_MAX_DOCS) {
        throw new Error(isEs ? 'Se alcanzó el máximo de ' + CONTEXT_DOC_MAX_DOCS + ' documentos.' : 'Maximum of ' + CONTEXT_DOC_MAX_DOCS + ' documents reached.');
      }
      if (file.size > CONTEXT_DOC_MAX_FILE_BYTES) {
        throw new Error(isEs ? 'El archivo supera 10 MB.' : 'File exceeds 10 MB.');
      }
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      if (['pdf', 'docx', 'txt', 'md'].indexOf(ext) === -1) {
        throw new Error(isEs ? 'Formato no soportado.' : 'Unsupported format.');
      }
      let text = await _extractContextDocText(file);
      text = String(text || '').trim();
      if (!text) throw new Error(isEs ? 'No se pudo extraer texto (PDF escaneado u OCR).' : 'Could not extract text (scanned PDF or OCR).');
      if (text.length > CONTEXT_DOC_MAX_CHARS) text = text.slice(0, CONTEXT_DOC_MAX_CHARS);
      cvContextDocs.push({
        id: String(Date.now()) + '_' + Math.random().toString(36).slice(2, 8),
        name: file.name,
        kind: ext,
        size: file.size,
        text: text,
        addedAt: new Date().toISOString()
      });
    } catch (e) {
      _contextDocStatus(false, (isEs ? 'No se pudo añadir ' : 'Could not add ') + file.name + ': ' + (e && e.message ? e.message : 'error'));
      saveContextDocs();
      refreshContextDocsList();
      return;
    }
  }

  const ok = saveContextDocs();
  refreshContextDocsList();
  if (ok) _contextDocStatus(true, isEs ? 'Documentos guardados.' : 'Documents saved.');
  else _contextDocStatus(false, isEs ? 'No se pudieron guardar (espacio insuficiente).' : 'Could not save (storage full).');
}

function removeContextDoc(id) {
  cvContextDocs = cvContextDocs.filter(function (d) { return d.id !== id; });
  saveContextDocs();
  refreshContextDocsList();
}

/** Concatenated text for prompts; returns '' when there are no documents. */
function getContextDocsPromptText(maxChars) {
  const limit = maxChars || CONTEXT_DOC_MAX_CHARS;
  let out = '';
  for (let i = 0; i < cvContextDocs.length; i++) {
    const d = cvContextDocs[i];
    const block = '\n--- Document: ' + d.name + ' ---\n' + d.text + '\n';
    if (out.length + block.length > limit) break;
    out += block;
  }
  return out.trim();
}
