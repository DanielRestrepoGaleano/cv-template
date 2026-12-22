'use strict';

/* ── User settings (visual preferences) ───────────────────────────────────
 * New, optional localStorage key; existing keys are untouched. ─────────── */

const DEFAULT_SETTINGS = { fontScale: 1 };
let cvSettings = Object.assign({}, DEFAULT_SETTINGS);

function clampFontScale(value) {
  const n = parseFloat(value);
  if (!isFinite(n)) return 1;
  return Math.min(1.25, Math.max(0.8, n));
}

function loadSettings() {
  const raw = storageRead(STORAGE_KEYS.settings);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        cvSettings = Object.assign({}, DEFAULT_SETTINGS, parsed);
      }
    } catch (_) { /* ignore malformed settings */ }
  }
  cvSettings.fontScale = clampFontScale(cvSettings.fontScale);
}

function saveSettings() {
  storageWrite(STORAGE_KEYS.settings, JSON.stringify(cvSettings));
}

function getFontScale() {
  return clampFontScale(cvSettings.fontScale);
}

function setFontScale(percent) {
  const value = parseFloat(percent);
  if (!isFinite(value)) return;
  cvSettings.fontScale = clampFontScale(value / 100);
  saveSettings();
  applyFontScale();
  const label = document.getElementById('cv-font-scale-val');
  if (label) label.textContent = Math.round(cvSettings.fontScale * 100) + '%';
  if (typeof updatePagination === 'function') updatePagination();
}

function applyFontScale() {
  const preview = document.getElementById('cv-preview');
  if (!preview) return;
  const scale = getFontScale();
  preview.style.zoom = scale;
  preview.style.setProperty('--cv-font-scale', scale);
}

function resetSettings() {
  cvSettings = Object.assign({}, DEFAULT_SETTINGS);
  saveSettings();
  applyFontScale();
  const label = document.getElementById('cv-font-scale-val');
  if (label) label.textContent = '100%';
  const slider = document.getElementById('cv-font-scale');
  if (slider) slider.value = 100;
  if (typeof updatePagination === 'function') updatePagination();
}
