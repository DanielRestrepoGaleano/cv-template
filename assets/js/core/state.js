'use strict';

/* ── Application state: single source of truth for CV data + language ───── */

let currentLang = 'en';
let cvData;

const SECTION_KEYS = ['detalles', 'enlaces', 'habilidades', 'perfil', 'experiencia', 'educacion', 'certificaciones'];

function getSectionConfig(key) {
  const cfg = (cvData && cvData[currentLang] && cvData[currentLang].sectionConfig) || {};
  const section = cfg[key] || {};
  return { visible: section.visible !== false, titulo: section.titulo || '' };
}

function getSectionTitle(key) {
  const custom = getSectionConfig(key).titulo;
  const defaultTitle = (uiLabels[currentLang] && uiLabels[currentLang].secciones && uiLabels[currentLang].secciones[key]) || key;
  return custom || defaultTitle;
}

function isSectionVisible(key) {
  return getSectionConfig(key).visible;
}

function setSectionVisibility(key, visible) {
  const d = cvData && cvData[currentLang];
  if (d && d.sectionConfig && d.sectionConfig[key]) d.sectionConfig[key].visible = !!visible;
}

function setSectionTitle(key, value) {
  const d = cvData && cvData[currentLang];
  if (d && d.sectionConfig && d.sectionConfig[key]) d.sectionConfig[key].titulo = value;
}

function toggleSectionVisibility(key, visible) {
  setSectionVisibility(key, visible);
  saveToStorage();
  renderCV();
}

function renameSectionTitle(key, value) {
  setSectionTitle(key, value);
  saveToStorage();
  renderCV();
}

/** Visible section keys in canonical display order. */
function getVisibleSectionKeys() {
  return SECTION_KEYS.filter(isSectionVisible);
}
