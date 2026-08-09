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
const pushPanelsCheck = document.getElementById('pushPanelsCheck');
const wallpaperPathText = document.getElementById('wallpaperPathText');
const chooseWallpaperBtn = document.getElementById('chooseWallpaperBtn');
const clearWallpaperBtn = document.getElementById('clearWallpaperBtn');
const openDevToolsBtn = document.getElementById('openDevToolsBtn');
const permissionBar = document.getElementById('permissionBar');
const permissionText = document.getElementById('permissionText');
const permissionAllowBtn = document.getElementById('permissionAllowBtn');
const permissionBlockBtn = document.getElementById('permissionBlockBtn');
const resetPermissionsBtn = document.getElementById('resetPermissionsBtn');
const privacyOverlay = document.getElementById('privacyOverlay');
const privacyAcceptBtn = document.getElementById('privacyAcceptBtn');
const privacyDeclineBtn = document.getElementById('privacyDeclineBtn');

let pushPanelsEnabled = false;
let cachedWallpaperPath = null;

const HOME_URL = 'https://www.google.com';

let tabs = [];
let activeTabId = null;
let tabCounter = 0;


/* =========================================================
   URL HELPERS
   ========================================================= */

function normalizeUrl(input) {
  const trimmed = input.trim();

  if (!trimmed) return HOME_URL;

  const looksLikeUrl =
    /^https?:\/\//i.test(trimmed) ||
    /^[a-z0-9-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed);

  if (looksLikeUrl) {
    return /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
  }

  return `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
}

function displayUrl(url) {
  if (!url) return '';
  return url.replace(/^https?:\/\//, '');
}

function toFileUrl(p) {
  return 'file:///' + p.replace(/\\/g, '/');
}


/* =========================================================
   NEW TAB
   ========================================================= */

function buildNewTabHtml() {
  const bgStyle = cachedWallpaperPath
    ? `background-image:url('${toFileUrl(cachedWallpaperPath)}');background-size:cover;background-position:center;background-repeat:no-repeat;`
    : `background:linear-gradient(160deg, ${mix(currentThemeColor || '#241b3d', '#000000', 0.15)}, ${mix(currentThemeColor || '#241b3d', '#000000', 0.5)});`;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        html,body {
          margin:0;
          width:100%;
          height:100%;
          ${bgStyle}
        }
      </style>
    </head>
    <body></body>
    </html>
  `;
}

function newTabDataUrl() {
  return 'data:text/html;charset=utf-8,' +
    encodeURIComponent(buildNewTabHtml());
}


/* =========================================================
   NETWORK ERROR PAGE
   ========================================================= */

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getNetworkErrorMessage(errorCode, errorDescription) {
  const messages = {
    '-2': 'The connection was interrupted.',
    '-3': 'The connection was aborted.',
    '-6': 'The website could not be reached.',
    '-7': 'The connection was refused.',
    '-105': 'The website address could not be found.',
    '-106': 'Your device appears to be offline.',
    '-109': 'The internet connection was lost.',
    '-118': 'The connection timed out.',
    '-130': 'The connection was interrupted.',
    '-138': 'The website is temporarily unavailable.',
    '-100': 'The connection could not be established.',
    '-101': 'The website could not be reached.',
    '-102': 'The connection was interrupted.',
    '-104': 'The connection was reset.'
  };

  return messages[String(errorCode)] ||
    errorDescription ||
    'The website could not be loaded.';
}

