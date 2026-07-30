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
const menuBtn = document.getElementById('menuBtn');
const menuPanel = document.getElementById('menuPanel');
const closeMenuBtn = document.getElementById('closeMenuBtn');
const folderPathText = document.getElementById('folderPathText');
const chooseFolderBtn = document.getElementById('chooseFolderBtn');
const askEachTimeCheck = document.getElementById('askEachTimeCheck');
const autoResumeDefaultCheck = document.getElementById('autoResumeDefaultCheck');
const clearCompletedBtn = document.getElementById('clearCompletedBtn');
const historyList = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const clearCookiesCheck = document.getElementById('clearCookiesCheck');
const clearCacheCheck = document.getElementById('clearCacheCheck');
const clearSiteDataCheck = document.getElementById('clearSiteDataCheck');
const clearBrowsingDataBtn = document.getElementById('clearBrowsingDataBtn');
const clearBrowsingStatusText = document.getElementById('clearBrowsingStatusText');
const aboutVersion = document.getElementById('aboutVersion');
const starBtn = document.getElementById('starBtn');
const bookmarksBar = document.getElementById('bookmarksBar');
const bookmarkPopover = document.getElementById('bookmarkPopover');
const bookmarkTitleInput = document.getElementById('bookmarkTitleInput');
const bookmarkFolderSelect = document.getElementById('bookmarkFolderSelect');
const bookmarkCancelBtn = document.getElementById('bookmarkCancelBtn');
const bookmarkSaveBtn = document.getElementById('bookmarkSaveBtn');
const newFolderBtn = document.getElementById('newFolderBtn');
const bookmarksTree = document.getElementById('bookmarksTree');
const profileSignedOut = document.getElementById('profileSignedOut');
const profileSignedIn = document.getElementById('profileSignedIn');
const signInBtn = document.getElementById('signInBtn');
const signOutBtn = document.getElementById('signOutBtn');
const syncNowBtn = document.getElementById('syncNowBtn');
const profileAvatar = document.getElementById('profileAvatar');
const profileName = document.getElementById('profileName');
const profileEmail = document.getElementById('profileEmail');
const authErrorText = document.getElementById('authErrorText');
const syncStatusText = document.getElementById('syncStatusText');

const NEW_TAB_URL = 'about:blank';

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

