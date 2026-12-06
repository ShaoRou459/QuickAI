const { invoke } = window.__TAURI__.core;

const providerEl = document.getElementById('provider');
const baseUrlEl = document.getElementById('base-url');
const apiKeyEl = document.getElementById('api-key');
const modelEl = document.getElementById('model');
const saveHistoryEl = document.getElementById('save-history');
const darkModeEl = document.getElementById('dark-mode');
const statusEl = document.getElementById('status-message');

const DEFAULTS = {
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com/v1',
  google: 'https://generativelanguage.googleapis.com/v1beta'
};

function showStatus(message, ok) {
  statusEl.textContent = message;
  statusEl.className = 'status-message ' + (ok ? 'success' : 'error');
  clearTimeout(showStatus._t);
  showStatus._t = setTimeout(() => { statusEl.className = 'status-message'; }, 4000);
}

providerEl.addEventListener('change', () => {
  baseUrlEl.value = DEFAULTS[providerEl.value] || '';
  modelEl.placeholder = {
    openai: 'gpt-4o',
    anthropic: 'claude-3-5-sonnet-20241022',
    google: 'gemini-1.5-pro'
  }[providerEl.value] || '';
});

async function load() {
  const s = await invoke('get_settings');
  providerEl.value = s.provider || 'openai';
  baseUrlEl.value = s.baseUrl || DEFAULTS[s.provider] || '';
  apiKeyEl.value = s.apiKey || '';
  modelEl.value = s.model || '';
  saveHistoryEl.checked = s.saveHistory !== false;
  darkModeEl.checked = s.theme === 'dark';
  document.body.classList.toggle('dark-mode', s.theme === 'dark');
}

darkModeEl.addEventListener('change', () => {
  document.body.classList.toggle('dark-mode', darkModeEl.checked);
});

document.getElementById('save-btn').onclick = async () => {
  if (!apiKeyEl.value.trim()) {
    showStatus('API key is required', false);
    return;
  }
  try {
    await invoke('save_settings', {
      settings: {
        provider: providerEl.value,
        baseUrl: baseUrlEl.value.trim() || null,
        apiKey: apiKeyEl.value.trim(),
        model: modelEl.value.trim() || null,
        theme: darkModeEl.checked ? 'dark' : 'light',
        saveHistory: saveHistoryEl.checked,
        debugMode: false,
        customPrompts: {}
      }
    });
    showStatus('Settings saved', true);
  } catch (e) {
    showStatus(String(e), false);
  }
};

document.getElementById('test-btn').onclick = async () => {
  if (!apiKeyEl.value.trim()) {
    showStatus('Enter your API key first', false);
    return;
  }
  showStatus('Testing connection…', true);
  try {
    const result = await invoke('test_connection', {
      provider: providerEl.value,
      baseUrl: baseUrlEl.value.trim() || null,
      apiKey: apiKeyEl.value.trim(),
      model: modelEl.value.trim() || null
    });
    showStatus('✅ ' + result, true);
  } catch (e) {
    showStatus(typeof e === 'string' ? e : String(e), false);
  }
};

load();
