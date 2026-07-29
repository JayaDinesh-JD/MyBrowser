const tabstrip = document.getElementById('tabstrip');
const webviewContainer = document.getElementById('webviewContainer');
const addressForm = document.getElementById('addressForm');
const addressInput = document.getElementById('addressInput');
const backBtn = document.getElementById('backBtn');
const fwdBtn = document.getElementById('fwdBtn');
const reloadBtn = document.getElementById('reloadBtn');
const newTabBtn = document.getElementById('newTabBtn');
const downloadsBtn = document.getElementById('downloadsBtn');
const downloadsPanel = document.getElementById('downloadsPanel');
const closeDownloadsBtn = document.getElementById('closeDownloadsBtn');
const downloadsList = document.getElementById('downloadsList');
const downloadsBadge = document.getElementById('downloadsBadge');
const optionsBtn = document.getElementById('optionsBtn');
const optionsPanel = document.getElementById('optionsPanel');
const closeOptionsBtn = document.getElementById('closeOptionsBtn');
const folderPathText = document.getElementById('folderPathText');
const chooseFolderBtn = document.getElementById('chooseFolderBtn');
const askEachTimeCheck = document.getElementById('askEachTimeCheck');
const autoResumeDefaultCheck = document.getElementById('autoResumeDefaultCheck');
const clearCompletedBtn = document.getElementById('clearCompletedBtn');

const HOME_URL = 'https://www.google.com';
let tabs = []; // { id, webview, tabEl, title, url }
let activeTabId = null;
let tabCounter = 0;

function normalizeUrl(input) {
  const trimmed = input.trim();
  if (!trimmed) return HOME_URL;
  const looksLikeUrl = /^https?:\/\//i.test(trimmed) || /^[a-z0-9-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed);
  if (looksLikeUrl) {
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  }
  return `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
}

function createTab(url = HOME_URL) {
  const id = `tab-${++tabCounter}`;

  const tabEl = document.createElement('div');
  tabEl.className = 'tab';
  tabEl.dataset.id = id;
  tabEl.innerHTML = `<span class="tab-title">New Tab</span><span class="tab-close">&times;</span>`;
  tabEl.addEventListener('click', (e) => {
    if (e.target.classList.contains('tab-close')) {
      closeTab(id);
    } else {
      setActiveTab(id);
    }
  });
  tabstrip.appendChild(tabEl);

  const webview = document.createElement('webview');
  webview.setAttribute('src', url);
  webview.setAttribute('partition', 'persist:browsertabs');
  webview.setAttribute('allowpopups', '');
  webviewContainer.appendChild(webview);

  const tab = { id, webview, tabEl, title: 'New Tab', url };
  tabs.push(tab);

  webview.addEventListener('page-title-updated', (e) => {
    tab.title = e.title || tab.url;
    tabEl.querySelector('.tab-title').textContent = tab.title;
  });

  webview.addEventListener('did-navigate', (e) => {
    tab.url = e.url;
    if (tab.id === activeTabId) addressInput.value = e.url;
    updateNavButtons();
  });

  webview.addEventListener('did-navigate-in-page', (e) => {
    tab.url = e.url;
    if (tab.id === activeTabId) addressInput.value = e.url;
  });

  webview.addEventListener('new-window', (e) => {
    createTab(e.url);
  });

  setActiveTab(id);
  return tab;
}

function setActiveTab(id) {
  activeTabId = id;
  for (const tab of tabs) {
    const isActive = tab.id === id;
    tab.tabEl.classList.toggle('active', isActive);
    tab.webview.classList.toggle('active', isActive);
    if (isActive) addressInput.value = tab.url;
  }
  updateNavButtons();
}

function closeTab(id) {
  const idx = tabs.findIndex((t) => t.id === id);
  if (idx === -1) return;
  const [tab] = tabs.splice(idx, 1);
  tab.tabEl.remove();
  tab.webview.remove();

  if (tabs.length === 0) {
    createTab();
    return;
  }
  if (activeTabId === id) {
    const next = tabs[Math.max(0, idx - 1)];
    setActiveTab(next.id);
  }
}

function getActiveTab() {
  return tabs.find((t) => t.id === activeTabId);
}

function updateNavButtons() {
  const tab = getActiveTab();
  if (!tab) return;
  try {
    backBtn.disabled = !tab.webview.canGoBack();
    fwdBtn.disabled = !tab.webview.canGoForward();
  } catch (err) {
    // webview not attached yet
  }
}

newTabBtn.addEventListener('click', () => createTab());
backBtn.addEventListener('click', () => getActiveTab()?.webview.goBack());
fwdBtn.addEventListener('click', () => getActiveTab()?.webview.goForward());
reloadBtn.addEventListener('click', () => getActiveTab()?.webview.reload());

addressForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const tab = getActiveTab();
  if (!tab) return;
  const target = normalizeUrl(addressInput.value);
  tab.webview.loadURL(target);
});

// ---------- Downloads panel ----------

downloadsBtn.addEventListener('click', () => {
  optionsPanel.classList.remove('open');
  downloadsPanel.classList.toggle('open');
});
closeDownloadsBtn.addEventListener('click', () => {
  downloadsPanel.classList.remove('open');
});

function formatBytes(n) {
  if (!n || n <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(1)} ${units[i]}`;
}

