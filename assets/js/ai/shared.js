'use strict';

/* ── Shared AI interface state and UI helpers ─────────────────────────────
 * API keys are kept in memory only and never persisted. ─────────────────── */

let _tempKey = '';      // import API key (memory only)
let _chatTempKey = '';  // chat API key (memory only)

window.addEventListener('beforeunload', function () {
  _tempKey = '';
  _chatTempKey = '';
});

function _msg(es, en) {
  return currentLang === 'es' ? es : en;
}

function _getAiTexts() {
  return (uiLabels && uiLabels[currentLang] && uiLabels[currentLang].ai) || null;
}

function _getImportTexts() {
  const ai = _getAiTexts();
  return ai ? ai.import : null;
}

function _getChatTexts() {
  const ai = _getAiTexts();
  return ai ? ai.chat : null;
}

function _setElText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function _setElHTML(id, value) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = value;
}

function _setElPlaceholder(id, value) {
  const el = document.getElementById(id);
  if (el) el.placeholder = value;
}

function _setProviderOptions(selectId) {
  const select = document.getElementById(selectId);
  if (!select) return;
  Array.from(select.options).forEach(function (option) {
    const provider = AI_PROVIDERS[option.value];
    if (provider) option.textContent = provider.label;
  });
}

function _clearKey() {
  _tempKey = '';
}

function _setStatus(type, msg) {
  const el = document.getElementById('ai-status');
  if (!el) return;
  el.className = 'ai-status' + (type ? ' ai-status-' + type : '') + (type === 'info' ? ' ai-status-busy' : '');
  el.textContent = msg || '';
  el.style.display = msg ? 'block' : 'none';
}

function _setChatStatus(type, msg) {
  const el = document.getElementById('chat-status');
  if (!el) return;
  el.className = 'chat-status' + (type ? ' chat-status-' + type : '') + (type === 'info' ? ' chat-status-busy' : '');
  el.textContent = msg || '';
  el.style.display = msg ? 'block' : 'none';
}

function _applyProviderDefaults(providerSelectId, modelInputId) {
  const key = document.getElementById(providerSelectId).value;
  const info = AI_PROVIDERS[key];
  if (!info) return;
  const modelEl = document.getElementById(modelInputId);
  if (!modelEl.dataset.userEdited) {
    modelEl.value = info.defaultModel;
  }
  modelEl.placeholder = info.placeholder;
}

function onProviderChange() {
  _applyProviderDefaults('ai-provider', 'ai-model');
}

function onChatProviderChange() {
  _applyProviderDefaults('chat-provider', 'chat-model');
}

function _bindModelLock(modelId) {
  const modelEl = document.getElementById(modelId);
  if (!modelEl || modelEl.dataset.listenerBound) return;
  modelEl.addEventListener('input', function () {
    modelEl.dataset.userEdited = '1';
  });
  modelEl.dataset.listenerBound = '1';
}

document.addEventListener('DOMContentLoaded', function () {
  _bindModelLock('ai-model');
  _bindModelLock('chat-model');
});

function toggleApiKeyVisibility(inputId = 'ai-api-key', buttonId = 'btn-eye') {
  const input = document.getElementById(inputId);
  const btn = document.getElementById(buttonId);
  if (!input) return;
  if (input.type === 'password') {
    input.type = 'text';
    if (btn) btn.textContent = '🙈';
  } else {
    input.type = 'password';
    if (btn) btn.textContent = '👁';
  }
}

function toggleChatApiKeyVisibility() {
  toggleApiKeyVisibility('chat-api-key', 'btn-chat-eye');
}

function openAiImportModal() {
  document.getElementById('ai-import-modal').style.display = 'flex';
  syncAiLanguageUI();
  onProviderChange();
  if (typeof focusModal === 'function') focusModal(document.getElementById('ai-import-modal'));
}

function closeAiImportModal() {
  _clearKey();
  const keyInput = document.getElementById('ai-api-key');
  if (keyInput) keyInput.value = '';
  document.getElementById('ai-import-modal').style.display = 'none';
  _setStatus('', '');
  if (typeof restoreModalFocus === 'function') restoreModalFocus();
}

function openChatSettingsModal() {
  const modal = document.getElementById('chat-settings-modal');
  const keyInput = document.getElementById('chat-api-key');
  if (modal) modal.style.display = 'flex';
  syncChatLanguageUI();

  if (keyInput) {
    keyInput.value = '';
    keyInput.placeholder = _chatTempKey ? _msg('(Key configurada en memoria)', '(Key set in memory)') : 'sk-…';
  }
  if (typeof focusModal === 'function') focusModal(modal);
}

function closeChatSettingsModal() {
  const modal = document.getElementById('chat-settings-modal');
  if (modal) modal.style.display = 'none';
  if (typeof restoreModalFocus === 'function') restoreModalFocus();
}

function saveChatSettings() {
  const keyInput = document.getElementById('chat-api-key');
  if (keyInput && keyInput.value.trim()) {
    _chatTempKey = keyInput.value.trim();
    keyInput.value = '';
  }

  const providerEl = document.getElementById('chat-provider');
  const modelEl = document.getElementById('chat-model');
  const prefs = _getChatPrefs();

  if (providerEl) prefs.provider = providerEl.value;
  if (modelEl) prefs.model = modelEl.value;

  _persistChatState();
  closeChatSettingsModal();
}