function createTab(url = NEW_TAB_URL) {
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
    window.historyAPI.add({ url: tab.url, title: tab.title });
  });

  webview.addEventListener('did-navigate', (e) => {
    tab.url = e.url;
    if (tab.id === activeTabId) addressInput.value = e.url === 'about:blank' ? '' : e.url;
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
    if (isActive) addressInput.value = tab.url === 'about:blank' ? '' : tab.url;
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
  menuPanel.classList.remove('open');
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

// ---------- Menu panel (History / Settings / Themes / About) ----------

const menuTabs = document.querySelectorAll('.menu-tab');
const menuSections = document.querySelectorAll('.menu-section');

menuTabs.forEach((tabBtn) => {
  tabBtn.addEventListener('click', () => {
    menuTabs.forEach((t) => t.classList.remove('active'));
    menuSections.forEach((s) => s.classList.remove('active'));
    tabBtn.classList.add('active');
    document.getElementById(`section-${tabBtn.dataset.section}`).classList.add('active');
  });
});

menuBtn.addEventListener('click', async () => {
  downloadsPanel.classList.remove('open');
  menuPanel.classList.toggle('open');
  if (menuPanel.classList.contains('open')) {
    const settings = await window.settingsAPI.get();
    applySettingsToUI(settings);
    refreshHistory();
    refreshBookmarksTree();
    refreshProfile();
    refreshAbout();
  }
});
closeMenuBtn.addEventListener('click', () => menuPanel.classList.remove('open'));

// ---- Settings section ----

function applySettingsToUI(settings) {
  folderPathText.textContent = settings.defaultDownloadDir || '—';
  folderPathText.title = settings.defaultDownloadDir || '';
  askEachTimeCheck.checked = !!settings.askEachTime;
  autoResumeDefaultCheck.checked = !!settings.autoResumeDefault;
  applyTheme(settings.theme || 'dark');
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

// ---- History section ----

function formatHistoryTime(ts) {
  const d = new Date(ts);
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

async function refreshHistory() {
  const entries = await window.historyAPI.getAll();
  historyList.innerHTML = '';
  if (entries.length === 0) {
    historyList.innerHTML = `<div class="downloads-empty">No history yet.</div>`;
    return;
  }
  for (const entry of entries) {
    const el = document.createElement('div');
    el.className = 'history-item';
    el.innerHTML = `
      <div class="history-title">${entry.title}</div>
      <div class="history-meta">
        <span class="history-url">${entry.url}</span>
        <span>${formatHistoryTime(entry.timestamp)}</span>
      </div>
    `;
    el.addEventListener('click', () => {
      const tab = getActiveTab();
      if (tab) tab.webview.loadURL(entry.url);
      menuPanel.classList.remove('open');
    });
    historyList.appendChild(el);
  }
}

clearHistoryBtn.addEventListener('click', () => {
  window.historyAPI.clear();
  refreshHistory();
});

clearBrowsingDataBtn.addEventListener('click', async () => {
  clearBrowsingStatusText.textContent = 'Clearing…';
  const result = await window.browsingAPI.clearData({
    cookies: clearCookiesCheck.checked,
    cache: clearCacheCheck.checked,
    siteData: clearSiteDataCheck.checked
  });
  clearBrowsingStatusText.textContent = result.ok
    ? 'Done.'
    : `Failed: ${result.error}`;
});

// ---- Themes section ----

const themeOptions = document.querySelectorAll('.theme-option');

function applyTheme(themeName) {
  document.body.classList.remove('theme-dark', 'theme-light', 'theme-midnight');
  document.body.classList.add(`theme-${themeName}`);
  themeOptions.forEach((el) => el.classList.toggle('selected', el.dataset.theme === themeName));
}

themeOptions.forEach((el) => {
  el.addEventListener('click', () => {
    const theme = el.dataset.theme;
    applyTheme(theme);
    window.settingsAPI.set({ theme });
  });
});

// ---- About section ----

async function refreshAbout() {
  const version = await window.appAPI.getVersion();
  aboutVersion.textContent = `Version ${version}`;
}

// ---------- Bookmarks bar + add-bookmark popover ----------

async function refreshBookmarksBar() {
  const { folders, bookmarks } = await window.bookmarksAPI.getAll();
  const barItems = bookmarks.filter((b) => !b.folderId);
  bookmarksBar.innerHTML = '';
  for (const b of barItems) {
    const chip = document.createElement('div');
    chip.className = 'bookmark-chip';
    chip.textContent = b.title;
    chip.title = b.url;
    chip.addEventListener('click', () => {
      const tab = getActiveTab();
      if (tab) tab.webview.loadURL(b.url);
    });
    bookmarksBar.appendChild(chip);
  }
  return { folders, bookmarks };
}

starBtn.addEventListener('click', async () => {
  const tab = getActiveTab();
  if (!tab || !tab.url || tab.url === 'about:blank') return;

  const { folders } = await window.bookmarksAPI.getAll();
  bookmarkFolderSelect.innerHTML = `<option value="">Bookmarks bar</option>` +
    folders.map((f) => `<option value="${f.id}">${f.name}</option>`).join('');
  bookmarkTitleInput.value = tab.title || tab.url;
  bookmarkPopover.hidden = false;
  bookmarkPopover.dataset.url = tab.url;
});

bookmarkCancelBtn.addEventListener('click', () => {
  bookmarkPopover.hidden = true;
});

bookmarkSaveBtn.addEventListener('click', async () => {
  const url = bookmarkPopover.dataset.url;
  const title = bookmarkTitleInput.value.trim() || url;
  const folderId = bookmarkFolderSelect.value || null;
  await window.bookmarksAPI.add({ title, url, folderId });
  bookmarkPopover.hidden = true;
  refreshBookmarksBar();
});

// ---------- Bookmarks tree (Menu > Bookmarks) ----------

async function refreshBookmarksTree() {
  const { folders, bookmarks } = await window.bookmarksAPI.getAll();
  bookmarksTree.innerHTML = '';

  const barItems = bookmarks.filter((b) => !b.folderId);
  bookmarksTree.appendChild(renderBookmarkGroup('Bookmarks bar', barItems, null));

  for (const folder of folders) {
    const items = bookmarks.filter((b) => b.folderId === folder.id);
    bookmarksTree.appendChild(renderBookmarkGroup(folder.name, items, folder.id));
  }

  if (folders.length === 0 && barItems.length === 0) {
    bookmarksTree.innerHTML = `<div class="downloads-empty">No bookmarks yet. Click the star next to the address bar to add one.</div>`;
  }
}

function renderBookmarkGroup(name, items, folderId) {
  const block = document.createElement('div');
  block.className = 'bookmark-folder-block';

  const titleRow = document.createElement('div');
  titleRow.className = 'bookmark-folder-title';
  titleRow.innerHTML = `<span>${name}</span>`;
  if (folderId) {
    const removeBtn = document.createElement('button');
    removeBtn.textContent = 'Delete folder';
    removeBtn.addEventListener('click', async () => {
      await window.bookmarksAPI.removeFolder(folderId);
      refreshBookmarksTree();
      refreshBookmarksBar();
    });
    titleRow.appendChild(removeBtn);
  }
  block.appendChild(titleRow);

  for (const b of items) {
    const row = document.createElement('div');
    row.className = 'bookmark-row';
    row.innerHTML = `<span class="bookmark-row-title">${b.title}</span><button class="bookmark-remove-btn" title="Remove">&times;</button>`;
    row.querySelector('.bookmark-row-title').addEventListener('click', () => {
      const tab = getActiveTab();
      if (tab) tab.webview.loadURL(b.url);
      menuPanel.classList.remove('open');
    });
    row.querySelector('.bookmark-remove-btn').addEventListener('click', async (e) => {
      e.stopPropagation();
      await window.bookmarksAPI.remove(b.id);
      refreshBookmarksTree();
      refreshBookmarksBar();
    });
    block.appendChild(row);
  }

  return block;
}

newFolderBtn.addEventListener('click', async () => {
  const name = window.prompt('Folder name:');
  if (!name) return;
  await window.bookmarksAPI.addFolder(name.trim());
  refreshBookmarksTree();
});

// ---------- Profile / sign-in / sync ----------

async function refreshProfile() {
  const session = await window.authAPI.getSession();
  if (session && session.user) {
    profileSignedOut.hidden = true;
    profileSignedIn.hidden = false;
    profileAvatar.src = session.user.picture || '';
    profileName.textContent = session.user.name || '';
    profileEmail.textContent = session.user.email || '';
    syncStatusText.textContent = '';
  } else {
    profileSignedOut.hidden = false;
    profileSignedIn.hidden = true;
    authErrorText.textContent = '';
  }
}

signInBtn.addEventListener('click', async () => {
  signInBtn.disabled = true;
  authErrorText.textContent = 'Opening Google sign-in in your browser…';
  const result = await window.authAPI.signIn();
  signInBtn.disabled = false;
  if (result.ok) {
    authErrorText.textContent = '';
    refreshProfile();
  } else {
    authErrorText.textContent = `Sign-in failed: ${result.error}`;
  }
});

signOutBtn.addEventListener('click', async () => {
  await window.authAPI.signOut();
  refreshProfile();
});

syncNowBtn.addEventListener('click', async () => {
  syncStatusText.textContent = 'Syncing…';
  const result = await window.syncAPI.now();
  if (result.ok) {
    syncStatusText.textContent = `Last synced ${new Date().toLocaleTimeString()}`;
    refreshBookmarksTree();
    refreshBookmarksBar();
  } else {
    syncStatusText.textContent = `Sync failed: ${result.error}`;
  }
});

// ---------- init ----------

window.settingsAPI.get().then((settings) => applyTheme(settings.theme || 'dark'));
refreshBookmarksBar();
createTab();
