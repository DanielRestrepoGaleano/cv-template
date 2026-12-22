'use strict';

/* ── AI import: file validation, text extraction, response parsing ──────── */

const CV_MAX_BYTES = 10 * 1024 * 1024; // 10 MB
let _importStatusTimer = null;

function onCVFileSelected(input) {
  const infoEl = document.getElementById('ai-file-info');
  if (!infoEl) return;
  const file = input.files && input.files[0];
  if (!file) { infoEl.textContent = ''; return; }
  const mb = (file.size / (1024 * 1024)).toFixed(2);
  infoEl.textContent = `${file.name} (${mb} MB)`;
}

async function _validateCVFile(file) {
  if (!file) throw new Error(_msg('No seleccionaste ningún archivo.', 'No file selected.'));

  const lastDot = file.name.lastIndexOf('.');
  if (lastDot === -1) {
    throw new Error(_msg('El archivo no tiene extensión. Solo se aceptan archivos .pdf o .docx.', 'The file has no extension. Only .pdf or .docx files are supported.'));
  }
  const ext = file.name.slice(lastDot + 1).toLowerCase();
  if (ext !== 'pdf' && ext !== 'docx') {
    throw new Error(_msg('Formato no válido. Solo se aceptan archivos .pdf o .docx.', 'Invalid format. Only .pdf or .docx files are supported.'));
  }

  if (file.size === 0) throw new Error(_msg('El archivo está vacío.', 'The file is empty.'));
  if (file.size > CV_MAX_BYTES) {
    throw new Error(_msg('El archivo supera el límite de 10 MB.', 'The file exceeds the 10 MB limit.'));
  }

  // Magic-byte check
  const header = await file.slice(0, 8).arrayBuffer();
  const b = new Uint8Array(header);

  if (ext === 'pdf') {
    if (!(b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46)) {
      throw new Error(_msg('El archivo no es un PDF válido (firma de bytes incorrecta).', 'The file is not a valid PDF (incorrect byte signature).'));
    }
  } else if (ext === 'docx') {
    if (!(b[0] === 0x50 && b[1] === 0x4B)) {
      throw new Error(_msg('El archivo no es un DOCX válido (firma de bytes incorrecta).', 'The file is not a valid DOCX (incorrect byte signature).'));
    }
  }
}

async function _extractText(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (ext === 'pdf') return _extractPDF(file);
  if (ext === 'docx') return _extractDOCX(file);
  throw new Error(_msg('Formato no soportado.', 'Unsupported format.'));
}

async function _extractPDF(file) {
  if (typeof pdfjsLib === 'undefined') {
    throw new Error(_msg('La librería PDF.js no está disponible. Recarga la página e intenta de nuevo.', 'PDF.js is not available. Reload the page and try again.'));
  }

  const buffer = await file.arrayBuffer();
  const loadTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadTask.promise;

  let text = '';
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    text += content.items.map(i => i.str).join(' ') + '\n';
  }
  return text;
}

async function _extractDOCX(file) {
  if (typeof JSZip === 'undefined') {
    throw new Error(_msg('La librería JSZip no está disponible. Recarga la página e intenta de nuevo.', 'JSZip is not available. Reload the page and try again.'));
  }

  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  const entry = zip.file('word/document.xml');
  if (!entry) throw new Error(_msg('Archivo DOCX inválido: no contiene word/document.xml.', 'Invalid DOCX file: it does not contain word/document.xml.'));

  const xml = await entry.async('text');
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'application/xml');

  const paragraphs = doc.getElementsByTagName('w:p');
  let text = '';
  for (let i = 0; i < paragraphs.length; i++) {
    const tNodes = paragraphs[i].getElementsByTagName('w:t');
    let line = '';
    for (let j = 0; j < tNodes.length; j++) line += tNodes[j].textContent;
    if (line.trim()) text += line.trim() + '\n';
  }
  return text;
}

