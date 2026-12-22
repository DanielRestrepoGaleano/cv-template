'use strict';

/* ── Print-layout measurement (Phase 2 pagination foundation) ─────────────
 * Measures the real printable document against A4/print CSS rather than
 * guessing from character counts or section counts. The Phase 2 page counter
 * consumes estimatePages(). This returns an estimate, never a guarantee:
 * browser print engines and user print settings can change the final count.
 * ─────────────────────────────────────────────────────────────────────────── */

const PAGE_DIMENSIONS = {
  a4: { name: 'A4', orientation: 'Portrait', widthMm: 210, heightMm: 297 }
};

/** Height of the printable CV content in CSS pixels (rounded). */
function measurePrintableHeight() {
  const preview = document.getElementById('cv-preview');
  if (!preview) return 0;
  return Math.round(preview.getBoundingClientRect().height);
}

/** Estimated A4 page count for the current preview. Returns { pages, exact }. */
function estimatePages() {
  // A4 portrait at 96dpi ≈ 794px tall; margins are handled by the print CSS.
  const printableHeight = measurePrintableHeight();
  const pageHeight = Math.round(PAGE_DIMENSIONS.a4.heightMm / 25.4 * 96);
  if (printableHeight <= 0) return { pages: 1, exact: false };
  return { pages: Math.max(1, Math.ceil(printableHeight / pageHeight)), exact: false };
}

/** Refresh the status-bar page counter with the current estimate. */
function updatePagination() {
  const counter = document.getElementById('page-counter');
  if (!counter) return;
  const est = estimatePages();
  const isEs = (typeof currentLang !== 'undefined' && currentLang === 'es');
  const word = isEs
    ? (est.pages === 1 ? 'página' : 'páginas')
    : (est.pages === 1 ? 'page' : 'pages');
  counter.textContent = (est.exact ? '' : '≈') + est.pages + ' ' + word;
}
