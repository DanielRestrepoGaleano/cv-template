'use strict';

/* ── Editor: form generation, dynamic sections, and input handling ─────── */

function _sectionOpenAttr(id) {
  return (window.__cvSectionOpen && window.__cvSectionOpen[id] === false) ? '' : ' open';
}

function renderForm() {
  const d = cvData[currentLang];
  const ui = uiLabels[currentLang].form;
  const container = document.getElementById('form-container');
  if (!container) return;

  const linksHtml = d.links.map((lk, i) => `
    <div class="array-item">
      <div class="link-row">
        <input type="text" data-array="links" data-index="${i}" data-key="label"
               placeholder="${ui.etiqueta}" value="${escHtml(lk.label)}" />
        <input type="url"  data-array="links" data-index="${i}" data-key="url"
               placeholder="${ui.url}" value="${escHtml(lk.url)}" />
        <button class="btn-remove" onclick="removeItem('links',${i})">${ui.eliminar}</button>
      </div>
    </div>`).join('');

  const expHtml = d.experiencia.map((exp, i) => `
    <div class="array-item">
      <div class="array-item-header">
        <span class="array-item-label">${escHtml(exp.cargo) || 'Entrada ' + (i + 1)}</span>
        <button class="btn-remove" onclick="removeItem('experiencia',${i})">${ui.eliminar}</button>
      </div>
      <label>${ui.cargo}</label>
      <input type="text" data-array="experiencia" data-index="${i}" data-key="cargo"
             value="${escHtml(exp.cargo)}" />
      <label>${ui.ubicacion}</label>
      <input type="text" data-array="experiencia" data-index="${i}" data-key="ubicacion"
             value="${escHtml(exp.ubicacion)}" />
      <label>${ui.periodo}</label>
      <input type="text" data-array="experiencia" data-index="${i}" data-key="fecha"
             value="${escHtml(exp.fecha)}" />
      <label>${ui.descripcion}</label>
      <textarea data-array="experiencia" data-index="${i}" data-key="descripcion"
                rows="2">${escHtml(exp.descripcion)}</textarea>
      <label>${ui.logros}</label>
      <textarea data-array="experiencia" data-index="${i}" data-key="logros"
                rows="3">${escHtml(exp.logros.join('\n'))}</textarea>
    </div>`).join('');

  const eduHtml = d.educacion.map((edu, i) => `
    <div class="array-item">
      <div class="array-item-header">
        <span class="array-item-label">${escHtml(edu.titulo) || 'Entrada ' + (i + 1)}</span>
        <button class="btn-remove" onclick="removeItem('educacion',${i})">${ui.eliminar}</button>
      </div>
      <label>${ui.titulo_edu}</label>
      <input type="text" data-array="educacion" data-index="${i}" data-key="titulo"
             value="${escHtml(edu.titulo)}" />
      <label>${ui.institucion}</label>
      <input type="text" data-array="educacion" data-index="${i}" data-key="institucion"
             value="${escHtml(edu.institucion)}" />
      <label>${ui.periodo}</label>
      <input type="text" data-array="educacion" data-index="${i}" data-key="fecha"
             value="${escHtml(edu.fecha)}" />
    </div>`).join('');

  const skillsHtml = d.habilidades.map((sk, i) => `
    <div class="array-item">
      <div class="skill-row">
        <input type="text" data-array="habilidades" data-index="${i}" data-key="categoria"
               placeholder="${ui.categoria}" value="${escHtml(sk.categoria)}" />
        <input type="text" data-array="habilidades" data-index="${i}" data-key="tecnologias"
               placeholder="${ui.tecnologias}" value="${escHtml(sk.tecnologias)}" />
        <button class="btn-remove" onclick="removeItem('habilidades',${i})">${ui.eliminar}</button>
      </div>
    </div>`).join('');

  const certsHtml = d.certificaciones.map((cert, i) => `
    <div class="array-item">
      <div class="link-row">
        <input type="text" data-array="certificaciones" data-index="${i}" data-key=""
               value="${escHtml(cert)}" />
        <button class="btn-remove" onclick="removeItem('certificaciones',${i})">${ui.eliminar}</button>
      </div>
    </div>`).join('');

  const isEs = currentLang === 'es';
  const personalTitle = isEs ? 'Datos personales' : 'Personal details';

  const photoLabel = isEs ? '📷 Foto de Perfil' : '📷 Profile Photo';
  const photoUploadLbl = isEs ? '📷 Subir foto' : '📷 Upload photo';
  const photoRemoveLbl = isEs ? '× Eliminar' : '× Remove';
  const photoSizeLbl = isEs ? 'Tamaño del marco:' : 'Frame size:';
  const photoSizeVal = getPhotoSize();
  const photoThumbStyle = getPhotoData() ? '' : 'display:none';
  const photoRemStyle = getPhotoData() ? '' : 'display:none';
  const photoRowStyle = getPhotoData() ? 'display:flex' : 'display:none';

  const photoSectionHtml = `
    <details class="form-section" id="photo-form-section"${_sectionOpenAttr('photo-form-section')}>
      <summary class="form-section-title">${photoLabel}</summary>
      <div class="photo-upload-area">
        <img id="photo-preview-thumb" class="photo-thumb" style="${photoThumbStyle}" alt="Vista previa">
        <label class="btn-add photo-upload-label" for="photo-file-input">${photoUploadLbl}</label>
        <input type="file" id="photo-file-input" accept=".jpg,.jpeg,.png,.webp,.gif,.avif"
               style="display:none" onchange="handlePhotoUpload(this)">
        <button id="btn-photo-remove" class="btn-photo-remove" onclick="removePhoto()"
                style="${photoRemStyle}">${photoRemoveLbl}</button>
      </div>
      <div class="photo-size-row" id="photo-size-row" style="${photoRowStyle}">
        <label>${photoSizeLbl}</label>
        <input type="range" id="photo-size-slider" min="60" max="200" step="10"
               value="${photoSizeVal}" oninput="setPhotoSize(this.value)">
        <span id="photo-size-val">${photoSizeVal} px</span>
      </div>
    </details>`;

  const secConfigTitle = isEs ? '⚙️ Secciones' : '⚙️ Sections';
  const secRenamePh = isEs ? 'Renombrar título…' : 'Rename title…';
  const sectionConfigHtml = SECTION_KEYS.map(key => {
    const cfg = (d.sectionConfig && d.sectionConfig[key]) || { visible: true, titulo: '' };
    const defaultTitle = uiLabels[currentLang].secciones[key] || key;
    return `
      <div class="section-config-item">
        <div class="section-config-check-row">
          <input type="checkbox" id="sec-vis-${key}" ${cfg.visible ? 'checked' : ''}
                 onchange="toggleSectionVisibility('${key}', this.checked)">
          <label for="sec-vis-${key}" class="section-config-label">${escHtml(defaultTitle)}</label>
        </div>
        <input type="text" class="section-title-rename"
               placeholder="${escHtml(secRenamePh)}"
               value="${escHtml(cfg.titulo)}"
               oninput="renameSectionTitle('${key}', this.value)">
      </div>`;
  }).join('');

  const backupTitle = isEs ? '💾 Respaldo de datos' : '💾 Data backup';
  const backupExportLbl = isEs ? 'Exportar JSON' : 'Export JSON';
  const backupImportLbl = isEs ? 'Importar JSON' : 'Import JSON';
  const backupHelp = isEs ? 'Descarga una copia de tus datos o restaura una copia anterior.' : 'Download a copy of your data or restore a previous copy.';
  const backupSectionHtml = `
    <details class="form-section" id="data-backup-section"${_sectionOpenAttr('data-backup-section')}>
      <summary class="form-section-title">${backupTitle}</summary>
      <p class="backup-help">${backupHelp}</p>
      <div class="backup-actions">
        <button type="button" class="btn-add" onclick="exportCvJson()">${backupExportLbl}</button>
        <label class="btn-add" for="cv-backup-file">${backupImportLbl}</label>
        <input type="file" id="cv-backup-file" accept="application/json,.json" style="display:none" onchange="handleCvBackupImport(this)">
      </div>
      <div id="backup-status" class="backup-status" style="display:none"></div>
    </details>`;

  const fontPct = Math.round((typeof getFontScale === 'function' ? getFontScale() : 1) * 100);
  const appearanceTitle = isEs ? '🎨 Apariencia' : '🎨 Appearance';
  const fontSizeLbl = isEs ? 'Tamaño de letra del CV:' : 'CV font size:';
  const fontSizeHelp = isEs
    ? 'Afecta la vista previa y el PDF impreso. Word/ATS mantienen tamaños estándar.'
    : 'Affects the preview and printed PDF. Word/ATS keep standard sizes.';
  const appearanceSectionHtml = `
    <details class="form-section" id="appearance-section"${_sectionOpenAttr('appearance-section')}>
      <summary class="form-section-title">${appearanceTitle}</summary>
      <p class="backup-help">${fontSizeHelp}</p>
      <div class="photo-size-row">
        <label for="cv-font-scale">${fontSizeLbl}</label>
        <input type="range" id="cv-font-scale" min="80" max="125" step="5"
               value="${fontPct}" oninput="setFontScale(this.value)">
        <span id="cv-font-scale-val">${fontPct}%</span>
      </div>
    </details>`;

  container.innerHTML = `
    ${photoSectionHtml}
    <p class="form-title">${ui.titulo}</p>
    <details class="form-section" id="personal-section"${_sectionOpenAttr('personal-section')}>
      <summary class="form-section-title">${personalTitle}</summary>
      <label>${ui.nombre}</label>
      <input type="text" data-field="nombre" value="${escHtml(d.nombre)}" />
      <label>${ui.profesion}</label>
      <input type="text" data-field="profesion" value="${escHtml(d.profesion)}" />
    </details>
    <details class="form-section" id="contact-section"${_sectionOpenAttr('contact-section')}>
      <summary class="form-section-title">${ui.secContacto}</summary>
      <label>${ui.direccion}</label>
      <textarea data-field="contacto.direccion" rows="2">${escHtml(d.contacto.direccion)}</textarea>
      <label>${ui.telefono}</label>
      <input type="text" data-field="contacto.telefono" value="${escHtml(d.contacto.telefono)}" />
      <label>${ui.emailLbl}</label>
      <input type="email" data-field="contacto.email" value="${escHtml(d.contacto.email)}" />
    </details>
    <details class="form-section" id="links-section"${_sectionOpenAttr('links-section')}>
      <summary class="form-section-title">${ui.secEnlaces}</summary>
      <div id="links-container">${linksHtml}</div>
      <button class="btn-add" onclick="addLink()">${ui.agregarEnlace}</button>
    </details>
    <details class="form-section" id="profile-section"${_sectionOpenAttr('profile-section')}>
      <summary class="form-section-title">${ui.secPerfil}</summary>
      <textarea data-field="perfil" rows="5">${escHtml(d.perfil)}</textarea>
    </details>
    <details class="form-section" id="experience-section"${_sectionOpenAttr('experience-section')}>
      <summary class="form-section-title">${ui.secExp}</summary>
      <div id="exp-container">${expHtml}</div>
      <button class="btn-add" onclick="addExp()">${ui.agregarExp}</button>
    </details>
    <details class="form-section" id="education-section"${_sectionOpenAttr('education-section')}>
      <summary class="form-section-title">${ui.secEdu}</summary>
      <div id="edu-container">${eduHtml}</div>
      <button class="btn-add" onclick="addEdu()">${ui.agregarEdu}</button>
    </details>
    <details class="form-section" id="skills-section"${_sectionOpenAttr('skills-section')}>
      <summary class="form-section-title">${ui.secSkills}</summary>
      <div id="skills-container">${skillsHtml}</div>
      <button class="btn-add" onclick="addSkill()">${ui.agregarSkill}</button>
    </details>
    <details class="form-section" id="certs-section"${_sectionOpenAttr('certs-section')}>
      <summary class="form-section-title">${ui.secCerts}</summary>
      <div id="certs-container">${certsHtml}</div>
      <button class="btn-add" onclick="addCert()">${ui.agregarCert}</button>
    </details>
    <details class="form-section" id="sections-section"${_sectionOpenAttr('sections-section')}>
      <summary class="form-section-title">${secConfigTitle}</summary>
      <div class="section-config-list">${sectionConfigHtml}</div>
    </details>
    ${appearanceSectionHtml}
    ${backupSectionHtml}`;

  // Keep the editor's photo thumbnail in sync with a photo restored from storage.
  if (typeof refreshPhotoUI === 'function') refreshPhotoUI();
}

