'use strict';

/* ── AI coaching chat: state, persistence, and UI ───────────────────────── */

const CHAT_THREADS = {
  es: [],
  en: []
};
const CHAT_STORAGE_KEY = 'cv-chat-state-v1';
const CHAT_MAX_MESSAGE_CHARS = 2000;
const CHAT_MAX_CONTEXT_CHARS = 12000;
let _chatBusy = false;
let _chatStatusTimer = null;

function _defaultChatPrefs() {
  return {
    provider: 'openai',
    model: AI_PROVIDERS.openai.defaultModel,
    open: false
  };
}

const DEPRECATED_MODEL_MAP = {
  'gpt-4o-mini': 'gpt-6.2-sol',
  'claude-3-5-haiku-20241022': 'claude-haiku-5-5',
  'gemini-1.5-flash': 'gemini-3.8-flash',
  'llama-3.1-8b-instant': 'openai/gpt-oss-120b'
};

let CHAT_PREFS = {
  es: _defaultChatPrefs(),
  en: _defaultChatPrefs()
};

function _cloneChatPrefs(source) {
  const prefs = Object.assign(_defaultChatPrefs(), source || {});
  if (prefs.model && DEPRECATED_MODEL_MAP[prefs.model]) prefs.model = DEPRECATED_MODEL_MAP[prefs.model];
  return prefs;
}

function _getChatPrefs() {
  if (!CHAT_PREFS[currentLang]) CHAT_PREFS[currentLang] = _defaultChatPrefs();
  CHAT_PREFS[currentLang] = _cloneChatPrefs(CHAT_PREFS[currentLang]);
  return CHAT_PREFS[currentLang];
}

function _persistChatState() {
  storageWrite(CHAT_STORAGE_KEY, JSON.stringify({
    threads: CHAT_THREADS,
    prefs: CHAT_PREFS
  }));
}

function loadChatState() {
  const raw = storageRead(CHAT_STORAGE_KEY);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && parsed.threads) {
      CHAT_THREADS.es = Array.isArray(parsed.threads.es) ? parsed.threads.es : [];
      CHAT_THREADS.en = Array.isArray(parsed.threads.en) ? parsed.threads.en : [];
    }
    if (parsed && parsed.prefs) {
      CHAT_PREFS.es = _cloneChatPrefs(parsed.prefs.es);
      CHAT_PREFS.en = _cloneChatPrefs(parsed.prefs.en);
    }
  } catch (_) {
    CHAT_THREADS.es = [];
    CHAT_THREADS.en = [];
    CHAT_PREFS.es = _defaultChatPrefs();
    CHAT_PREFS.en = _defaultChatPrefs();
  }
}

function _getChatThread() {
  return CHAT_THREADS[currentLang] || CHAT_THREADS.en;
}

function _ensureChatWelcome() {
  const chatTexts = _getChatTexts();
  const thread = _getChatThread();
  if (!thread.length && chatTexts) {
    thread.push({ role: 'assistant', text: chatTexts.welcome, meta: '' });
  }
}

function _escapeChatText(text) {
  return escHtml(String(text || '')).replace(/\n/g, '<br>');
}

function renderChatMessages() {
  const container = document.getElementById('chat-messages');
  if (!container) return;

  const chatTexts = _getChatTexts();
  const thread = _getChatThread();
  _ensureChatWelcome();

  if (!thread.length) {
    container.innerHTML = `<div class="chat-empty-state">${_escapeChatText(chatTexts.emptyState)}</div>`;
    return;
  }

  container.innerHTML = thread.map(function (message) {
    const role = message.role || 'assistant';
    const meta = message.meta || (role === 'user' ? (currentLang === 'es' ? 'Tú' : 'You') : (currentLang === 'es' ? 'IA' : 'AI'));
    const isAssistant = role === 'assistant';
    const bubbleClass = 'chat-message-bubble' + (isAssistant ? ' markdown' : '');
    const bubbleHtml = isAssistant && typeof _renderChatMarkdown === 'function'
      ? _renderChatMarkdown(message.text)
      : _escapeChatText(message.text);
    return `
      <div class="chat-message ${escHtml(role)}">
        <div class="${bubbleClass}">${bubbleHtml}</div>
        <div class="chat-message-meta">${escHtml(meta)}</div>
      </div>`;
  }).join('');

  container.scrollTop = container.scrollHeight;
}

function _appendChatMessage(role, text, meta) {
  const thread = _getChatThread();
  thread.push({ role: role, text: String(text || ''), meta: meta || '' });
  _persistChatState();
  renderChatMessages();
}

function _setChatBusy(busy) {
  _chatBusy = !!busy;
  const sendBtn = document.getElementById('btn-chat-send');
  const input = document.getElementById('chat-input');
  if (sendBtn) sendBtn.disabled = _chatBusy;
  if (input) input.disabled = _chatBusy;
}

function _captureChatKey() {
  return _chatTempKey;
}