function syncAiLanguageUI() {
  const importTexts = _getImportTexts();
  if (!importTexts) return;

  _setElText('ai-modal-title', importTexts.title);
  _setElHTML('ai-security-notice', importTexts.privacyNotice);
  _setElText('ai-file-label', importTexts.fileLabel);
  _setElText('ai-provider-label', importTexts.providerLabel);
  _setElText('ai-model-label', importTexts.modelLabel);
  _setElText('ai-api-note', importTexts.apiKeyNote);
  _setElText('btn-ai-import', importTexts.importButton);
  _setElText('btn-ai-cancel', importTexts.cancelButton);
  _setElText('btn-ai-close', '×');
  _setElPlaceholder('ai-model', importTexts.modelPlaceholder);
  _setElPlaceholder('ai-api-key', 'sk-…');
  _setElText('btn-eye', '👁');
  const aiClose = document.getElementById('btn-ai-close');
  if (aiClose) aiClose.setAttribute('aria-label', importTexts.closeAria);
  const aiEye = document.getElementById('btn-eye');
  if (aiEye) aiEye.setAttribute('title', importTexts.apiKeyToggle);
  _setProviderOptions('ai-provider');
  _setStatus('', '');
}

function syncChatLanguageUI() {
  const chatTexts = _getChatTexts();
  if (!chatTexts) return;

  _setElText('btn-chat', chatTexts.button);
  _setElText('chat-panel-title', chatTexts.title);
  _setElText('chat-panel-subtitle', chatTexts.subtitle);

  _setElText('chat-settings-title', chatTexts.settingsTitle);
  _setElHTML('chat-security-notice', chatTexts.privacyNotice);
  _setElText('chat-help-text', chatTexts.help);
  _setElText('chat-provider-label', chatTexts.providerLabel);
  _setElText('chat-model-label', chatTexts.modelLabel);
  _setElText('chat-api-note', chatTexts.apiKeyNote);
  _setElText('btn-chat-save', chatTexts.settingsSave);
  _setElText('btn-chat-cancel', chatTexts.settingsCancel);

  _setElText('btn-chat-clear', chatTexts.clearButton);
  _setElText('btn-chat-send', chatTexts.sendButton);
  _setElPlaceholder('chat-model', chatTexts.modelPlaceholder);
  _setElPlaceholder('chat-input', chatTexts.placeholder);

  const modeLabelEl = document.getElementById('chat-mode-label');
  if (modeLabelEl) modeLabelEl.textContent = chatTexts.modeLabel;
  const modeSelect = document.getElementById('chat-mode');
  if (modeSelect && chatTexts.modes) {
    const previousMode = modeSelect.value;
    modeSelect.innerHTML = Object.keys(chatTexts.modes).map(function (key) {
      return '<option value="' + escHtml(key) + '">' + escHtml(chatTexts.modes[key]) + '</option>';
    }).join('');
    if (previousMode && Object.prototype.hasOwnProperty.call(chatTexts.modes, previousMode)) {
      modeSelect.value = previousMode;
    }
  }

  const chatClose = document.getElementById('btn-chat-close');
  if (chatClose) chatClose.setAttribute('aria-label', chatTexts.closeAria);

  const chatSettingsIcon = document.getElementById('btn-chat-settings-icon');
  if (chatSettingsIcon) chatSettingsIcon.setAttribute('aria-label', chatTexts.settingsAria);

  const chatEye = document.getElementById('btn-chat-eye');
  if (chatEye) chatEye.setAttribute('title', chatTexts.apiKeyToggle);

  _setProviderOptions('chat-provider');
  _bindChatUiStateListeners();
  _applyChatUiState();

  renderChatMessages();
  if (typeof renderChatAttachments === 'function') renderChatAttachments();
}

function _applyChatUiState() {
  const prefs = _getChatPrefs();
  const panel = document.getElementById('chat-panel');
  const providerEl = document.getElementById('chat-provider');
  const modelEl = document.getElementById('chat-model');

  if (panel) {
    panel.classList.toggle('hidden', !prefs.open);
    panel.setAttribute('aria-hidden', prefs.open ? 'false' : 'true');
  }
  if (providerEl && prefs.provider) providerEl.value = prefs.provider;
  if (modelEl && prefs.model) modelEl.value = prefs.model;
}

function _bindChatUiStateListeners() {
  const providerEl = document.getElementById('chat-provider');
  const modelEl = document.getElementById('chat-model');

  if (providerEl && !providerEl.dataset.persistBound) {
    providerEl.addEventListener('change', function () {
      const prefs = _getChatPrefs();
      prefs.provider = providerEl.value;
      _persistChatState();
    });
    providerEl.dataset.persistBound = '1';
  }

  if (modelEl && !modelEl.dataset.persistBound) {
    modelEl.addEventListener('input', function () {
      const prefs = _getChatPrefs();
      prefs.model = modelEl.value;
      _persistChatState();
    });
    modelEl.dataset.persistBound = '1';
  }
}