/** Register the form input listener exactly once (fixes handler accumulation). */
function initFormEvents() {
  const container = document.getElementById('form-container');
  if (!container || container.__cvFormBound) return;
  container.__cvFormBound = true;
  container.addEventListener('input', handleInput);
  container.addEventListener('toggle', function (e) {
    if (e.target && e.target.tagName === 'DETAILS' && e.target.id) {
      window.__cvSectionOpen = window.__cvSectionOpen || {};
      window.__cvSectionOpen[e.target.id] = e.target.open;
    }
  }, true);
}

function handleInput(e) {
  const el = e.target;
  const d = cvData[currentLang];
  if (el.dataset.field) {
    const parts = el.dataset.field.split('.');
    let obj = d;
    for (let i = 0; i < parts.length - 1; i++) obj = obj[parts[i]];
    obj[parts[parts.length - 1]] = el.value;
  } else if (el.dataset.array) {
    const arr = el.dataset.array;
    const idx = parseInt(el.dataset.index, 10);
    const key = el.dataset.key;
    if (arr === 'certificaciones') {
      d.certificaciones[idx] = el.value;
    } else if (key === 'logros') {
      d[arr][idx][key] = el.value.split('\n');
    } else {
      d[arr][idx][key] = el.value;
    }
  }
  saveToStorage();
  renderCV();
}

function removeItem(arr, idx) {
  cvData[currentLang][arr].splice(idx, 1);
  saveToStorage();
  renderForm();
  renderCV();
}

function addLink() {
  cvData[currentLang].links.push({ label: '', url: '' });
  saveToStorage();
  renderForm();
  renderCV();
}

function addExp() {
  cvData[currentLang].experiencia.push({ cargo: '', ubicacion: '', fecha: '', descripcion: '', logros: [] });
  saveToStorage();
  renderForm();
  renderCV();
  const items = document.querySelectorAll('#exp-container .array-item');
  if (items.length) items[items.length - 1].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function addEdu() {
  cvData[currentLang].educacion.push({ titulo: '', institucion: '', fecha: '' });
  saveToStorage();
  renderForm();
  renderCV();
}

function addSkill() {
  cvData[currentLang].habilidades.push({ categoria: '', tecnologias: '' });
  saveToStorage();
  renderForm();
  renderCV();
}

function addCert() {
  cvData[currentLang].certificaciones.push('');
  saveToStorage();
  renderForm();
  renderCV();
}
