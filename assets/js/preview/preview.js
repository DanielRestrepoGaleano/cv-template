'use strict';

/* ── Preview: live CV rendering + snapshot for AI context ───────────────── */

function renderCV() {
  const d = cvData[currentLang];
  const ui = uiLabels[currentLang];
  document.title = d.nombre ? `${d.nombre} – CV` : 'CV Builder';
  const container = document.getElementById('cv-preview');
  if (!container) return;

  const addressLines = (d.contacto.direccion || '').split('\n').filter(l => l.trim()).map(l => escHtml(l)).join('<br>');
  const linksHtml = d.links.filter(lk => lk.label || lk.url).map(lk => `<p class="cv-link-wrap"><a href="${escHtml(lk.url)}" class="cv-link" target="_blank" rel="noopener">${escHtml(lk.label)}</a></p>`).join('');
  const skillsHtml = d.habilidades.map((sk, i) => {
    if (!sk.categoria && !sk.tecnologias) return '';
    return `<div class="cv-skill"><p><span data-edit="habilidades.${i}.categoria">${escHtml(sk.categoria)}</span>:<br><strong data-edit="habilidades.${i}.tecnologias">${escHtml(sk.tecnologias)}</strong></p><div class="cv-skill-bar"></div></div>`;
  }).join('');
  const expHtml = d.experiencia.map((exp, i) => {
    if (!exp.cargo) return '';
    const bulletsHtml = (exp.logros || []).map((l, j) => {
      if (!String(l).trim()) return '';
      return `<li data-edit="experiencia.${i}.logros.${j}">${escHtml(l)}</li>`;
    }).join('');
    return `<div class="cv-exp"><div class="cv-job-header"><span class="cv-job-title-text" data-edit="experiencia.${i}.cargo">${escHtml(exp.cargo)}</span>${exp.ubicacion ? `<span class="cv-job-loc" data-edit="experiencia.${i}.ubicacion">${escHtml(exp.ubicacion)}</span>` : ''}</div>${exp.fecha ? `<p class="cv-job-date" data-edit="experiencia.${i}.fecha">${escHtml(exp.fecha)}</p>` : ''}${exp.descripcion ? `<p class="cv-job-desc" data-edit="experiencia.${i}.descripcion">${escHtml(exp.descripcion)}</p>` : ''}${bulletsHtml ? `<ul class="cv-bullets">${bulletsHtml}</ul>` : ''}</div>`;
  }).join('');
  const eduHtml = d.educacion.map((edu, i) => {
    if (!edu.titulo) return '';
    return `<div class="cv-edu"><p class="cv-edu-title" data-edit="educacion.${i}.titulo">${escHtml(edu.titulo)}</p><p class="cv-edu-inst"><span data-edit="educacion.${i}.institucion">${escHtml(edu.institucion)}</span>${edu.fecha ? ' &nbsp;|&nbsp; <em data-edit="educacion.${i}.fecha">' + escHtml(edu.fecha) + '</em>' : ''}</p></div>`;
  }).join('');
  const certsHtml = d.certificaciones.map((c, i) => {
    if (!String(c).trim()) return '';
    return `<li data-edit="certificaciones.${i}">${escHtml(c)}</li>`;
  }).join('');
  const photoData = getPhotoData();
  const photoSize = getPhotoSize();
  const photoHtml = photoData ? `<div class="cv-photo-frame" style="width:${photoSize}px;height:${photoSize}px"><img src="${photoData}" class="cv-photo-img" alt="Foto de perfil"></div>` : '';

  const detailsBlock = isSectionVisible('detalles') ? `<h3 class="cv-sec-title">${escHtml(getSectionTitle('detalles'))}<span class="cv-underline"></span></h3><p class="cv-detail"><strong>${escHtml(ui.addressCvLbl)}</strong><br><span class="cv-detail-val" data-edit="contacto.direccion">${addressLines}</span></p><p class="cv-detail"><strong>${escHtml(ui.form.telefono).toUpperCase()}</strong><br><span class="cv-detail-val" data-edit="contacto.telefono">${escHtml(d.contacto.telefono)}</span></p><p class="cv-detail" style="margin-bottom:28px"><strong>${escHtml(ui.emailCvLbl)}</strong><br><span class="cv-detail-val" data-edit="contacto.email">${escHtml(d.contacto.email)}</span></p>` : '';
  const enlacesBlock = (linksHtml && isSectionVisible('enlaces')) ? `<h3 class="cv-sec-title">${escHtml(getSectionTitle('enlaces'))}<span class="cv-underline"></span></h3>${linksHtml}` : '';
  const habilidadesBlock = (skillsHtml && isSectionVisible('habilidades')) ? `<h3 class="cv-sec-title" style="margin-top:24px">${escHtml(getSectionTitle('habilidades'))}<span class="cv-underline"></span></h3>${skillsHtml}` : '';
  const perfilBlock = isSectionVisible('perfil') ? `<h3 class="cv-sec-title">${escHtml(getSectionTitle('perfil'))}<span class="cv-underline"></span></h3><p class="cv-profile" data-edit="perfil">${escHtml(d.perfil)}</p>` : '';
  const expBlock = (expHtml && isSectionVisible('experiencia')) ? `<h3 class="cv-sec-title">${escHtml(getSectionTitle('experiencia'))}<span class="cv-underline"></span></h3>${expHtml}` : '';
  const eduBlock = (eduHtml && isSectionVisible('educacion')) ? `<h3 class="cv-sec-title">${escHtml(getSectionTitle('educacion'))}<span class="cv-underline"></span></h3>${eduHtml}` : '';
  const certsBlock = (certsHtml && isSectionVisible('certificaciones')) ? `<h3 class="cv-sec-title">${escHtml(getSectionTitle('certificaciones'))}<span class="cv-underline"></span></h3><ul class="cv-certs">${certsHtml}</ul>` : '';

  container.innerHTML = `<div class="cv-header-wrap">${photoHtml}<div class="cv-header-text"><h1 class="cv-name" data-edit="nombre">${escHtml(d.nombre)}</h1><p class="cv-profession" data-edit="profesion">${escHtml(d.profesion)}</p></div></div><hr class="cv-divider"><table class="cv-table"><tr><td class="cv-left">${detailsBlock}${enlacesBlock}${habilidadesBlock}</td><td class="cv-right">${perfilBlock}${expBlock}${eduBlock}${certsBlock}</td></tr></table>`;
  if (typeof updatePagination === 'function') updatePagination();
}

