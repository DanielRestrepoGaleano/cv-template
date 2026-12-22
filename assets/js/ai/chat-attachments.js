'use strict';

/* ── Chat attachments: local extraction + vision fallback ──────────────────
 * Text is extracted locally (cheaper prompt tokens). If a PDF has no usable
 * text (scanned/image) or the user forces it, pages are rendered locally to
 * images and sent to a vision-capable model. Files are never uploaded until
 * the user explicitly sends the chat message.
 * ─────────────────────────────────────────────────────────────────────────── */

const CHAT_ATTACH_MAX_FILES = 5;
const CHAT_ATTACH_MAX_BYTES = 10 * 1024 * 1024;
const CHAT_ATTACH_MAX_RENDER_PAGES = 5;
const CHAT_ATTACH_MAX_MEDIA = 8;
const CHAT_ATTACH_TEXT_CAP = 12000;

let chatAttachments = [];

function _attMsg(es, en) {
  return currentLang === 'es' ? es : en;
}

function getPendingChatAttachments() { return chatAttachments; }

function clearChatAttachments() {
  chatAttachments = [];
  const status = document.getElementById('chat-attachment-status');
  if (status) { status.style.display = 'none'; status.textContent = ''; }
  renderChatAttachments();
}

function removeChatAttachment(id) {
  chatAttachments = chatAttachments.filter(function (a) { return a.id !== id; });
  renderChatAttachments();
}

function _chatAttachmentStatus(ok, text) {
  const el = document.getElementById('chat-attachment-status');
  if (!el) return;
  el.className = 'chat-attachment-status ' + (ok ? 'ok' : 'err');
  el.textContent = text;
  el.style.display = 'block';
}

function _attachmentSummary(att) {
  if (att.text) return _attMsg('texto extraído', 'text extracted');
  if (att.media && att.media.length) {
    let label = _attMsg('imagen/PDF como imagen', 'image/PDF as image');
    if (att.pages && att.pages > att.media.length) {
      label += ' (' + att.media.length + '/' + att.pages + ')';
    }
    return label;
  }
  return _attMsg('sin contenido legible', 'no readable content');
}

function renderChatAttachments() {
  const list = document.getElementById('chat-attachments-list');
  if (list) {
    list.innerHTML = chatAttachments.map(function (att) {
      const icon = (att.kind === 'pdf' || att.kind === 'docx') ? '📄' : (att.kind === 'image' ? '🖼️' : '📝');
      return '<div class="chat-attachment-chip">' +
        '<span class="chat-attachment-icon">' + icon + '</span>' +
        '<span class="chat-attachment-name">' + escHtml(att.name) + '</span>' +
        '<span class="chat-attachment-kind">' + escHtml(_attachmentSummary(att)) + '</span>' +
        '<button type="button" class="btn-remove chat-attachment-remove" title="' + escHtml(_attMsg('Quitar', 'Remove')) + '" onclick="removeChatAttachment(\'' + escHtml(att.id) + '\')">×</button>' +
        '</div>';
    }).join('');
  }
  const btn = document.getElementById('chat-attach-button');
  if (btn) btn.textContent = _attMsg('📎 Adjuntar', '📎 Attach');
  const hint = document.getElementById('chat-attach-hint');
  if (hint) hint.textContent = _attMsg('PDF, DOCX, TXT o imagen · PDF escaneado = visión', 'PDF, DOCX, TXT or image · scanned PDF = vision');
  const forceLabel = document.getElementById('chat-force-vision-label');
  if (forceLabel) forceLabel.textContent = _attMsg('Leer PDF como imagen', 'Read PDF as image');
}

function initChatAttachments() {
  renderChatAttachments();
}

function _fileToDataUrl(file) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onload = function () { resolve(reader.result); };
    reader.onerror = function () { reject(new Error(_attMsg('No se pudo leer el archivo.', 'Could not read the file.'))); };
    reader.readAsDataURL(file);
  });
}

function _loadImage(src) {
  return new Promise(function (resolve, reject) {
    const img = new Image();
    img.onload = function () { resolve(img); };
    img.onerror = function () { reject(new Error(_attMsg('No se pudo cargar la imagen.', 'Could not load the image.'))); };
    img.src = src;
  });
}