function showNetworkError(tab, errorCode, errorDescription, failedUrl) {
  if (!tab) return;

  const originalUrl =
    failedUrl ||
    tab.errorUrl ||
    tab.url ||
    '';

  if (!originalUrl || originalUrl.startsWith('data:')) {
    return;
  }

  tab.isErrorPage = true;
  tab.errorUrl = originalUrl;
  tab.url = originalUrl;

  if (tab.id === activeTabId) {
    addressInput.value = displayUrl(originalUrl);
  }

  const message = getNetworkErrorMessage(
    errorCode,
    errorDescription
  );

  const safeUrl = escapeHtml(originalUrl);
  const safeMessage = escapeHtml(message);

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Unable to connect</title>

      <style>
        * {
          box-sizing: border-box;
        }

        html,
        body {
          margin: 0;
          width: 100%;
          height: 100%;
          font-family: Inter, Arial, sans-serif;
          background: #f7f7f7;
          color: #202124;
        }

        body {
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .error-box {
          width: min(650px, 90%);
          text-align: center;
        }

        .icon {
          width: 80px;
          height: 80px;
          margin: 0 auto 22px;
          border-radius: 50%;
          background: #eeeeee;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 40px;
        }

        h1 {
          margin: 0 0 12px;
          font-size: 28px;
          font-weight: 600;
        }

        .message {
          margin: 0 auto 20px;
          color: #666;
          font-size: 16px;
          line-height: 1.6;
        }

        .url {
          width: 100%;
          padding: 13px 16px;
          margin: 20px 0;
          background: #e9e9e9;
          border-radius: 8px;
          color: #555;
          font-size: 13px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .hint {
          color: #777;
          font-size: 14px;
          line-height: 1.5;
        }

        a {
          display: inline-block;
          margin-top: 18px;
          padding: 11px 24px;
          border-radius: 8px;
          background: #4267e8;
          color: white;
          text-decoration: none;
          font-size: 14px;
          font-weight: 500;
        }

        a:hover {
          background: #3155c9;
        }
      </style>
    </head>

    <body>
      <div class="error-box">

        <div class="icon">🌐</div>

        <h1>Unable to connect</h1>

        <p class="message">${safeMessage}</p>

        <div class="url">${safeUrl}</div>

        <p class="hint">
          Check your internet connection and try again.
        </p>

        <a href="${safeUrl}">Try again</a>

      </div>
    </body>
    </html>
  `;

  const errorPage =
    'data:text/html;charset=utf-8,' +
    encodeURIComponent(html);

  tab.webview.loadURL(errorPage);
}


/* =========================================================
   TAB CREATION
   ========================================================= */

function createTab(url) {
  const id = `tab-${++tabCounter}`;
  const isNewTab = !url;
  const targetUrl = url || newTabDataUrl();

  const tabEl = document.createElement('div');
  tabEl.className = 'tab';
  tabEl.dataset.id = id;
  tabEl.innerHTML = `
    <span class="tab-title">New Tab</span>
    <span class="tab-close">&times;</span>
  `;

  tabEl.addEventListener('click', (e) => {
    if (e.target.classList.contains('tab-close')) {
      closeTab(id);
    } else {
      setActiveTab(id);
    }
  });

  tabstrip.appendChild(tabEl);

  const webview = document.createElement('webview');

  webview.setAttribute('src', targetUrl);
  webview.setAttribute('partition', 'persist:browsertabs');
  webview.setAttribute('allowpopups', '');

  webviewContainer.appendChild(webview);

  const tab = {
    id,
    webview,
    tabEl,
    title: 'New Tab',
    url: isNewTab ? '' : targetUrl,
    isNewTabPage: isNewTab,
    loadError: null
  };

  tabs.push(tab);

  // ------------------------------------------------------------
  // PAGE TITLE
  // ------------------------------------------------------------

  webview.addEventListener('page-title-updated', (e) => {
    if (tab.isNewTabPage || tab.loadError) return;

    tab.title = e.title || tab.url;

    tabEl.querySelector('.tab-title').textContent = tab.title;

    window.historyAPI.add({
      url: tab.url,
      title: tab.title
    });
  });

  // ------------------------------------------------------------
  // NORMAL NAVIGATION
  // ------------------------------------------------------------

  webview.addEventListener('did-navigate', (e) => {
    if (tab.isNewTabPage) return;

    tab.url = e.url;
    tab.loadError = null;

    if (tab.id === activeTabId && document.activeElement !== addressInput) {
      addressInput.value = displayUrl(e.url);
    }

    updateNavButtons();
  });

  // ------------------------------------------------------------
  // IN-PAGE NAVIGATION
  // ------------------------------------------------------------

  webview.addEventListener('did-navigate-in-page', (e) => {
    if (tab.isNewTabPage) return;

    tab.url = e.url;
    tab.loadError = null;

    if (tab.id === activeTabId && document.activeElement !== addressInput) {
      addressInput.value = displayUrl(e.url);
    }

    updateNavButtons();
  });

  // ------------------------------------------------------------
  // NEW WINDOW / NEW TAB
  // ------------------------------------------------------------

  webview.addEventListener('new-window', (e) => {
    createTab(e.url);
  });

  // ------------------------------------------------------------
  // LOAD ERROR
  // ------------------------------------------------------------

  webview.addEventListener('did-fail-load', (e) => {

    // Ignore aborted navigations.
    // Electron reports ERR_ABORTED when a page is replaced quickly.
    if (e.errorCode === -3) {
      return;
    }

    console.error(
      'WEBVIEW LOAD ERROR:',
      e.errorCode,
      e.errorDescription,
      e.validatedURL
    );

    tab.loadError = {
      code: e.errorCode,
      description: e.errorDescription,
      url: e.validatedURL || tab.url
    };

    showPageError(tab);
  });

  // ------------------------------------------------------------
  // SUCCESSFUL PAGE LOAD
  // ------------------------------------------------------------

  webview.addEventListener('did-finish-load', () => {
    tab.loadError = null;
  });

  setActiveTab(id);

  return tab;
}

function showPageError(tab) {
  if (!tab || !tab.webview) return;

  const error = tab.loadError;

  if (!error) return;

  const url = error.url || tab.url || '';

  const errorHtml = buildErrorPageHtml(
    error.code,
    error.description,
    url
  );

  tab.isNewTabPage = false;

  // Keep the failed URL in the address bar.
  tab.url = url;

  tab.webview.loadURL(
    'data:text/html;charset=utf-8,' +
    encodeURIComponent(errorHtml)
  );

  if (tab.id === activeTabId) {
    addressInput.value = displayUrl(url);
  }

  tab.tabEl.querySelector('.tab-title').textContent = 'Page failed to load';

  updateNavButtons();
}

function buildErrorPageHtml(errorCode, errorDescription, failedUrl) {
  const safeUrl = escapeHtml(failedUrl || '');
  const safeDescription = escapeHtml(errorDescription || 'Unknown error');

  return `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">

<style>

* {
  box-sizing: border-box;
}

html,
body {
  margin: 0;
  width: 100%;
  height: 100%;
}

body {
  font-family:
    Inter,
    -apple-system,
    BlinkMacSystemFont,
    "Segoe UI",
    sans-serif;

  background: #f5f5f5;
  color: #202124;

  display: flex;
  align-items: center;
  justify-content: center;
}

.error-card {
  width: min(650px, calc(100% - 40px));
  padding: 40px;

  background: white;

  border-radius: 16px;

  box-shadow:
    0 8px 30px rgba(0, 0, 0, 0.12);

  text-align: center;
}

.error-icon {
  width: 64px;
  height: 64px;

  margin: 0 auto 20px;

  border-radius: 50%;

  background: #f1f3f4;

  display: flex;
  align-items: center;
  justify-content: center;

  font-size: 30px;
}

h1 {
  margin: 0 0 10px;

  font-size: 24px;
  font-weight: 600;
}

.description {
  margin: 0 0 24px;

  color: #5f6368;

  line-height: 1.6;
}

.url {
  padding: 12px 14px;

  margin-bottom: 12px;

  border-radius: 8px;

  background: #f8f9fa;

  color: #5f6368;

  font-size: 13px;

  word-break: break-all;

  text-align: left;
}

.code {
  margin-bottom: 24px;

  color: #80868b;

  font-size: 13px;
}

.actions {
  display: flex;
  gap: 10px;

  justify-content: center;
}

button {
  border: 0;

  border-radius: 8px;

  padding: 10px 18px;

  font-size: 14px;

  cursor: pointer;

  background: #e8eaed;

  color: #202124;
}

button:hover {
  background: #dadce0;
}

.primary {
  background: #1a73e8;

  color: white;
}

.primary:hover {
  background: #1765cc;
}

</style>
</head>

<body>

<div class="error-card">

  <div class="error-icon">
    ⚠
  </div>

  <h1>Couldn't load this page</h1>

  <p class="description">
    ${safeDescription}
  </p>

  <div class="url">
    ${safeUrl}
  </div>

  <div class="code">
    Error code: ${errorCode}
  </div>

  <div class="actions">

    <button
      class="primary"
      onclick="location.reload()">
      Try again
    </button>

    <button
      onclick="history.back()">
      Go back
    </button>

  </div>

</div>

</body>
</html>
`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}


/* =========================================================
   ACTIVE TAB
   ========================================================= */

function setActiveTab(id) {
  activeTabId = id;

  for (const tab of tabs) {

    const isActive = tab.id === id;

    tab.tabEl.classList.toggle('active', isActive);
    tab.webview.classList.toggle('active', isActive);

    if (isActive) {

      if (tab.isNewTabPage) {
        addressInput.value = '';
      } else {
        addressInput.value =
          displayUrl(tab.url || tab.errorUrl || '');
      }
    }
  }

  updateNavButtons();
}


/* =========================================================
   CLOSE TAB
   ========================================================= */

function closeTab(id) {
  const idx = tabs.findIndex((t) => t.id === id);

  if (idx === -1) return;

  const [tab] = tabs.splice(idx, 1);

  tab.tabEl.remove();
  tab.webview.remove();

  // Closing the final tab closes the browser.
  if (tabs.length === 0) {
    window.appAPI.quit();
    return;
  }

  if (activeTabId === id) {
    const next =
      tabs[Math.max(0, idx - 1)];

    setActiveTab(next.id);
  }
}


/* =========================================================
   ACTIVE TAB HELPER
   ========================================================= */

function getActiveTab() {
  return tabs.find((t) => t.id === activeTabId);
}


/* =========================================================
   NAVIGATION BUTTONS
   ========================================================= */

function updateNavButtons() {
  const tab = getActiveTab();

  if (!tab) return;

  try {

    backBtn.disabled =
      !tab.webview.canGoBack();

    fwdBtn.disabled =
      !tab.webview.canGoForward();

  } catch (err) {
    // Webview may not be attached yet.
  }
}


/* =========================================================
   BASIC NAVIGATION
   ========================================================= */

newTabBtn.addEventListener('click', () => {
  createTab();
});


backBtn.addEventListener('click', () => {
  const tab = getActiveTab();

  if (!tab) return;

  try {
    tab.webview.goBack();
  } catch (err) {
    console.error(err);
  }
});


fwdBtn.addEventListener('click', () => {
  const tab = getActiveTab();

  if (!tab) return;

  try {
    tab.webview.goForward();
  } catch (err) {
    console.error(err);
  }
});


reloadBtn.addEventListener('click', () => {
  const tab = getActiveTab();

  if (!tab) return;

  // If the current tab is showing our error page,
  // retry the original website.
  if (tab.isErrorPage && tab.errorUrl) {

    tab.isErrorPage = false;

    tab.webview.loadURL(tab.errorUrl);

    return;
  }

  tab.webview.reload();
});


/* =========================================================
   ADDRESS BAR
   ========================================================= */

addressForm.addEventListener('submit', (e) => {
  e.preventDefault();

  const tab = getActiveTab();

  if (!tab) return;

  const target =
    normalizeUrl(addressInput.value);

  tab.isNewTabPage = false;
  tab.isErrorPage = false;
  tab.errorUrl = null;
  tab.url = target;

  tab.webview.loadURL(target);

  addressInput.blur();
});


addressInput.addEventListener('focus', () => {

  const tab = getActiveTab();

  if (
    tab &&
    !tab.isNewTabPage
  ) {
    addressInput.value =
      tab.url || tab.errorUrl || '';

    addressInput.value =
      displayUrl(addressInput.value);

  } else {
    addressInput.value = '';
  }

  addressInput.select();
});


addressInput.addEventListener('blur', () => {

  const tab = getActiveTab();

  addressInput.value =
    tab && !tab.isNewTabPage
      ? displayUrl(tab.url || tab.errorUrl)
      : '';
});


/* =========================================================
   DEVTOOLS SHORTCUT
   ========================================================= */

window.addEventListener('keydown', (e) => {

  const isDevToolsShortcut =
    e.key === 'F12' ||
    (
      e.ctrlKey &&
      e.shiftKey &&
      e.key.toLowerCase() === 'i'
    );

  if (isDevToolsShortcut) {

    e.preventDefault();

    getActiveTab()?.webview.toggleDevTools();
  }
});


/* =========================================================
   DOWNLOADS
   ========================================================= */

function updateContentPush() {

  const anyPanelOpen =
    downloadsPanel.classList.contains('open') ||
    menuPanel.classList.contains('open');

  webviewContainer.classList.toggle(
    'pushed',
    pushPanelsEnabled && anyPanelOpen
  );
}


downloadsBtn.addEventListener('click', () => {

  menuPanel.classList.remove('open');

  downloadsPanel.classList.toggle('open');

  updateContentPush();
});


closeDownloadsBtn.addEventListener('click', () => {

  downloadsPanel.classList.remove('open');

  updateContentPush();
});


function formatBytes(n) {

  if (!n || n <= 0) {
    return '0 B';
  }

  const units =
    ['B', 'KB', 'MB', 'GB'];

  let i = 0;

  while (
    n >= 1024 &&
    i < units.length - 1
  ) {
    n /= 1024;
    i++;
  }

  return `${n.toFixed(1)} ${units[i]}`;
}


function formatSpeed(bytesPerSec) {

  if (!bytesPerSec || bytesPerSec <= 0) {
    return '';
  }

  return `${formatBytes(bytesPerSec)}/s`;
}


function stateLabel(state) {

  switch (state) {

    case 'progressing':
      return 'Downloading…';

    case 'paused':
      return 'Paused';

    case 'completed':
      return 'Completed';

    case 'cancelled':
      return 'Cancelled';

    case 'interrupted':
      return 'Interrupted';

    case 'incomplete':
      return 'Incomplete (app was closed)';

    case 'failed':
      return 'Failed';

    default:
      return state;
  }
}


function renderDownloads(list) {

  downloadsList.innerHTML = '';

  const activeCount =
    list.filter(
      (d) =>
        d.state === 'progressing' ||
        d.state === 'interrupted'
    ).length;

  downloadsBadge.hidden =
    activeCount === 0;

  if (list.length === 0) {

    downloadsList.innerHTML =
      `<div class="downloads-empty">No downloads yet.</div>`;

    return;
  }

  for (const d of list) {

    const pct =
      d.totalBytes > 0
        ? Math.min(
            100,
            (d.receivedBytes / d.totalBytes) * 100
          )
        : 0;

    const canResumeAction =
      d.state === 'paused' ||
      d.state === 'interrupted' ||
      d.state === 'incomplete' ||
      d.state === 'failed';

    const canPause =
      d.state === 'progressing';

    const pctLabel =
      d.totalBytes > 0
        ? ` (${pct.toFixed(0)}%)`
        : '';

    const speedLabel =
      d.state === 'progressing' &&
      d.speed > 0
        ? ` · <span class="dl-speed">${formatSpeed(d.speed)}</span>`
        : '';

    const item =
      document.createElement('div');

    item.className =
      'download-item';

    item.innerHTML = `
      <div class="dl-name" title="${d.filename}">
        ${d.filename}
      </div>

      <div class="dl-meta">
        <span class="dl-state-${d.state}">
          ${stateLabel(d.state)}${pctLabel}
        </span>

        <span>
          ${formatBytes(d.receivedBytes)}
          ${d.totalBytes ? ' / ' + formatBytes(d.totalBytes) : ''}
          ${speedLabel}
        </span>
      </div>

      <div class="progress-track">
        <div
          class="progress-fill"
          style="width:${pct}%"
        ></div>
      </div>

      <div class="dl-actions">

        <label class="dl-autoresume">

          <input
            type="checkbox"
            data-action="autoresume"
            ${d.autoResume ? 'checked' : ''}
          />

          Auto-resume

        </label>

        <div class="dl-buttons">

          ${
            canPause
              ? `<button data-action="pause">Pause</button>`
              : ''
          }

          ${
            canResumeAction
              ? `<button data-action="resume">Resume</button>`
              : ''
          }

          <button data-action="folder">
            Show
          </button>

          <button data-action="remove">
            Remove
          </button>

        </div>

      </div>
    `;

    item
      .querySelector('[data-action="autoresume"]')
      .addEventListener('change', (e) => {

        window.downloadsAPI.toggleAutoResume(
          d.id,
          e.target.checked
        );
      });

    item
      .querySelector('[data-action="pause"]')
      ?.addEventListener('click', () => {
        window.downloadsAPI.pause(d.id);
      });

    item
      .querySelector('[data-action="resume"]')
      ?.addEventListener('click', () => {
        window.downloadsAPI.resume(d.id);
      });

    item
      .querySelector('[data-action="folder"]')
      .addEventListener('click', () => {
        window.downloadsAPI.openFolder(
          d.savePath
        );
      });

    item
      .querySelector('[data-action="remove"]')
      .addEventListener('click', () => {
        window.downloadsAPI.remove(d.id);
      });

    downloadsList.appendChild(item);
  }
}


window.downloadsAPI
  .getAll()
  .then(renderDownloads);

window.downloadsAPI
  .onUpdate(renderDownloads);


/* =========================================================
   MENU
   ========================================================= */

const menuTabs =
  document.querySelectorAll('.menu-tab');

const menuSections =
  document.querySelectorAll('.menu-section');


menuTabs.forEach((tabBtn) => {

  tabBtn.addEventListener('click', () => {

    menuTabs.forEach((t) =>
      t.classList.remove('active')
    );

    menuSections.forEach((s) =>
      s.classList.remove('active')
    );

    tabBtn.classList.add('active');

    document
      .getElementById(
        `section-${tabBtn.dataset.section}`
      )
      .classList.add('active');
  });
});


menuBtn.addEventListener('click', async () => {

  downloadsPanel.classList.remove('open');

  menuPanel.classList.toggle('open');

  updateContentPush();

  if (menuPanel.classList.contains('open')) {

    const settings =
      await window.settingsAPI.get();

    applySettingsToUI(settings);
    loadTheme(settings);
    refreshHistory();
    refreshBookmarksTree();
    refreshProfile();
    refreshAbout();
  }
});


closeMenuBtn.addEventListener('click', () => {

  menuPanel.classList.remove('open');

  updateContentPush();
});


/* =========================================================
   SETTINGS
   ========================================================= */

function applySettingsToUI(settings) {

  folderPathText.textContent =
    settings.defaultDownloadDir || '—';

  folderPathText.title =
    settings.defaultDownloadDir || '';

  askEachTimeCheck.checked =
    !!settings.askEachTime;

  autoResumeDefaultCheck.checked =
    !!settings.autoResumeDefault;

  pushPanelsEnabled =
    !!settings.pushPanels;

  pushPanelsCheck.checked =
    pushPanelsEnabled;

  cachedWallpaperPath =
    settings.wallpaperPath || null;

  wallpaperPathText.textContent =
    cachedWallpaperPath ||
    'No wallpaper set';

  wallpaperPathText.title =
    cachedWallpaperPath || '';
}


chooseFolderBtn.addEventListener('click', async () => {

  const dir =
    await window.settingsAPI.chooseFolder();

  if (dir) {
    folderPathText.textContent = dir;
  }
});


askEachTimeCheck.addEventListener('change', (e) => {

  window.settingsAPI.set({
    askEachTime: e.target.checked
  });
});


autoResumeDefaultCheck.addEventListener('change', (e) => {

  window.settingsAPI.set({
    autoResumeDefault: e.target.checked
  });
});


clearCompletedBtn.addEventListener('click', () => {

  window.downloadsAPI.clearCompleted();
});


pushPanelsCheck.addEventListener('change', (e) => {

  pushPanelsEnabled =
    e.target.checked;

  window.settingsAPI.set({
    pushPanels: pushPanelsEnabled
  });

  updateContentPush();
});


chooseWallpaperBtn.addEventListener('click', async () => {

  const filePath =
    await window.settingsAPI.chooseWallpaper();

  if (filePath) {

    cachedWallpaperPath =
      filePath;

    wallpaperPathText.textContent =
      filePath;

    wallpaperPathText.title =
      filePath;
  }
});


clearWallpaperBtn.addEventListener('click', async () => {

  await window.settingsAPI.clearWallpaper();

  cachedWallpaperPath = null;

  wallpaperPathText.textContent =
    'No wallpaper set';

  wallpaperPathText.title = '';
});


openDevToolsBtn.addEventListener('click', () => {

  getActiveTab()
    ?.webview
    .toggleDevTools();
});


resetPermissionsBtn.addEventListener('click', async () => {

  await window.permissionAPI.resetAll();
});


/* =========================================================
   SITE PERMISSIONS
   ========================================================= */

const PERMISSION_LABELS = {

  media:
    'use your camera and microphone',

  geolocation:
    'know your location',

  notifications:
    'send you notifications'
};

let permissionQueue = [];
let currentPermissionRequest = null;


function showNextPermissionPrompt() {

  if (
    currentPermissionRequest ||
    permissionQueue.length === 0
  ) {
    return;
  }

  currentPermissionRequest =
    permissionQueue.shift();

  const label =
    PERMISSION_LABELS[
      currentPermissionRequest.permission
    ] ||
    `use "${currentPermissionRequest.permission}"`;

  permissionText.textContent =
    `${currentPermissionRequest.origin} wants to ${label}`;

  permissionBar.hidden = false;
}


function respondToPermission(allow) {

  if (!currentPermissionRequest) {
    return;
  }

  window.permissionAPI.respond({
    ...currentPermissionRequest,
    allow,
    remember: true
  });

  currentPermissionRequest = null;

  permissionBar.hidden = true;

  showNextPermissionPrompt();
}


permissionAllowBtn.addEventListener(
  'click',
  () => respondToPermission(true)
);


permissionBlockBtn.addEventListener(
  'click',
  () => respondToPermission(false)
);


window.permissionAPI.onPrompt((data) => {

  permissionQueue.push(data);

  showNextPermissionPrompt();
});


/* =========================================================
   PRIVACY
   ========================================================= */

privacyAcceptBtn.addEventListener('click', () => {

  window.settingsAPI.set({
    privacyPolicyAccepted: true
  });

  privacyOverlay.hidden = true;
});


privacyDeclineBtn.addEventListener('click', () => {

  window.appAPI.quit();
});


/* =========================================================
   HISTORY
   ========================================================= */

function formatHistoryTime(ts) {

  const d = new Date(ts);

  return d.toLocaleString(
    undefined,
    {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }
  );
}


async function refreshHistory() {

  const entries =
    await window.historyAPI.getAll();

  historyList.innerHTML = '';

  if (entries.length === 0) {

    historyList.innerHTML =
      `<div class="downloads-empty">No history yet.</div>`;

    return;
  }

  for (const entry of entries) {

    const el =
      document.createElement('div');

    el.className =
      'history-item';

    el.innerHTML = `
      <div class="history-title">
        ${entry.title}
      </div>

      <div class="history-meta">

        <span class="history-url">
          ${entry.url}
        </span>

        <span>
          ${formatHistoryTime(entry.timestamp)}
        </span>

      </div>
    `;

    el.addEventListener('click', () => {

      const tab =
        getActiveTab();

      if (tab) {

        tab.isNewTabPage = false;
        tab.isErrorPage = false;
        tab.errorUrl = null;

        tab.webview.loadURL(
          entry.url
        );
      }

      menuPanel.classList.remove('open');
    });

    historyList.appendChild(el);
  }
}


clearHistoryBtn.addEventListener('click', () => {

  window.historyAPI.clear();

  refreshHistory();
});


clearBrowsingDataBtn.addEventListener(
  'click',
  async () => {

    clearBrowsingStatusText.textContent =
      'Clearing…';

    const result =
      await window.browsingAPI.clearData({
        cookies:
          clearCookiesCheck.checked,

        cache:
          clearCacheCheck.checked,

        siteData:
          clearSiteDataCheck.checked
      });

    clearBrowsingStatusText.textContent =
      result.ok
        ? 'Done.'
        : `Failed: ${result.error}`;
  }
);


/* =========================================================
   THEMES
   ========================================================= */

const modeDarkBtn =
  document.getElementById('modeDarkBtn');

const modeLightBtn =
  document.getElementById('modeLightBtn');

const themeSwatchRow =
  document.getElementById('themeSwatchRow');

const customColorInput =
  document.getElementById('customColorInput');


const DARK_PRESETS = [
  { name: 'Indigo', hex: '#241b3d' },
  { name: 'Maroon', hex: '#4a1620' },
  { name: 'Navy', hex: '#10203f' },
  { name: 'Forest Green', hex: '#123524' },
  { name: 'Dark Gray', hex: '#2b2d33' },
  { name: 'Plum', hex: '#3a1a3f' }
];


const LIGHT_PRESETS = [
  { name: 'Light Pink', hex: '#ffe0ea' },
  { name: 'Coral', hex: '#ffe1da' },
  { name: 'Mint', hex: '#e0f5e6' },
  { name: 'Sky Blue', hex: '#dff0ff' },
  { name: 'Cream', hex: '#faf3e3' },
  { name: 'Lavender', hex: '#ece2ff' }
];


let currentThemeMode = 'dark';
let currentThemeColor = '#241b3d';


function hexToRgb(hex) {

  const h =
    hex.replace('#', '');

  const full =
    h.length === 3
      ? h.split('').map(
          (c) => c + c
        ).join('')
      : h;

  const num =
    parseInt(full, 16);

  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}


function rgbToHex({ r, g, b }) {

  const clamp =
    (v) =>
      Math.max(
        0,
        Math.min(
          255,
          Math.round(v)
        )
      );

  return '#' +
    [r, g, b]
      .map(
        (v) =>
          clamp(v)
            .toString(16)
            .padStart(2, '0')
      )
      .join('');
}


function mix(hexA, hexB, weight) {

  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);

  return rgbToHex({

    r:
      a.r +
      (b.r - a.r) *
      weight,

    g:
      a.g +
      (b.g - a.g) *
      weight,

    b:
      a.b +
      (b.b - a.b) *
      weight
  });
}


function rgbToHsl({ r, g, b }) {

  r /= 255;
  g /= 255;
  b /= 255;

  const max =
    Math.max(r, g, b);

  const min =
    Math.min(r, g, b);

  let h;
  let s;

  let l =
    (max + min) / 2;

  if (max === min) {

    h = s = 0;

  } else {

    const d =
      max - min;

    s =
      l > 0.5
        ? d / (2 - max - min)
        : d / (max + min);

    switch (max) {

      case r:
        h =
          (g - b) / d +
          (g < b ? 6 : 0);
        break;

      case g:
        h =
          (b - r) / d + 2;
        break;

      default:
        h =
          (r - g) / d + 4;
    }

    h /= 6;
  }

  return { h, s, l };
}


function hslToRgb({ h, s, l }) {

  let r;
  let g;
  let b;

  if (s === 0) {

    r = g = b = l;

  } else {

    const hue2rgb =
      (p, q, t) => {

        if (t < 0) t += 1;
        if (t > 1) t -= 1;

        if (t < 1 / 6) {
          return p +
            (q - p) *
            6 *
            t;
        }

        if (t < 1 / 2) {
          return q;
        }

        if (t < 2 / 3) {
          return p +
            (q - p) *
            (2 / 3 - t) *
            6;
        }

        return p;
      };

    const q =
      l < 0.5
        ? l * (1 + s)
        : l + s - l * s;

    const p =
      2 * l - q;

    r =
      hue2rgb(
        p,
        q,
        h + 1 / 3
      );

    g =
      hue2rgb(
        p,
        q,
        h
      );

    b =
      hue2rgb(
        p,
        q,
        h - 1 / 3
      );
  }

  return {
    r: r * 255,
    g: g * 255,
    b: b * 255
  };
}


function accentFromSeed(hex) {

  const hsl =
    rgbToHsl(
      hexToRgb(hex)
    );

  return rgbToHex(
    hslToRgb({
      h: hsl.h,
      s: Math.max(
        hsl.s,
        0.55
      ),
      l: 0.62
    })
  );
}


function applyThemeVars(mode, seedHex) {

  const accent =
    accentFromSeed(seedHex);

  const accentHover =
    mix(
      accent,
      '#ffffff',
      0.15
    );

  const vars =
    mode === 'light'
      ? {

          '--bg-chrome':
            mix(
              seedHex,
              '#ffffff',
              0.35
            ),

          '--bg-chrome-2':
            mix(
              seedHex,
              '#ffffff',
              0.15
            ),

          '--bg-active-tab':
            mix(
              seedHex,
              '#ffffff',
              0.55
            ),

          '--bg-hover':
            mix(
              seedHex,
              '#000000',
              0.04
            ),

          '--text':
            mix(
              seedHex,
              '#000000',
              0.8
            ),

          '--text-dim':
            mix(
              seedHex,
              '#000000',
              0.45
            ),

          '--border':
            mix(
              seedHex,
              '#000000',
              0.1
            ),

          '--accent':
            accent,

          '--accent-hover':
            accentHover,

          '--accent-text':
            '#ffffff'
        }

      : {

          '--bg-chrome':
            mix(
              seedHex,
              '#000000',
              0.25
            ),

          '--bg-chrome-2':
            mix(
              seedHex,
              '#000000',
              0.05
            ),

          '--bg-active-tab':
            mix(
              seedHex,
              '#ffffff',
              0.1
            ),

          '--bg-hover':
            mix(
              seedHex,
              '#ffffff',
              0.2
            ),

          '--text':
            mix(
              seedHex,
              '#ffffff',
              0.9
            ),

          '--text-dim':
            mix(
              seedHex,
              '#ffffff',
              0.5
            ),

          '--border':
            mix(
              seedHex,
              '#ffffff',
              0.15
            ),

          '--accent':
            accent,

          '--accent-hover':
            accentHover,

          '--accent-text':
            '#ffffff'
        };

  for (
    const [k, v]
    of Object.entries(vars)
  ) {
    document.body.style.setProperty(
      k,
      v
    );
  }
}


function renderThemeSwatches() {

  const presets =
    currentThemeMode === 'light'
      ? LIGHT_PRESETS
      : DARK_PRESETS;

  themeSwatchRow.innerHTML = '';

  for (const preset of presets) {

    const wrap =
      document.createElement('div');

    const isSelected =
      preset.hex.toLowerCase() ===
      currentThemeColor.toLowerCase();

    wrap.innerHTML = `
      <div
        class="theme-swatch-circle${isSelected ? ' selected' : ''}"
        style="background:${preset.hex}"
        title="${preset.name}"
      >
        <span class="swatch-check">
          &#10003;
        </span>
      </div>

      <span class="swatch-label">
        ${preset.name}
      </span>
    `;

    wrap
      .querySelector('.theme-swatch-circle')
      .addEventListener(
        'click',
        () =>
          selectTheme(
            currentThemeMode,
            preset.hex
          )
      );

    themeSwatchRow.appendChild(wrap);
  }
}


function selectTheme(mode, hex) {

  currentThemeMode = mode;
  currentThemeColor = hex;

  applyThemeVars(
    mode,
    hex
  );

  renderThemeSwatches();

  customColorInput.value =
    hex;

  modeDarkBtn.classList.toggle(
    'active',
    mode === 'dark'
  );

  modeLightBtn.classList.toggle(
    'active',
    mode === 'light'
  );

  window.settingsAPI.set({
    themeMode: mode,
    themeColor: hex
  });
}


modeDarkBtn.addEventListener(
  'click',
  () =>
    selectTheme(
      'dark',
      DARK_PRESETS[0].hex
    )
);


modeLightBtn.addEventListener(
  'click',
  () =>
    selectTheme(
      'light',
      LIGHT_PRESETS[0].hex
    )
);


customColorInput.addEventListener(
  'input',
  (e) => {

    applyThemeVars(
      currentThemeMode,
      e.target.value
    );
  }
);


customColorInput.addEventListener(
  'change',
  (e) => {

    currentThemeColor =
      e.target.value;

    renderThemeSwatches();

    window.settingsAPI.set({
      themeMode:
        currentThemeMode,

      themeColor:
        currentThemeColor
    });
  }
);


function loadTheme(settings) {

  currentThemeMode =
    settings.themeMode || 'dark';

  currentThemeColor =
    settings.themeColor ||
    DARK_PRESETS[0].hex;

  applyThemeVars(
    currentThemeMode,
    currentThemeColor
  );

  renderThemeSwatches();

  customColorInput.value =
    currentThemeColor;

  modeDarkBtn.classList.toggle(
    'active',
    currentThemeMode === 'dark'
  );

  modeLightBtn.classList.toggle(
    'active',
    currentThemeMode === 'light'
  );
}


/* =========================================================
   ABOUT
   ========================================================= */

async function refreshAbout() {

  const version =
    await window.appAPI.getVersion();

  aboutVersion.textContent =
    `Version ${version}`;
}


/* =========================================================
   BOOKMARKS BAR
   ========================================================= */

async function refreshBookmarksBar() {

  const {
    folders,
    bookmarks
  } =
    await window.bookmarksAPI.getAll();

  const barItems =
    bookmarks.filter(
      (b) => !b.folderId
    );

  bookmarksBar.innerHTML = '';

  for (const b of barItems) {

    const chip =
      document.createElement('div');

    chip.className =
      'bookmark-chip';

    chip.textContent =
      b.title;

    chip.title =
      b.url;

    chip.addEventListener(
      'click',
      () => {

        const tab =
          getActiveTab();

        if (tab) {

          tab.isNewTabPage = false;
          tab.isErrorPage = false;
          tab.errorUrl = null;

          tab.webview.loadURL(
            b.url
          );
        }
      }
    );

    bookmarksBar.appendChild(chip);
  }

  return {
    folders,
    bookmarks
  };
}


starBtn.addEventListener(
  'click',
  async () => {

    const tab =
      getActiveTab();

    if (
      !tab ||
      tab.isNewTabPage ||
      !tab.url ||
      tab.isErrorPage
    ) {
      return;
    }

    const { folders } =
      await window.bookmarksAPI.getAll();

    bookmarkFolderSelect.innerHTML =
      `<option value="">Bookmarks bar</option>` +
      folders
        .map(
          (f) =>
            `<option value="${f.id}">${f.name}</option>`
        )
        .join('');

    bookmarkTitleInput.value =
      tab.title || tab.url;

    bookmarkPopover.hidden =
      false;

    bookmarkPopover.dataset.url =
      tab.url;
  }
);


bookmarkCancelBtn.addEventListener(
  'click',
  () => {
    bookmarkPopover.hidden = true;
  }
);


bookmarkSaveBtn.addEventListener(
  'click',
  async () => {

    const url =
      bookmarkPopover.dataset.url;

    const title =
      bookmarkTitleInput.value.trim() ||
      url;

    const folderId =
      bookmarkFolderSelect.value ||
      null;

    await window.bookmarksAPI.add({
      title,
      url,
      folderId
    });

    bookmarkPopover.hidden =
      true;

    refreshBookmarksBar();
  }
);


/* =========================================================
   BOOKMARKS TREE
   ========================================================= */

async function refreshBookmarksTree() {

  const {
    folders,
    bookmarks
  } =
    await window.bookmarksAPI.getAll();

  bookmarksTree.innerHTML = '';

  const barItems =
    bookmarks.filter(
      (b) => !b.folderId
    );

  bookmarksTree.appendChild(
    renderBookmarkGroup(
      'Bookmarks bar',
      barItems,
      null
    )
  );

  for (const folder of folders) {

    const items =
      bookmarks.filter(
        (b) =>
          b.folderId === folder.id
      );

    bookmarksTree.appendChild(
      renderBookmarkGroup(
        folder.name,
        items,
        folder.id
      )
    );
  }

  if (
    folders.length === 0 &&
    barItems.length === 0
  ) {

    bookmarksTree.innerHTML =
      `<div class="downloads-empty">
        No bookmarks yet. Click the star next to the address bar to add one.
      </div>`;
  }
}


function renderBookmarkGroup(
  name,
  items,
  folderId
) {

  const block =
    document.createElement('div');

  block.className =
    'bookmark-folder-block';

  const titleRow =
    document.createElement('div');

  titleRow.className =
    'bookmark-folder-title';

  titleRow.innerHTML =
    `<span>${name}</span>`;

  if (folderId) {

    const removeBtn =
      document.createElement('button');

    removeBtn.textContent =
      'Delete folder';

    removeBtn.addEventListener(
      'click',
      async () => {

        await window.bookmarksAPI
          .removeFolder(folderId);

        refreshBookmarksTree();
        refreshBookmarksBar();
      }
    );

    titleRow.appendChild(
      removeBtn
    );
  }

  block.appendChild(
    titleRow
  );

  for (const b of items) {

    const row =
      document.createElement('div');

    row.className =
      'bookmark-row';

    row.innerHTML = `
      <span class="bookmark-row-title">
        ${b.title}
      </span>

      <button
        class="bookmark-remove-btn"
        title="Remove"
      >
        &times;
      </button>
    `;

    row
      .querySelector('.bookmark-row-title')
      .addEventListener(
        'click',
        () => {

          const tab =
            getActiveTab();

          if (tab) {

            tab.isNewTabPage = false;
            tab.isErrorPage = false;
            tab.errorUrl = null;

            tab.webview.loadURL(
              b.url
            );
          }

          menuPanel.classList.remove(
            'open'
          );
        }
      );

    row
      .querySelector('.bookmark-remove-btn')
      .addEventListener(
        'click',
        async (e) => {

          e.stopPropagation();

          await window.bookmarksAPI
            .remove(b.id);

          refreshBookmarksTree();
          refreshBookmarksBar();
        }
      );

    block.appendChild(row);
  }

  return block;
}


newFolderBtn.addEventListener(
  'click',
  async () => {

    const name =
      window.prompt(
        'Folder name:'
      );

    if (!name) return;

    await window.bookmarksAPI
      .addFolder(name.trim());

    refreshBookmarksTree();
  }
);


/* =========================================================
   PROFILE / AUTH / SYNC
   ========================================================= */

async function refreshProfile() {

  const session =
    await window.authAPI.getSession();

  if (
    session &&
    session.user
  ) {

    profileSignedOut.hidden =
      true;

    profileSignedIn.hidden =
      false;

    profileAvatar.src =
      session.user.picture || '';

    profileName.textContent =
      session.user.name || '';

    profileEmail.textContent =
      session.user.email || '';

    syncStatusText.textContent =
      '';

  } else {

    profileSignedOut.hidden =
      false;

    profileSignedIn.hidden =
      true;

    authErrorText.textContent =
      '';
  }
}


signInBtn.addEventListener(
  'click',
  async () => {

    signInBtn.disabled = true;

    authErrorText.textContent =
      'Opening Google sign-in in your browser…';

    const result =
      await window.authAPI.signIn();

    signInBtn.disabled = false;

    if (result.ok) {

      authErrorText.textContent =
        '';

      refreshProfile();

    } else {

      authErrorText.textContent =
        `Sign-in failed: ${result.error}`;
    }
  }
);


signOutBtn.addEventListener(
  'click',
  async () => {

    await window.authAPI.signOut();

    refreshProfile();
  }
);


syncNowBtn.addEventListener(
  'click',
  async () => {

    syncStatusText.textContent =
      'Syncing…';

    const result =
      await window.syncAPI.now();

    if (result.ok) {

      syncStatusText.textContent =
        `Last synced ${new Date().toLocaleTimeString()}`;

      refreshBookmarksTree();
      refreshBookmarksBar();

    } else {

      syncStatusText.textContent =
        `Sync failed: ${result.error}`;
    }
  }
);


/* =========================================================
   INITIALIZATION
   ========================================================= */

(async () => {

  const settings =
    await window.settingsAPI.get();

  loadTheme(settings);

  pushPanelsEnabled =
    !!settings.pushPanels;

  cachedWallpaperPath =
    settings.wallpaperPath || null;

  if (!settings.privacyPolicyAccepted) {

    privacyOverlay.hidden =
      false;
  }

  refreshBookmarksBar();

  createTab();

})();


/* =========================================================
   CONTEXT MENU
   ========================================================= */

window.contextMenuAPI.onBack(() => {

  const tab =
    getActiveTab();

  if (
    tab &&
    tab.webview.canGoBack()
  ) {
    tab.webview.goBack();
  }
});


window.contextMenuAPI.onForward(() => {

  const tab =
    getActiveTab();

  if (
    tab &&
    tab.webview.canGoForward()
  ) {
    tab.webview.goForward();
  }
});


window.contextMenuAPI.onReload(() => {

  const tab =
    getActiveTab();

  if (!tab) return;

  if (
    tab.isErrorPage &&
    tab.errorUrl
  ) {

    tab.isErrorPage = false;

    tab.webview.loadURL(
      tab.errorUrl
    );

    return;
  }

  tab.webview.reload();
});


window.contextMenuAPI.onOpenLink((url) => {

  createTab(url);
});


window.contextMenuAPI.onCopyLink((url) => {

  navigator.clipboard.writeText(url);
});