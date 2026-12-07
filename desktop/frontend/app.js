const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;
const { getCurrentWindow } = window.__TAURI__.window;

window.addEventListener('error', e => {
  invoke('frontend_log', { level: 'error', message: `app.js: ${e.message} @ ${e.filename}:${e.lineno}` }).catch(() => {});
});

const COMMANDS = [
  { id: 'fix-spelling', title: 'Improve Writing' },
  { id: 'continue-writing', title: 'Continue Writing' },
  { id: 'suggest-rewrites', title: 'Suggest Rewrites' },
  { id: 'explain', title: 'Explain' },
  { id: 'custom', title: 'Custom Prompt' }
];

const selectedTextEl = document.getElementById('selected-text');
const commandListEl = document.getElementById('command-list');
const customInput = document.getElementById('custom-input');
const resultView = document.getElementById('result-view');
const paletteView = document.getElementById('palette-view');
const historyView = document.getElementById('history-view');
const resultEl = document.getElementById('result');
const resultTitleEl = document.getElementById('result-title');
const statusEl = document.getElementById('status');

let selectedText = '';
let selectedCommandIndex = 0;
let filteredCommands = COMMANDS;
let currentResult = '';

function truncate(text, n) {
  text = text.trim();
  return text.length > n ? text.slice(0, n) + '…' : text;
}

function renderSelection() {
  selectedTextEl.textContent = selectedText
    ? truncate(selectedText, 400)
    : 'No text selected — select text anywhere, then press Ctrl+Shift+Space';
  selectedTextEl.classList.toggle('empty', !selectedText);
}

function renderCommands() {
  const query = customInput.value.trim().toLowerCase();
  if (query) {
    filteredCommands = COMMANDS.filter(c => c.title.toLowerCase().includes(query));
    if (filteredCommands.length === 0) filteredCommands = [COMMANDS[4]];
  } else {
    filteredCommands = COMMANDS;
  }
  if (selectedCommandIndex >= filteredCommands.length) selectedCommandIndex = 0;

  commandListEl.innerHTML = '';
  filteredCommands.forEach((cmd, i) => {
    const item = document.createElement('div');
    item.className = 'command-item' + (i === selectedCommandIndex ? ' selected' : '');
    const hint = cmd.id === 'custom' && query
      ? `Run: "${truncate(customInput.value.trim(), 30)}"`
      : '↵ Enter';
    item.innerHTML = `<span class="cmd-title">${cmd.title}</span><span class="cmd-hint">${hint}</span>`;
    item.onclick = () => { selectedCommandIndex = i; executeSelected(); };
    commandListEl.appendChild(item);
  });
}

function showStatus(message) {
  statusEl.textContent = message;
  statusEl.classList.remove('hidden');
  clearTimeout(showStatus._t);
  showStatus._t = setTimeout(() => statusEl.classList.add('hidden'), 2000);
}

function renderResult(title, content, isError) {
  paletteView.classList.add('hidden');
  historyView.classList.add('hidden');
  resultView.classList.remove('hidden');
  resultTitleEl.textContent = title;
  resultEl.className = 'result-content' + (isError ? ' error' : '');
  if (isError) {
    resultEl.textContent = content;
  } else {
    resultEl.innerHTML = marked.parse(content);
    resultEl.querySelectorAll('script').forEach(s => s.remove());
    renderMath(resultEl);
  }
}

function renderMath(element) {
  const delimiters = [
    { left: '$$', right: '$$', display: true },
    { left: '$', right: '$', display: false }
  ];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);

  for (const node of textNodes) {
    if (node.parentElement.closest('code, pre, .katex')) continue;
    const raw = node.textContent;
    if (!raw.includes('$')) continue;

    let output = '';
    let remaining = raw;
    let matched = true;
    while (matched) {
      matched = false;
      let best = null;
      for (const d of delimiters) {
        const idx = remaining.indexOf(d.left);
        if (idx !== -1 && (!best || idx < best.idx)) best = { d, idx };
      }
      if (!best) break;
      const { d, idx: start } = best;
      const end = remaining.indexOf(d.right, start + d.left.length);
      if (end === -1) break;
      matched = true;
      output += remaining.slice(0, start);
      const formula = remaining.slice(start + d.left.length, end);
      try {
        output += katex.renderToString(formula, { displayMode: d.display });
      } catch (e) {
        output += remaining.slice(start, end + d.right.length);
      }
      remaining = remaining.slice(end + d.right.length);
    }
    output += remaining;
    const container = document.createElement('span');
    container.innerHTML = output;
    node.parentElement.replaceChild(container, node);
  }
}

