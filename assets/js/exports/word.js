'use strict';

/* ── Visual Word (.docx) export ────────────────────────────────────────────
 * Two-column visual layout. Honors sectionConfig.visible and custom titles,
 * matching the live preview. ─────────────────────────────────────────────── */

async function descargarWord() {
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, AlignmentType, WidthType, BorderStyle, LevelFormat, ExternalHyperlink, UnderlineType, ImageRun } = docx;
  const d = cvData[currentLang]; const ui = uiLabels[currentLang];
  const FONT = 'Arial'; const C_DARK = '222222'; const C_GRAY = '555555'; const C_LIGHT = '666666'; const C_BODY = '444444';
  const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }; const DIV_BORDER = { style: BorderStyle.SINGLE, size: 4, color: 'EAEAEA' };

  const photoData = getPhotoData();
  let imageRun = null;
  if (photoData) {
    const base64Data = photoData.split(',')[1];
    const imageBuffer = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
    imageRun = new ImageRun({
      data: imageBuffer,
      transformation: { width: getPhotoSize(), height: getPhotoSize() },
    });
  }

  const secHeading = (text) => new Paragraph({ spacing: { before: 280, after: 80 }, border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: C_DARK, space: 4 } }, children: [new TextRun({ text: text.toUpperCase(), bold: true, size: 22, font: FONT, color: C_DARK, characterSpacing: 40 })] });
  const lbl = (text) => new Paragraph({ spacing: { before: 140, after: 20 }, children: [new TextRun({ text, bold: true, size: 18, font: FONT, color: C_DARK, allCaps: true })] });
  const body = (text) => new Paragraph({ spacing: { before: 0, after: 60 }, children: [new TextRun({ text, size: 19, font: FONT, color: C_GRAY })] });
  const jobTitle = (title, loc) => new Paragraph({ spacing: { before: 160, after: 20 }, children: [new TextRun({ text: title, bold: true, size: 21, font: FONT, color: C_DARK }), new TextRun({ text: loc ? '   ' + loc : '', size: 19, font: FONT, color: C_LIGHT })] });
  const dateP = (text) => new Paragraph({ spacing: { before: 0, after: 60 }, children: [new TextRun({ text, italics: true, size: 18, font: FONT, color: C_LIGHT })] });
  const bullet = (text) => new Paragraph({ numbering: { reference: 'cv-bullets', level: 0 }, spacing: { before: 40, after: 40 }, children: [new TextRun({ text, size: 19, font: FONT, color: C_BODY })] });
  const link = (label, url) => new Paragraph({ spacing: { before: 40, after: 40 }, children: [new ExternalHyperlink({ link: url, children: [new TextRun({ text: label, size: 19, font: FONT, color: '2b579a', underline: { type: UnderlineType.SINGLE } })] })] });
  const skill = (cat, val) => [new Paragraph({ spacing: { before: 80, after: 20 }, children: [new TextRun({ text: cat + ': ', size: 18, font: FONT, color: C_BODY }), new TextRun({ text: val, bold: true, size: 18, font: FONT, color: C_DARK })] }), new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: C_DARK, space: 2 } }, spacing: { before: 0, after: 60 }, children: [new TextRun('')] })];
  const gap = () => new Paragraph({ spacing: { before: 160, after: 0 }, children: [new TextRun('')] });

  const leftCol = [];
  if (isSectionVisible('detalles')) {
    leftCol.push(secHeading(getSectionTitle('detalles')), lbl(ui.addressCvLbl), ...d.contacto.direccion.split('\n').filter(l => l.trim()).map(l => body(l.trim())), lbl(ui.form.telefono.toUpperCase()), body(d.contacto.telefono), lbl(ui.emailCvLbl), body(d.contacto.email), gap());
  }
  const activeLinks = d.links.filter(lk => lk.label || lk.url);
  if (isSectionVisible('enlaces') && activeLinks.length) { leftCol.push(secHeading(getSectionTitle('enlaces'))); activeLinks.forEach(lk => leftCol.push(link(lk.label, lk.url))); leftCol.push(gap()); }
  const activeSkills = d.habilidades.filter(sk => sk.categoria || sk.tecnologias);
  if (isSectionVisible('habilidades') && activeSkills.length) { leftCol.push(secHeading(getSectionTitle('habilidades'))); activeSkills.forEach(sk => leftCol.push(...skill(sk.categoria, sk.tecnologias))); }

  const rightCol = [];
  if (isSectionVisible('perfil')) rightCol.push(secHeading(getSectionTitle('perfil')), new Paragraph({ spacing: { before: 0, after: 240 }, alignment: AlignmentType.JUSTIFIED, children: [new TextRun({ text: d.perfil, size: 19, font: FONT, color: C_BODY })] }));
  const activeExp = d.experiencia.filter(e => e.cargo);
  if (isSectionVisible('experiencia') && activeExp.length) { rightCol.push(secHeading(getSectionTitle('experiencia'))); activeExp.forEach((exp, i) => { rightCol.push(jobTitle(exp.cargo, exp.ubicacion)); if (exp.fecha) rightCol.push(dateP(exp.fecha)); if (exp.descripcion) rightCol.push(body(exp.descripcion)); (exp.logros || []).filter(l => l.trim()).forEach(l => rightCol.push(bullet(l))); if (i < activeExp.length - 1) rightCol.push(gap()); }); rightCol.push(gap()); }
  const activeEdu = d.educacion.filter(e => e.titulo);
  if (isSectionVisible('educacion') && activeEdu.length) { rightCol.push(secHeading(getSectionTitle('educacion'))); activeEdu.forEach(edu => { rightCol.push(new Paragraph({ spacing: { before: 80, after: 20 }, children: [new TextRun({ text: edu.titulo, bold: true, size: 21, font: FONT, color: C_DARK })] })); rightCol.push(body(edu.institucion + (edu.fecha ? '  |  ' + edu.fecha : ''))); }); rightCol.push(gap()); }
  const activeCerts = d.certificaciones.filter(c => c.trim());
  if (isSectionVisible('certificaciones') && activeCerts.length) { rightCol.push(secHeading(getSectionTitle('certificaciones'))); activeCerts.forEach(c => rightCol.push(bullet(c))); }

  const layoutTable = new Table({ width: { size: 9360, type: WidthType.DXA }, columnWidths: [2700, 6660], borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideH: NO_BORDER, insideV: NO_BORDER }, rows: [new TableRow({ children: [new TableCell({ width: { size: 2700, type: WidthType.DXA }, borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: DIV_BORDER }, margins: { top: 0, bottom: 0, left: 0, right: 280 }, children: leftCol }), new TableCell({ width: { size: 6660, type: WidthType.DXA }, borders: { top: NO_BORDER, bottom: NO_BORDER, right: NO_BORDER, left: DIV_BORDER }, margins: { top: 0, bottom: 0, left: 360, right: 0 }, children: rightCol })] })] });

  const doc = new Document({
    numbering: { config: [{ reference: 'cv-bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 200 } } } }] }] }, sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 800, right: 800, bottom: 800, left: 800 } } }, children: [
        ...(imageRun ? [new Paragraph({ children: [imageRun] })] : []),
        new Paragraph({ spacing: { before: 0, after: 60 }, children: [new TextRun({ text: d.nombre.toUpperCase(), bold: true, size: 56, font: FONT, color: C_DARK, characterSpacing: 40 })] }),
        new Paragraph({ spacing: { before: 0, after: 160 }, children: [new TextRun({ text: d.profesion.toUpperCase(), size: 26, font: FONT, color: C_GRAY, characterSpacing: 20 })] }),
        new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'EAEAEA', space: 6 } }, spacing: { before: 0, after: 180 }, children: [new TextRun('')] }),
        layoutTable
      ]
    }]
  });

  const blob = await Packer.toBlob(doc); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = d.nombre.replace(/\s+/g, '_') + '_CV.docx'; a.click(); URL.revokeObjectURL(url);
}