function buildCvSnapshot(lang = currentLang) {
  const d = cvData[lang];
  const sec = uiLabels[lang].secciones;
  const lines = [`Language: ${lang === 'es' ? 'Spanish' : 'English'}`, `Name: ${d.nombre}`, `Role: ${d.profesion}`, ''];
  if (isSectionVisible('detalles') && d.contacto && (d.contacto.direccion || d.contacto.telefono || d.contacto.email)) {
    lines.push(sec.detalles.toUpperCase());
    if (d.contacto.direccion) lines.push(`Address: ${String(d.contacto.direccion).replace(/\n/g, ' | ')}`);
    if (d.contacto.telefono) lines.push(`Phone: ${d.contacto.telefono}`);
    if (d.contacto.email) lines.push(`Email: ${d.contacto.email}`);
    lines.push('');
  }
  const activeLinks = (d.links || []).filter(lk => lk.label || lk.url);
  if (isSectionVisible('enlaces') && activeLinks.length) {
    lines.push(sec.enlaces.toUpperCase());
    activeLinks.forEach(lk => lines.push(`- ${lk.label}: ${lk.url}`.trim()));
    lines.push('');
  }
  if (isSectionVisible('perfil') && d.perfil) { lines.push(sec.perfil.toUpperCase()); lines.push(d.perfil); lines.push(''); }
  const activeSkills = (d.habilidades || []).filter(sk => sk.categoria || sk.tecnologias);
  if (isSectionVisible('habilidades') && activeSkills.length) {
    lines.push(sec.habilidades.toUpperCase());
    activeSkills.forEach(sk => lines.push(`- ${sk.categoria}: ${sk.tecnologias}`.trim()));
    lines.push('');
  }
  const activeExp = (d.experiencia || []).filter(e => e.cargo);
  if (isSectionVisible('experiencia') && activeExp.length) {
    lines.push(sec.experiencia.toUpperCase());
    activeExp.forEach(exp => {
      lines.push(`- ${[exp.cargo, exp.ubicacion, exp.fecha].filter(Boolean).join(' | ')}`);
      if (exp.descripcion) lines.push(`  Summary: ${exp.descripcion}`);
      (exp.logros || []).filter(Boolean).forEach(item => lines.push(`  * ${item}`));
    });
    lines.push('');
  }
  const activeEdu = (d.educacion || []).filter(e => e.titulo);
  if (isSectionVisible('educacion') && activeEdu.length) {
    lines.push(sec.educacion.toUpperCase());
    activeEdu.forEach(edu => lines.push(`- ${[edu.titulo, edu.institucion, edu.fecha].filter(Boolean).join(' | ')}`));
    lines.push('');
  }
  const activeCerts = (d.certificaciones || []).filter(Boolean);
  if (isSectionVisible('certificaciones') && activeCerts.length) {
    lines.push(sec.certificaciones.toUpperCase());
    activeCerts.forEach(cert => lines.push(`- ${cert}`));
  }
  return lines.join('\n').trim();
}

window.getCurrentCvSnapshot = buildCvSnapshot;