function _parseResponse(raw) {
  let cleaned = raw.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
  }

  const p = JSON.parse(cleaned);

  const required = ['nombre', 'profesion', 'contacto', 'links',
    'perfil', 'experiencia', 'educacion', 'habilidades', 'certificaciones'];
  for (const k of required) {
    if (!(k in p)) throw new Error(_msg('Campo faltante en la respuesta de la IA: ', 'Missing field in the AI response: ') + k);
  }

  const str = (v) => String(v || '').trim();
  const arr = (v) => Array.isArray(v) ? v : [];

  return {
    nombre: str(p.nombre),
    profesion: str(p.profesion),
    contacto: {
      direccion: str(p.contacto && p.contacto.direccion),
      telefono: str(p.contacto && p.contacto.telefono),
      email: str(p.contacto && p.contacto.email)
    },
    links: arr(p.links).map(lk => ({
      label: str(lk.label),
      url: str(lk.url)
    })).filter(lk => lk.label || lk.url),
    perfil: str(p.perfil),
    experiencia: arr(p.experiencia).map(exp => ({
      cargo: str(exp.cargo),
      ubicacion: str(exp.ubicacion),
      fecha: str(exp.fecha),
      descripcion: str(exp.descripcion),
      logros: arr(exp.logros).map(l => str(l)).filter(Boolean)
    })).filter(exp => exp.cargo),
    educacion: arr(p.educacion).map(edu => ({
      titulo: str(edu.titulo),
      institucion: str(edu.institucion),
      fecha: str(edu.fecha)
    })).filter(edu => edu.titulo),
    habilidades: arr(p.habilidades).map(sk => ({
      categoria: str(sk.categoria),
      tecnologias: str(sk.tecnologias)
    })).filter(sk => sk.categoria || sk.tecnologias),
    certificaciones: arr(p.certificaciones).map(c => str(c)).filter(Boolean),
    sectionConfig: cvData[currentLang].sectionConfig
  };
}

async function runAIImport() {
  const fileInput = document.getElementById('ai-cv-file');
  const providerEl = document.getElementById('ai-provider');
  const modelEl = document.getElementById('ai-model');
  const keyInput = document.getElementById('ai-api-key');
  const importBtn = document.getElementById('btn-ai-import');
  const importTexts = _getImportTexts();

  const file = fileInput.files && fileInput.files[0];
  const provider = providerEl.value;
  const model = modelEl.value.trim();

  _tempKey = keyInput.value;
  keyInput.value = '';

  if (!file) { _clearKey(); _setStatus('error', importTexts.status.fileRequired); return; }
  if (!model) { _clearKey(); _setStatus('error', importTexts.status.modelRequired); return; }
  if (!_tempKey) { _clearKey(); _setStatus('error', importTexts.status.apiKeyRequired); return; }

  importBtn.disabled = true;
  _setStatus('info', importTexts.status.validating);

  try {
    await _validateCVFile(file);
    _setStatus('info', importTexts.status.extracting);
    const text = await _extractText(file);
    if (!text || text.trim().length < 30) {
      throw new Error(_msg(
        'No se pudo extraer texto del archivo. El documento podría estar protegido o ser únicamente imágenes (escaneado sin OCR).',
        'Could not extract text from the file. The document may be protected or may contain only images (scanned without OCR).'
      ));
    }

    _setStatus('info', importTexts.status.sending);
    if (_importStatusTimer) clearInterval(_importStatusTimer);
    const importStarted = Date.now();
    _importStatusTimer = setInterval(function () {
      const el = document.getElementById('ai-status');
      if (el) el.textContent = importTexts.status.sending + ' ' + Math.floor((Date.now() - importStarted) / 1000) + ' s';
    }, 500);
    const prompt = _buildPrompt(text);
    const rawResp = await _callProvider(provider, _tempKey, model, prompt, null, { jsonMode: true });
    if (_importStatusTimer) { clearInterval(_importStatusTimer); _importStatusTimer = null; }

    _clearKey();
    _setStatus('info', importTexts.status.processing);
    const parsed = _parseResponse(rawResp);

    // Only replace the active language; never silently overwrite the other.
    cvData[currentLang] = parsed;

    saveToStorage();
    renderForm();
    renderCV();

    _setStatus('success', importTexts.status.success);
    fileInput.value = '';
    const infoEl = document.getElementById('ai-file-info');
    if (infoEl) infoEl.textContent = '';

  } catch (err) {
    _clearKey();
    let msg = err.message || 'Ocurrió un error inesperado.';
    if (msg.toLowerCase().includes('failed to fetch') || msg.toLowerCase().includes('networkerror')) {
      msg += ' — Verifica tu conexión a internet. Si el proveedor bloquea solicitudes desde el navegador, prueba con otro proveedor.';
    }
    _setStatus('error', '❌ ' + msg);
  } finally {
    if (_importStatusTimer) { clearInterval(_importStatusTimer); _importStatusTimer = null; }
    importBtn.disabled = false;
  }
}
