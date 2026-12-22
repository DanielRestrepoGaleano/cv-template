'use strict';

/* ── Application boot & orchestration ──────────────────────────────────────
 * Loads state, initializes modules, and wires the toolbar, language toggle,
 * reset, and the ATS warning modal. Rendering/export/AI live in their own
 * modules (editor/, preview/, exports/, ai/, media/, core/, localization/).
 * ─────────────────────────────────────────────────────────────────────────── */

function toggleLang() {
  currentLang = currentLang === 'es' ? 'en' : 'es';
  document.getElementById('html-root').lang = currentLang;
  saveToStorage();
  updateToolbar();
  renderForm();
  renderCV();
}

function updateToolbar() {
  const ui = uiLabels[currentLang];
  const editorVisible = !document.getElementById('editor-panel').classList.contains('collapsed');
  document.getElementById('btn-toggle-editor').textContent =
    editorVisible ? ui.botones.mostrarEditor : ui.botones.ocultarEditor;
  document.getElementById('btn-lang').textContent = ui.botones.lang;
  document.getElementById('btn-ai').textContent = ui.ai.import.button;
  document.getElementById('btn-chat').textContent = ui.ai.chat.button;
  document.getElementById('btn-pdf').textContent = ui.botones.pdf;
  document.getElementById('btn-word').textContent = ui.botones.word;
  document.getElementById('btn-ats').textContent = ui.botones.ats;
  document.getElementById('btn-reset').title = ui.botones.reset;
  document.getElementById('btn-reset').textContent = ui.botones.reset;

  if (typeof syncAiLanguageUI === 'function') syncAiLanguageUI();
  if (typeof syncChatLanguageUI === 'function') syncChatLanguageUI();
}

function toggleEditor() {
  const panel = document.getElementById('editor-panel');
  panel.classList.toggle('collapsed');
  updateToolbar();
}

function resetData() {
  if (!window.confirm(uiLabels[currentLang].confirmarReset)) return;
  cvData = JSON.parse(JSON.stringify(defaultCVData));
  resetPhoto();
  saveToStorage();
  renderForm();
  renderCV();
}

function init() {
  loadFromStorage();

  // Backfill missing sectionConfig entries on legacy localStorage data.
  const defaultSecCfg = defaultCVData.es.sectionConfig;
  ['es', 'en'].forEach(function (lang) {
    if (!cvData[lang].sectionConfig) {
      cvData[lang].sectionConfig = JSON.parse(JSON.stringify(defaultSecCfg));
    } else {
      Object.keys(defaultSecCfg).forEach(function (key) {
        if (!cvData[lang].sectionConfig[key]) {
          cvData[lang].sectionConfig[key] = Object.assign({}, defaultSecCfg[key]);
        }
      });
    }
  });

  initPhoto();
  loadChatState();
  document.getElementById('html-root').lang = currentLang;
  updateToolbar();
  renderForm();
  renderCV();
  initFormEvents();
}

/* ── ATS warning modal ───────────────────────────────────────────────────── */

function openAtsModal() {
  const shown = storageRead(STORAGE_KEYS.atsWarning);
  if (shown === 'true') {
    descargarATS();
  } else {
    document.getElementById('ats-modal').style.display = 'flex';
  }
}

function closeAtsModal() {
  document.getElementById('ats-modal').style.display = 'none';
}

function closeAtsModalAndDownload() {
  closeAtsModal();
  descargarATS();
}

function toggleAtsWarningPreference() {
  const checkbox = document.getElementById('ats-no-show-again');
  storageWrite(STORAGE_KEYS.atsWarning, checkbox.checked ? 'true' : 'false');
}

window.addEventListener('DOMContentLoaded', init);
