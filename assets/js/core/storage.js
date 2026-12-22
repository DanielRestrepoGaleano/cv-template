'use strict';

/* ── Persistence (localStorage) ────────────────────────────────────────────
 * Keys are intentionally unchanged for backward compatibility.
 * All writes are quota-safe and report failures instead of failing silently.
 * ─────────────────────────────────────────────────────────────────────────── */

const STORAGE_KEYS = {
  data: 'cvData',
  lang: 'cvLang',
  photo: 'cvPhoto',
  photoSize: 'cvPhotoSize',
  chat: 'cv-chat-state-v1',
  atsWarning: 'ats-warning-shown',
  settings: 'cvSettings',
  docs: 'cvDocs'
};

let storageError = null;

function getStorageError() { return storageError; }
function clearStorageError() { storageError = null; }

function storageRead(key) {
  try { return localStorage.getItem(key); } catch (_) { return null; }
}

function storageWrite(key, value) {
  try { localStorage.setItem(key, value); storageError = null; return true; }
  catch (e) { storageError = (e && e.message) ? e.message : 'Storage unavailable'; return false; }
}

function storageRemove(key) {
  try { localStorage.removeItem(key); return true; } catch (_) { return false; }
}

function saveToStorage() {
  const ok = storageWrite(STORAGE_KEYS.data, JSON.stringify(cvData)) &&
             storageWrite(STORAGE_KEYS.lang, currentLang);
  if (typeof updateSaveStatus === 'function') updateSaveStatus(ok);
  return ok;
}

function loadFromStorage() {
  const savedLang = storageRead(STORAGE_KEYS.lang);
  if (savedLang === 'es' || savedLang === 'en') currentLang = savedLang;

  const saved = storageRead(STORAGE_KEYS.data);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.es && parsed.en) { cvData = parsed; return; }
    } catch (_) { /* malformed data: fall through to defaults */ }
  }
  cvData = JSON.parse(JSON.stringify(defaultCVData));
}

function isCvShape(value) {
  return value && typeof value === 'object' && value.es && value.en;
}

/** Download the current CV as a JSON backup file. */
function exportCvJson() {
  const blob = new Blob([JSON.stringify(cvData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cv-data.json';
  a.click();
  URL.revokeObjectURL(url);
}

/** Validate and apply an imported CV object. Returns true on success. */
function applyImportedCvData(parsed) {
  if (!isCvShape(parsed)) throw new Error('Invalid CV backup structure.');
  cvData = parsed;
  saveToStorage();
  return true;
}

/** Read a JSON file and apply it as a CV backup. */
function importCvJson(file) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onload = function () {
      try {
        applyImportedCvData(JSON.parse(reader.result));
        resolve(true);
      } catch (e) { reject(e); }
    };
    reader.onerror = function () { reject(new Error('Could not read the file.')); };
    reader.readAsText(file);
  });
}

/** File-input handler for the editor's "Import JSON" action. */
function handleCvBackupImport(input) {
  const file = input.files && input.files[0];
  const statusEl = document.getElementById('backup-status');
  function setStatus(ok, text) {
    if (statusEl) {
      statusEl.className = 'backup-status ' + (ok ? 'ok' : 'err');
      statusEl.textContent = text;
      statusEl.style.display = 'block';
    }
  }
  if (!file) { input.value = ''; return; }
  importCvJson(file).then(function () {
    renderForm();
    renderCV();
    setStatus(true, currentLang === 'es' ? 'Datos restaurados correctamente.' : 'Data restored successfully.');
    input.value = '';
  }).catch(function (e) {
    setStatus(false, (currentLang === 'es' ? 'No se pudo restaurar: ' : 'Could not restore: ') + (e && e.message ? e.message : 'unknown error'));
    input.value = '';
  });
}
