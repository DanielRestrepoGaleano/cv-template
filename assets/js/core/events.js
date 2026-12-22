'use strict';

/* ── Event helpers ───────────────────────────────────────────────────────── */

/** Attach a single delegated listener (prevents handler accumulation). */
function delegate(container, type, selector, handler) {
  container.addEventListener(type, function (event) {
    const target = event.target && event.target.closest ? event.target.closest(selector) : null;
    if (target && container.contains(target)) handler(target, event);
  });
}

/** Attach a listener exactly once per element. */
function bindOnce(element, type, handler) {
  if (!element) return;
  const flag = '__bound_' + type;
  if (element[flag]) return;
  element[flag] = true;
  element.addEventListener(type, handler);
}
