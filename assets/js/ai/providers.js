'use strict';

/* ── AI provider definitions and HTTP calls (BYOK, direct from browser) ─────
 * `media` is an optional array of { mime, dataUrl } image payloads used for
 * vision-capable models. `options.jsonMode` is only set by the CV importer.
 * ─────────────────────────────────────────────────────────────────────────── */

const AI_PROVIDERS = {
  openai: {
    label: 'OpenAI (ChatGPT)',
    defaultModel: 'gpt-4o-mini',
    placeholder: 'gpt-4o-mini, gpt-4o, gpt-3.5-turbo…'
  },
  claude: {
    label: 'Claude (Anthropic)',
    defaultModel: 'claude-3-5-haiku-20241022',
    placeholder: 'claude-3-5-haiku-20241022, claude-3-5-sonnet-20241022…'
  },
  gemini: {
    label: 'Gemini (Google)',
    defaultModel: 'gemini-1.5-flash',
    placeholder: 'gemini-1.5-flash, gemini-1.5-pro, gemini-2.0-flash…'
  },
  groq: {
    label: 'Groq',
    defaultModel: 'llama-3.1-8b-instant',
    placeholder: 'llama-3.1-8b-instant, mixtral-8x7b-32768, llama3-70b-8192…'
  }
};

function _mediaBase64(media) {
  return String((media && media.dataUrl) || '').split(',')[1] || '';
}

function _openAIContent(prompt, media) {
  if (!media || !media.length) return prompt;
  return [{ type: 'text', text: prompt }].concat(media.map(function (m) {
    return { type: 'image_url', image_url: { url: m.dataUrl } };
  }));
}

async function _callOpenAI(key, model, prompt, media, options) {
  const body = {
    model,
    messages: [{ role: 'user', content: _openAIContent(prompt, media) }],
    temperature: 0.1
  };
  if (options && options.jsonMode) body.response_format = { type: 'json_object' };
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + key
    },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'OpenAI error ' + res.status);
  }
  const data = await res.json();
  return data.choices[0].message.content;
}

async function _callClaude(key, model, prompt, media, options) {
  const content = (media && media.length)
    ? [{ type: 'text', text: prompt }].concat(media.map(function (m) {
        return {
          type: 'image',
          source: {
            type: 'base64',
            media_type: m.mime || 'image/jpeg',
            data: _mediaBase64(m)
          }
        };
      }))
    : prompt;
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-allow-browser': 'true'
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      messages: [{ role: 'user', content }]
    })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Anthropic error ' + res.status);
  }
  const data = await res.json();
  return data.content[0].text;
}

async function _callGemini(key, model, prompt, media, options) {
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) + ':generateContent?key=' + key;
  const parts = [{ text: prompt }].concat((media || []).map(function (m) {
    return {
      inlineData: {
        mimeType: m.mime || 'image/jpeg',
        data: _mediaBase64(m)
      }
    };
  }));
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: { temperature: 0.1 }
    })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Gemini error ' + res.status);
  }
  const data = await res.json();
  return data.candidates[0].content.parts[0].text;
}

async function _callGroq(key, model, prompt, media, options) {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + key
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: _openAIContent(prompt, media) }],
      temperature: 0.1
    })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Groq error ' + res.status);
  }
  const data = await res.json();
  return data.choices[0].message.content;
}

async function _callProvider(provider, key, model, prompt, media, options) {
  switch (provider) {
    case 'openai': return _callOpenAI(key, model, prompt, media, options);
    case 'claude': return _callClaude(key, model, prompt, media, options);
    case 'gemini': return _callGemini(key, model, prompt, media, options);
    case 'groq': return _callGroq(key, model, prompt, media, options);
    default: throw new Error('Proveedor desconocido: ' + provider);
  }
}