function formatSpeed(bytesPerSec) {
  if (!bytesPerSec || bytesPerSec <= 0) return '';
  return `${formatBytes(bytesPerSec)}/s`;
}

function stateLabel(state) {
  switch (state) {
    case 'progressing': return 'Downloading…';
    case 'paused': return 'Paused';
    case 'completed': return 'Completed';
    case 'cancelled': return 'Cancelled';
    case 'interrupted': return 'Interrupted';
    case 'incomplete': return 'Incomplete (app was closed)';
    case 'failed': return 'Failed';
    default: return state;
  }
}

function renderDownloads(list) {
  downloadsList.innerHTML = '';
  const activeCount = list.filter((d) => d.state === 'progressing' || d.state === 'interrupted').length;
  downloadsBadge.hidden = activeCount === 0;

  if (list.length === 0) {
    downloadsList.innerHTML = `<div class="downloads-empty">No downloads yet.</div>`;
    return;
  }

  for (const d of list) {
    const pct = d.totalBytes > 0 ? Math.min(100, (d.receivedBytes / d.totalBytes) * 100) : 0;
    const canResumeAction = d.state === 'paused' || d.state === 'interrupted' || d.state === 'incomplete' || d.state === 'failed';
    const canPause = d.state === 'progressing';

    const pctLabel = d.totalBytes > 0 ? ` (${pct.toFixed(0)}%)` : '';
    const speedLabel = d.state === 'progressing' && d.speed > 0 ? ` · <span class="dl-speed">${formatSpeed(d.speed)}</span>` : '';

    const item = document.createElement('div');
    item.className = 'download-item';
    item.innerHTML = `
      <div class="dl-name" title="${d.filename}">${d.filename}</div>
      <div class="dl-meta">
        <span class="dl-state-${d.state}">${stateLabel(d.state)}${pctLabel}</span>
        <span>${formatBytes(d.receivedBytes)}${d.totalBytes ? ' / ' + formatBytes(d.totalBytes) : ''}${speedLabel}</span>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
      <div class="dl-actions">
        <label class="dl-autoresume">
          <input type="checkbox" data-action="autoresume" ${d.autoResume ? 'checked' : ''} />
          Auto-resume
        </label>
        <div class="dl-buttons">
          ${canPause ? `<button data-action="pause">Pause</button>` : ''}
          ${canResumeAction ? `<button data-action="resume">Resume</button>` : ''}
          <button data-action="folder">Show</button>
          <button data-action="remove">Remove</button>
        </div>
      </div>
    `;

    item.querySelector('[data-action="autoresume"]').addEventListener('change', (e) => {
      window.downloadsAPI.toggleAutoResume(d.id, e.target.checked);
    });
    item.querySelector('[data-action="pause"]')?.addEventListener('click', () => window.downloadsAPI.pause(d.id));
    item.querySelector('[data-action="resume"]')?.addEventListener('click', () => window.downloadsAPI.resume(d.id));
    item.querySelector('[data-action="folder"]').addEventListener('click', () => window.downloadsAPI.openFolder(d.savePath));
    item.querySelector('[data-action="remove"]').addEventListener('click', () => window.downloadsAPI.remove(d.id));

    downloadsList.appendChild(item);
  }
}

window.downloadsAPI.getAll().then(renderDownloads);
window.downloadsAPI.onUpdate(renderDownloads);

// ---------- Options panel ----------

optionsBtn.addEventListener('click', async () => {
  downloadsPanel.classList.remove('open');
  optionsPanel.classList.toggle('open');
  if (optionsPanel.classList.contains('open')) {
    const settings = await window.settingsAPI.get();
    applySettingsToUI(settings);
  }
});
closeOptionsBtn.addEventListener('click', () => optionsPanel.classList.remove('open'));

function applySettingsToUI(settings) {
  folderPathText.textContent = settings.defaultDownloadDir || '—';
  folderPathText.title = settings.defaultDownloadDir || '';
  askEachTimeCheck.checked = !!settings.askEachTime;
  autoResumeDefaultCheck.checked = !!settings.autoResumeDefault;
}

chooseFolderBtn.addEventListener('click', async () => {
  const dir = await window.settingsAPI.chooseFolder();
  if (dir) folderPathText.textContent = dir;
});

askEachTimeCheck.addEventListener('change', (e) => {
  window.settingsAPI.set({ askEachTime: e.target.checked });
});

autoResumeDefaultCheck.addEventListener('change', (e) => {
  window.settingsAPI.set({ autoResumeDefault: e.target.checked });
});

clearCompletedBtn.addEventListener('click', () => {
  window.downloadsAPI.clearCompleted();
});

// ---------- init ----------

createTab();
