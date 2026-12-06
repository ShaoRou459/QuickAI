const { invoke } = window.__TAURI__.core;

const COMMAND_IDS = ['fix-spelling', 'continue-writing', 'suggest-rewrites', 'explain', 'custom'];
const COMMAND_TITLES = { 'fix-spelling': 'Improve Writing', 'continue-writing': 'Continue Writing', 'suggest-rewrites': 'Suggest Rewrites', 'explain': 'Explain', 'custom': 'Custom' };

window.addEventListener('error', e => {
  invoke('frontend_log', { level: 'error', message: `settings.js: ${e.message} @ ${e.filename}:${e.lineno}` }).catch(() => {});
});

const providerEl = document.getElementById('provider');
const baseUrlEl = document.getElementById('base-url');
const apiKeyEl = document.getElementById('api-key');
const modelEl = document.getElementById('model');
const saveHistoryEl = document.getElementById('save-history');
const darkModeEl = document.getElementById('dark-mode');
const statusEl = document.getElementById('status-message');
const alwaysOnTopEl = document.getElementById('always-on-top');
const customPromptsEl = document.getElementById('custom-prompts');

COMMAND_IDS.forEach(id => {
  const group = document.createElement('div');
  group.className = 'form-group';
  group.innerHTML = `
    <label for="prompt-${id}">${COMMAND_TITLES[id]}</label>
    <textarea id="prompt-${id}" class="input-field" rows="2" placeholder="Leave blank to use the built-in prompt"></textarea>`;
  customPromptsEl.appendChild(group);
});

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
  alwaysOnTopEl.checked = s.alwaysOnTop === true;
  COMMAND_IDS.forEach(id => {
    document.getElementById('prompt-' + id).value = (s.customPrompts && s.customPrompts[id]) || '';
  });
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
        alwaysOnTop: alwaysOnTopEl.checked,
        debugMode: false,
        customPrompts: Object.fromEntries(
          COMMAND_IDS
            .map(id => [id, document.getElementById('prompt-' + id).value.trim()])
            .filter(([, v]) => v !== '')
        )
      }
    });
    showStatus('Settings saved ✓', true);
    invoke('frontend_log', { level: 'info', message: 'settings saved from UI' }).catch(() => {});
  } catch (e) {
    showStatus(typeof e === 'string' ? e : String(e), false);
    invoke('frontend_log', { level: 'error', message: 'save_settings failed: ' + String(e) }).catch(() => {});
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

load().catch(e => {
  showStatus('Failed to load settings: ' + String(e), false);
  invoke('frontend_log', { level: 'error', message: 'load failed: ' + String(e) }).catch(() => {});
});