async function _imageMediaFromFile(file) {
  const dataUrl = await _fileToDataUrl(file);
  const img = await _loadImage(dataUrl);
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (!width || !height) throw new Error(_attMsg('Imagen inválida.', 'Invalid image.'));
  const maxDim = 1600;
  const scale = Math.min(1, maxDim / Math.max(width, height));
  if (scale < 1) {
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return { mime: 'image/jpeg', dataUrl: canvas.toDataURL('image/jpeg', 0.85) };
}

function _isUsablePdfText(text, pages) {
  const raw = String(text || '');
  const bad = (raw.match(/\uFFFD/g) || []).length;
  if (bad > raw.length * 0.03) return false;
  const trimmed = raw.replace(/\uFFFD/g, '').trim();
  if (trimmed.length < 200) return false;
  if (trimmed.length / Math.max(1, pages) < 60) return false;
  const meaningful = (trimmed.match(/[A-Za-z0-9\u00C0-\u024F]/g) || []).length;
  return (meaningful / trimmed.length) >= 0.3;
}

async function _processPdf(file, forceVision, maxMedia) {
  if (typeof pdfjsLib === 'undefined') {
    throw new Error(_attMsg('PDF.js no está disponible.', 'PDF.js is not available.'));
  }
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
  const pages = pdf.numPages;

  let text = '';
  if (!forceVision) {
    for (let p = 1; p <= pages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      text += content.items.map(function (item) { return item.str; }).join(' ') + '\n';
    }
    text = text.trim();
    if (_isUsablePdfText(text, pages)) {
      return { text: text.slice(0, CHAT_ATTACH_TEXT_CAP), media: [], pages: pages, kind: 'pdf' };
    }
  }

  const media = [];
  const limit = Math.min(pages, CHAT_ATTACH_MAX_RENDER_PAGES, Math.max(0, maxMedia || 0));
  if (limit <= 0) {
    throw new Error(_attMsg('Se alcanzó el límite de imágenes para visión.', 'Image limit for vision reached.'));
  }
  for (let p = 1; p <= limit; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 1.4 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: viewport }).promise;
    media.push({ mime: 'image/jpeg', dataUrl: canvas.toDataURL('image/jpeg', 0.85) });
  }
  if (!media.length) throw new Error(_attMsg('No se pudo leer el PDF.', 'Could not read the PDF.'));
  return { text: '', media: media, pages: pages, kind: 'pdf' };
}

async function _processDocx(file) {
  if (typeof _extractDOCX !== 'function') {
    throw new Error(_attMsg('No se pudo preparar el lector DOCX.', 'Could not prepare the DOCX reader.'));
  }
  const text = String(await _extractDOCX(file) || '').trim();
  if (!text) throw new Error(_attMsg('No se pudo extraer texto del DOCX.', 'Could not extract text from the DOCX.'));
  return { text: text.slice(0, CHAT_ATTACH_TEXT_CAP), media: [], kind: 'docx' };
}

async function _processTextFile(file) {
  const text = String(await file.text() || '').trim();
  if (!text) throw new Error(_attMsg('El archivo está vacío.', 'The file is empty.'));
  return { text: text.slice(0, CHAT_ATTACH_TEXT_CAP), media: [], kind: (file.name.split('.').pop() || '').toLowerCase() };
}

async function handleChatAttachmentSelect(input) {
  const files = Array.from(input.files || []);
  if (!files.length) return;
  input.value = '';
  const isEs = currentLang === 'es';
  const forceEl = document.getElementById('chat-force-vision');
  const forceVision = !!(forceEl && forceEl.checked);
  _chatAttachmentStatus(true, isEs ? 'Procesando archivos…' : 'Processing files…');

  for (let i = 0; i < files.length; i++) {
    if (chatAttachments.length >= CHAT_ATTACH_MAX_FILES) {
      _chatAttachmentStatus(false, isEs ? 'Máximo ' + CHAT_ATTACH_MAX_FILES + ' archivos.' : 'Maximum ' + CHAT_ATTACH_MAX_FILES + ' files.');
      renderChatAttachments();
      return;
    }
    const file = files[i];
    try {
      if (file.size > CHAT_ATTACH_MAX_BYTES) {
        throw new Error(isEs ? 'El archivo supera 10 MB.' : 'File exceeds 10 MB.');
      }
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      const isImage = /^(jpe?g|png|webp|gif|avif)$/.test(ext);
      const isSupported = isImage || ['pdf', 'docx', 'txt', 'md'].indexOf(ext) !== -1;
      if (!isSupported) throw new Error(isEs ? 'Formato no soportado.' : 'Unsupported format.');

      const existingMedia = chatAttachments.reduce(function (n, a) { return n + ((a.media && a.media.length) || 0); }, 0);
      const remainingMedia = Math.max(0, CHAT_ATTACH_MAX_MEDIA - existingMedia);
      let result;
      if (isImage) {
        if (remainingMedia < 1) {
          throw new Error(isEs ? 'Se alcanzó el límite de imágenes para visión.' : 'Image limit for vision reached.');
        }
        result = { text: '', media: [await _imageMediaFromFile(file)], kind: 'image' };
      } else if (ext === 'pdf') {
        result = await _processPdf(file, forceVision, remainingMedia);
      } else if (ext === 'docx') {
        result = await _processDocx(file);
      } else {
        result = await _processTextFile(file);
      }

      chatAttachments.push({
        id: String(Date.now()) + '_' + Math.random().toString(36).slice(2, 8),
        name: file.name,
        kind: result.kind || ext,
        size: file.size,
        text: result.text || '',
        media: result.media || [],
        pages: result.pages || 0
      });
    } catch (e) {
      _chatAttachmentStatus(false, (isEs ? 'No se pudo añadir ' : 'Could not add ') + file.name + ': ' + (e && e.message ? e.message : 'error'));
      renderChatAttachments();
      return;
    }
  }
  renderChatAttachments();
  _chatAttachmentStatus(true, isEs ? 'Archivos listos para enviar.' : 'Files ready to send.');
}
