// Options page script

const form = document.getElementById('settings-form');
const statusMessage = document.getElementById('status-message');
const testButton = document.getElementById('test-connection');
const themeToggle = document.getElementById('theme-toggle');
const langToggle = document.getElementById('lang-toggle');

const baseUrlInput = document.getElementById('base-url');
const apiKeyInput = document.getElementById('api-key');
const modelInput = document.getElementById('model');

// Localization
let currentLang = 'en';

async function loadLanguage() {
  try {
    const { language } = await chrome.storage.sync.get('language');
    currentLang = language || 'en';
    updateLanguageUI();
    applyTranslations();
  } catch (error) {
    console.error('Error loading language:', error);
  }
}

async function toggleLanguage() {
  currentLang = currentLang === 'en' ? 'zh' : 'en';
  updateLanguageUI();
  applyTranslations();

  try {
    await chrome.storage.sync.set({ language: currentLang });
  } catch (error) {
    console.error('Error saving language:', error);
  }
}

function updateLanguageUI() {
  const isEn = currentLang === 'en';
  langToggle.querySelector('.lang-en').style.display = isEn ? 'inline' : 'none';
  langToggle.querySelector('.lang-zh').style.display = isEn ? 'none' : 'inline';
}

function applyTranslations() {
  const t = window.translations[currentLang];
  if (!t) return;

  // Header
  document.querySelector('.header-content h1').textContent = t.settingsTitle;
  document.querySelector('.header-content .subtitle').textContent = t.optionsSubtitle;

  // Settings Form
  document.querySelector('label[for="provider"]').textContent = t.labelProvider;
  document.querySelector('label[for="provider"]').parentElement.querySelector('.help-text').textContent = t.helpProvider;
  document.querySelector('label[for="base-url"]').textContent = t.labelBaseUrl;
  document.querySelector('label[for="base-url"]').parentElement.querySelector('.help-text').textContent = t.helpBaseUrl;
  document.querySelector('label[for="api-key"]').innerHTML = `${t.labelApiKey} <span class="required">*</span>`;
  document.getElementById('api-key-help').textContent = t.helpApiKey;
  document.querySelector('label[for="model"]').textContent = t.labelModel;
  document.querySelector('label[for="model"]').parentElement.querySelector('.help-text').textContent = t.helpModel;

  document.querySelector('.btn-primary').textContent = t.btnSaveSettings;
  document.querySelector('.btn-secondary').textContent = t.btnTestConnection;

  // Footer
  document.querySelector('footer p').textContent = t.footerCompatible;
}

langToggle.addEventListener('click', toggleLanguage);

// Theme management
async function loadTheme() {
  try {
    const { theme } = await chrome.storage.sync.get('theme');
    const isDark = theme === 'dark';

    if (isDark) {
      document.body.classList.add('dark-mode');
      themeToggle.querySelector('.icon-sun').style.display = 'block';
      themeToggle.querySelector('.icon-moon').style.display = 'none';
    } else {
      document.body.classList.remove('dark-mode');
      themeToggle.querySelector('.icon-sun').style.display = 'none';
      themeToggle.querySelector('.icon-moon').style.display = 'block';
    }
  } catch (error) {
    console.error('Error loading theme:', error);
  }
}

async function toggleTheme() {
  const isDark = document.body.classList.toggle('dark-mode');
  const theme = isDark ? 'dark' : 'light';

  themeToggle.querySelector('.icon-sun').style.display = isDark ? 'block' : 'none';
  themeToggle.querySelector('.icon-moon').style.display = isDark ? 'none' : 'block';

  try {
    await chrome.storage.sync.set({ theme });
    // Notify content scripts to update their theme
    const tabs = await chrome.tabs.query({});
    tabs.forEach(tab => {
      chrome.tabs.sendMessage(tab.id, { type: 'theme-changed', theme }).catch(() => {});
    });
  } catch (error) {
    console.error('Error saving theme:', error);
  }
}

themeToggle.addEventListener('click', toggleTheme);

// Provider configurations
const PROVIDER_CONFIG = {
  openai: {
    name: 'OpenAI',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o',
    apiKeyHelp: 'Your OpenAI API key (required)'
  },
  anthropic: {
    name: 'Anthropic Claude',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-3-5-sonnet-20241022',
    apiKeyHelp: 'Your Anthropic API key (required)'
  },
  google: {
    name: 'Google Gemini',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-1.5-pro',
    apiKeyHelp: 'Your Google AI API key (required)'
  }
};