async function executeSelected() {
  const cmd = filteredCommands[selectedCommandIndex];
  if (!cmd) return;

  let text = selectedText;
  if (!text) {
    showStatus('No text selected');
    return;
  }

  let instructions = null;
  if (cmd.id === 'custom') {
    const q = customInput.value.trim();
    if (!q) {
      showStatus('Type a custom prompt first');
      customInput.focus();
      return;
    }
    instructions = q;
  }

  renderResult(cmd.title, '<div class="loading"><div class="spinner"></div>Thinking…</div>', false);

  try {
    const result = await invoke('run_command', {
      commandId: cmd.id,
      text: text,
      customInstructions: instructions
    });
    currentResult = result;
    renderResult(cmd.title, result, false);
  } catch (err) {
    renderResult('Error', typeof err === 'string' ? err : String(err), true);
  }
}

function showPalette() {
  resultView.classList.add('hidden');
  historyView.classList.add('hidden');
  paletteView.classList.remove('hidden');
  renderSelection();
  renderCommands();
}

async function showHistory() {
  paletteView.classList.add('hidden');
  resultView.classList.add('hidden');
  historyView.classList.remove('hidden');

  const list = document.getElementById('history-list');
  const history = await invoke('get_history');
  if (!history.length) {
    list.innerHTML = '<div class="history-empty">No history yet</div>';
    return;
  }
  list.innerHTML = '';
  history.forEach(entry => {
    const item = document.createElement('div');
    item.className = 'history-item';
    const date = new Date(entry.timestamp * 1000);
    item.innerHTML = `
      <div class="h-title"><span>${entry.commandTitle}</span><span class="h-date">${date.toLocaleString()}</span></div>
      <div class="h-preview">${truncate(entry.input.replace(/\s+/g, ' '), 80)}</div>`;
    item.onclick = () => {
      renderResult(entry.commandTitle, entry.output, false);
    };
    list.appendChild(item);
  });
}

async function openSettings() {
  const { WebviewWindow } = window.__TAURI__.webviewWindow;
  try {
    const existing = await WebviewWindow.getByLabel('settings');
    if (existing) {
      await existing.setFocus();
      return;
    }
  } catch (e) {
    console.warn('getByLabel failed:', e);
  }
  const win = new WebviewWindow('settings', {
    url: 'settings.html',
    title: 'QuickAI Settings',
    width: 560,
    height: 700,
    resizable: true
  });
  win.once('tauri://error', e => console.error('settings window error:', e));
}

async function applyTheme() {
  const settings = await invoke('get_settings');
  document.body.classList.toggle('dark-mode', settings.theme === 'dark');
  try {
    await getCurrentWindow().setAlwaysOnTop(settings.alwaysOnTop === true);
  } catch (e) {
    console.warn('setAlwaysOnTop failed:', e);
  }
}

document.getElementById('settings-btn').onclick = openSettings;
document.getElementById('history-btn').onclick = showHistory;
document.getElementById('back-btn').onclick = showPalette;
document.getElementById('close-history-btn').onclick = showPalette;

document.getElementById('copy-btn').onclick = async () => {
  if (!currentResult) return;
  await invoke('write_clipboard', { text: currentResult });
  showStatus('Copied to clipboard');
};

document.getElementById('clear-history-btn').onclick = async () => {
  await invoke('clear_history');
  showHistory();
};

document.getElementById('paste-btn').onclick = async () => {
  const edited = window.prompt('Edit the selected text:', selectedText);
  if (edited !== null) {
    selectedText = edited;
    renderSelection();
  }
};

customInput.addEventListener('input', () => { selectedCommandIndex = 0; renderCommands(); });
customInput.addEventListener('keydown', e => {
  if (e.key === 'ArrowUp') { e.preventDefault(); selectedCommandIndex = Math.max(0, selectedCommandIndex - 1); renderCommands(); }
  if (e.key === 'ArrowDown') { e.preventDefault(); selectedCommandIndex = Math.min(filteredCommands.length - 1, selectedCommandIndex + 1); renderCommands(); }
  if (e.key === 'Enter') { e.preventDefault(); executeSelected(); }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') showPalette();
});

listen('quickai-activated', event => {
  const text = event.payload;
  if (text) selectedText = text;
  showPalette();
  customInput.value = '';
  renderCommands();
});

applyTheme();
showPalette();