function openChatPanel() {
  const panel = document.getElementById('chat-panel');
  if (!panel) return;
  const prefs = _getChatPrefs();
  prefs.open = true;
  _persistChatState();
  panel.classList.remove('hidden');
  panel.setAttribute('aria-hidden', 'false');
  syncChatLanguageUI();
  _ensureChatWelcome();
  renderChatMessages();
  const input = document.getElementById('chat-input');
  if (input) input.focus();
}

function closeChatPanel() {
  const panel = document.getElementById('chat-panel');
  if (!panel) return;
  const prefs = _getChatPrefs();
  prefs.open = false;
  _persistChatState();
  panel.classList.add('hidden');
  panel.setAttribute('aria-hidden', 'true');
  _setChatStatus('', '');
}

function toggleChatPanel(forceOpen) {
  const panel = document.getElementById('chat-panel');
  if (!panel) return;
  const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : panel.classList.contains('hidden');
  if (shouldOpen) {
    openChatPanel();
  } else {
    closeChatPanel();
  }
}

function clearChatMessages() {
  CHAT_THREADS[currentLang] = [];
  _setChatStatus('', '');
  _ensureChatWelcome();
  _persistChatState();
  renderChatMessages();
}

function handleChatComposerKeydown(event) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    sendChatMessage();
  }
}

async function sendChatMessage() {
  const chatTexts = _getChatTexts();
  const providerEl = document.getElementById('chat-provider');
  const modelEl = document.getElementById('chat-model');
  const inputEl = document.getElementById('chat-input');
  const sendBtn = document.getElementById('btn-chat-send');

  if (!providerEl || !modelEl || !inputEl) return;
  if (_chatBusy) return;

  const provider = providerEl.value;
  const model = modelEl.value.trim();
  let message = inputEl.value.trim();
  const modeEl = document.getElementById('chat-mode');
  const mode = modeEl ? modeEl.value : 'general';
  const attachments = (typeof getPendingChatAttachments === 'function') ? getPendingChatAttachments().slice() : [];

  if (!provider) { _setChatStatus('error', chatTexts.validation.providerRequired); return; }
  if (!model) { _setChatStatus('error', chatTexts.validation.modelRequired); return; }
  if (!message && !attachments.length) { _setChatStatus('error', chatTexts.validation.empty); return; }
  if (message.length > CHAT_MAX_MESSAGE_CHARS) {
    _setChatStatus('error', chatTexts.validation.tooLong);
    return;
  }

  const key = _captureChatKey();
  if (!key) {
    _setChatStatus('error', chatTexts.validation.apiKeyRequired);
    return;
  }

  if (!message && attachments.length) {
    message = currentLang === 'es' ? 'Revisa los archivos adjuntos.' : 'Review the attached files.';
  }

  inputEl.value = '';
  let displayMessage = message;
  if (attachments.length) {
    displayMessage += '\n\n📎 ' + attachments.map(function (att) { return att.name; }).join(', ');
  }
  _appendChatMessage('user', displayMessage, currentLang === 'es' ? 'Tú' : 'You');
  _setChatStatus('info', chatTexts.status.sending);
  if (_chatStatusTimer) clearInterval(_chatStatusTimer);
  const chatStarted = Date.now();
  _chatStatusTimer = setInterval(function () {
    const el = document.getElementById('chat-status');
    if (el) el.textContent = chatTexts.status.sending + ' ' + Math.floor((Date.now() - chatStarted) / 1000) + ' s';
  }, 500);
  _setChatBusy(true);
  if (sendBtn) sendBtn.disabled = true;

  try {
    const prompt = _buildCoachPrompt(mode, message, attachments);
    const media = [];
    attachments.forEach(function (att) {
      (att.media || []).forEach(function (m) { media.push(m); });
    });
    const reply = await _callProvider(provider, key, model, prompt, media);
    _appendChatMessage('assistant', String(reply || '').trim() || (currentLang === 'es' ? 'No recibí una respuesta válida.' : 'I did not receive a valid response.'), currentLang === 'es' ? 'IA' : 'AI');
    _setChatStatus('success', chatTexts.status.ready);
    if (typeof clearChatAttachments === 'function') clearChatAttachments();
  } catch (err) {
    let msg = err && err.message ? err.message : chatTexts.status.error;
    if (attachments.some(function (a) { return a.media && a.media.length; })) {
      msg += currentLang === 'es'
        ? ' (si el modelo no admite imágenes, usa uno con visión).'
        : ' (if the model does not support images, switch to a vision-capable model).';
    }
    _appendChatMessage('error', (currentLang === 'es' ? 'Error: ' : 'Error: ') + msg, currentLang === 'es' ? 'Error' : 'Error');
    _setChatStatus('error', chatTexts.status.error + ' ' + msg);
  } finally {
    if (_chatStatusTimer) { clearInterval(_chatStatusTimer); _chatStatusTimer = null; }
    _setChatBusy(false);
    if (sendBtn) sendBtn.disabled = false;
    if (inputEl) inputEl.focus();
    _persistChatState();
  }
}