// Update form fields based on selected provider
function updateProviderFields(provider) {
  const config = PROVIDER_CONFIG[provider];

  // Update base URL
  baseUrlInput.value = config.defaultBaseUrl;
  baseUrlInput.placeholder = config.defaultBaseUrl;

  // Update model placeholder with default model
  modelInput.placeholder = `e.g., ${config.defaultModel}`;

  // Update API key help text - handled by localization
  // apiKeyHelp.textContent = config.apiKeyHelp;
}

// Load saved settings
async function loadSettings() {
  const settings = await chrome.storage.sync.get(['provider', 'apiKey', 'baseUrl', 'model']);

  // Set provider first
  const provider = settings.provider || 'openai';
  document.getElementById('provider').value = provider;
  updateProviderFields(provider);

  // Then set other settings
  if (settings.baseUrl) {
    document.getElementById('base-url').value = settings.baseUrl;
  }
  if (settings.apiKey) {
    document.getElementById('api-key').value = settings.apiKey;
  }
  if (settings.model) {
    document.getElementById('model').value = settings.model;
  }
}

// Save settings
form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const formData = new FormData(form);
  const provider = formData.get('provider');
  const config = PROVIDER_CONFIG[provider];
  
  const settings = {
    provider: provider,
    baseUrl: formData.get('baseUrl') || config.defaultBaseUrl,
    apiKey: formData.get('apiKey'),
    model: formData.get('model') || config.defaultModel
  };

  const t = window.translations[currentLang];

  try {
    await chrome.storage.sync.set(settings);
    showStatus(t ? t.msgSettingsSaved : 'Settings saved successfully!', 'success');
  } catch (error) {
    const failMsg = t ? t.msgSettingsSaveFailed : 'Failed to save settings: ';
    showStatus(failMsg + error.message, 'error');
  }
});

// Test connection
testButton.addEventListener('click', async () => {
  const provider = document.getElementById('provider').value;
  const apiKey = document.getElementById('api-key').value;
  const baseUrl = document.getElementById('base-url').value || PROVIDER_CONFIG[provider].defaultBaseUrl;
  const model = document.getElementById('model').value || PROVIDER_CONFIG[provider].defaultModel;

  const t = window.translations[currentLang];

  if (!apiKey) {
    showStatus(t ? t.msgEnterApiKey : 'Please enter an API key first', 'error');
    return;
  }

  testButton.disabled = true;
  testButton.textContent = t ? t.msgTestConnection : 'Testing...';
  showStatus(t ? t.msgTestingConnection : 'Testing connection...', 'info');

  try {
    let apiEndpoint, requestBody;

    if (provider === 'google') {
      apiEndpoint = `${baseUrl}/models/${model}:generateContent`;
      requestBody = {
        contents: [{ parts: [{ text: 'Hi' }] }],
        generationConfig: { maxOutputTokens: 5 }
      };
    } else if (provider === 'anthropic') {
      apiEndpoint = `${baseUrl}/messages`;
      requestBody = {
        model: model,
        max_tokens: 5,
        messages: [{ role: 'user', content: 'Hi' }]
      };
    } else {
      // OpenAI and custom providers
      apiEndpoint = `${baseUrl}/chat/completions`;
      requestBody = {
        model: model,
        messages: [{ role: 'user', content: 'Hi' }],
        max_tokens: 5
      };
    }

    const response = await fetch(apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(requestBody)
    });

    if (response.ok) {
      showStatus(t ? t.msgConnectionSuccess : '✓ Connection successful! API is working correctly.', 'success');
    } else {
      const error = await response.json();
      const failMsg = t ? t.msgConnectionFailed : 'Connection failed: ';
      showStatus(failMsg + (error.error?.message || error.message || 'Unknown error'), 'error');
    }
  } catch (error) {
    const failMsg = t ? t.msgConnectionFailed : 'Connection failed: ';
    showStatus(failMsg + error.message, 'error');
  } finally {
    testButton.disabled = false;
    testButton.textContent = t ? t.btnTestConnection : 'Test Connection';
  }
});

// Show status message
function showStatus(message, type) {
  statusMessage.textContent = message;
  statusMessage.className = `status-message ${type}`;
  statusMessage.style.display = 'block';

  if (type === 'success') {
    setTimeout(() => {
      statusMessage.style.display = 'none';
    }, 3000);
  }
}

// Provider change handler
document.getElementById('provider').addEventListener('change', (e) => {
  updateProviderFields(e.target.value);
});

// Load settings and theme on page load
loadTheme();
loadLanguage();
loadSettings();
