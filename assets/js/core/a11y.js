'use strict';

/* ── Accessibility helpers: modal focus management + keyboard ───────────── */

let _modalLastFocus = null;

function _modalFocusable(modal) {
  if (!modal) return [];
  const sel = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return Array.prototype.slice.call(modal.querySelectorAll(sel)).filter(function (el) {
    return el.offsetParent !== null || el.getClientRects().length;
  });
}

function focusModal(modal) {
  if (!modal) return;
  _modalLastFocus = document.activeElement;
  const preferred = modal.querySelector('input:not([type="hidden"]), select, textarea') || _modalFocusable(modal)[0];
  setTimeout(function () {
    if (preferred && typeof preferred.focus === 'function') preferred.focus();
    else if (typeof modal.focus === 'function') modal.focus();
  }, 0);
}

function restoreModalFocus() {
  if (_modalLastFocus && typeof _modalLastFocus.focus === 'function') {
    try { _modalLastFocus.focus(); } catch (_) { /* element may be gone */ }
  }
  _modalLastFocus = null;
}

function _visibleModalOverlay() {
  const overlays = document.querySelectorAll('.modal-overlay');
  for (let i = 0; i < overlays.length; i++) {
    const el = overlays[i];
    if (!el || (el.style && el.style.display === 'none')) continue;
    const style = (typeof window !== 'undefined' && window.getComputedStyle) ? window.getComputedStyle(el) : null;
    if (!style || style.display !== 'none') return el;
  }
  return null;
}

function _closeVisibleModal() {
  const modal = _visibleModalOverlay();
  if (!modal) return;
  if (modal.id === 'ai-import-modal') { if (typeof closeAiImportModal === 'function') closeAiImportModal(); }
  else if (modal.id === 'chat-settings-modal') { if (typeof closeChatSettingsModal === 'function') closeChatSettingsModal(); }
  else if (modal.id === 'ats-modal') { if (typeof closeAtsModal === 'function') closeAtsModal(); }
}

function _trapModalFocus(event) {
  if (event.key !== 'Tab') return;
  const modal = _visibleModalOverlay();
  if (!modal) return;
  const focusables = _modalFocusable(modal);
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
}

function initModalA11y() {
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      const modal = _visibleModalOverlay();
      if (modal) {
        event.preventDefault();
        _closeVisibleModal();
      } else {
        const chat = document.getElementById('chat-panel');
        if (chat && !chat.classList.contains('hidden')) toggleChatPanel(false);
      }
    }
    _trapModalFocus(event);
  });
}
