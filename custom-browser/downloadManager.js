// downloadManager.js
// Handles all download tracking, the "auto-resume on failure/interruption"
// checkbox behavior, persistence to disk, and resuming downloads that were
// still incomplete the last time the app was closed.

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const { URL } = require('url');
const crypto = require('crypto');

class DownloadManager {
  constructor(userDataPath, settingsManager) {
    this.storeFile = path.join(userDataPath, 'downloads.json');
    this.downloadsDir = path.join(userDataPath, '..', 'MyBrowserDownloads'); // fallback dir if needed
    this.entries = new Map(); // id -> entry
    this.liveItems = new Map(); // id -> electron DownloadItem (only while app is running)
    this.mainWindow = null;
    this.settings = settingsManager;
    this._load();
  }

  // ---------- persistence ----------

  _load() {
    try {
      if (fs.existsSync(this.storeFile)) {
        const raw = JSON.parse(fs.readFileSync(this.storeFile, 'utf-8'));
        for (const entry of raw) {
          // Anything that was "progressing" when the app closed is now
          // stale/incomplete - mark it so the user can resume it manually.
          if (entry.state === 'progressing' || entry.state === 'paused') {
            entry.state = 'incomplete';
          }
          this.entries.set(entry.id, entry);
        }
      }
    } catch (err) {
      console.error('Failed to load downloads.json', err);
    }
  }

  _save() {
    try {
      const arr = Array.from(this.entries.values());
      fs.writeFileSync(this.storeFile, JSON.stringify(arr, null, 2));
    } catch (err) {
      console.error('Failed to save downloads.json', err);
    }
  }

  _notify() {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('downloads-updated', this.getAll());
    }
  }

  setMainWindow(win) {
    this.mainWindow = win;
  }

  getAll() {
    return Array.from(this.entries.values()).sort((a, b) => b.startedAt - a.startedAt);
  }

  // ---------- live Electron downloads ----------

  attachSession(sess) {
    sess.on('will-download', (event, item, webContents) => {
      const id = crypto.randomUUID();
      const opts = this.settings ? this.settings.get() : { askEachTime: true, autoResumeDefault: false };

      // Respect the Options panel: either always ask, or save straight into
      // the chosen default folder without prompting.
      if (!opts.askEachTime && opts.defaultDownloadDir) {
        try {
          item.setSavePath(path.join(opts.defaultDownloadDir, item.getFilename()));
        } catch (err) {
          console.error('setSavePath failed', err);
        }
      }

      const now = Date.now();
      const entry = {
        id,
        filename: item.getFilename(),
        url: item.getURL(),
        savePath: item.getSavePath() || null,
        totalBytes: item.getTotalBytes(),
        receivedBytes: 0,
        speed: 0, // bytes per second, computed live
        state: 'progressing',
        autoResume: !!(opts && opts.autoResumeDefault), // user can still flip this per-download
        startedAt: now,
        canResumeNative: false,
        _lastBytes: 0,
        _lastTime: now
      };
      this.entries.set(id, entry);
      this.liveItems.set(id, item);
      this._save();
      this._notify();

      item.on('updated', (e, state) => {
        const nowTs = Date.now();
        const newBytes = item.getReceivedBytes();
        const dt = (nowTs - entry._lastTime) / 1000;
        if (dt > 0.2) {
          entry.speed = Math.max(0, (newBytes - entry._lastBytes) / dt);
          entry._lastBytes = newBytes;
          entry._lastTime = nowTs;
        }
        entry.receivedBytes = newBytes;
        entry.totalBytes = item.getTotalBytes();
        entry.savePath = item.getSavePath();
        entry.canResumeNative = item.canResume();

        if (state === 'interrupted') {
          entry.state = 'interrupted';
          entry.speed = 0;
          if (entry.autoResume && item.canResume()) {
            // Small delay avoids hammering flaky connections instantly
            setTimeout(() => {
              try { item.resume(); entry.state = 'progressing'; this._notify(); }
              catch (err) { console.error('Resume failed', err); }
            }, 1500);
          }
        } else if (state === 'progressing') {
          entry.state = item.isPaused() ? 'paused' : 'progressing';
          if (item.isPaused()) entry.speed = 0;
        }
        this._save();
        this._notify();
      });

      item.once('done', (e, state) => {
        entry.receivedBytes = item.getReceivedBytes();
        entry.totalBytes = item.getTotalBytes();
        entry.savePath = item.getSavePath();
        entry.speed = 0;

        if (state === 'completed') {
          entry.state = 'completed';
        } else if (state === 'cancelled') {
          entry.state = 'cancelled';
        } else {
          // Terminal interruption - Electron gave up retrying.
          entry.state = 'interrupted';
          if (entry.autoResume && item.canResume()) {
            try { item.resume(); entry.state = 'progressing'; }
            catch (err) { entry.state = 'failed'; }
          }
        }
        this.liveItems.delete(id);
        this._save();
        this._notify();
      });
    });
  }

  // ---------- user actions from renderer ----------

  toggleAutoResume(id, value) {
    const entry = this.entries.get(id);
    if (!entry) return;
    entry.autoResume = !!value;
    this._save();
    this._notify();
  }

  pause(id) {
    const item = this.liveItems.get(id);
    if (item && !item.isPaused()) item.pause();
  }

  resume(id) {
    const item = this.liveItems.get(id);
    if (item && item.isPaused()) {
      item.resume();
      return;
    }
    // No live item (app was restarted) - do a manual ranged resume.
    this._manualResume(id);
  }

  cancel(id) {
    const item = this.liveItems.get(id);
    if (item) item.cancel();
    const entry = this.entries.get(id);
    if (entry) {
      entry.state = 'cancelled';
      this._save();
      this._notify();
    }
  }

  remove(id) {
    this.entries.delete(id);
    this.liveItems.delete(id);
    this._save();
    this._notify();
  }

  clearCompleted() {
    for (const [id, entry] of this.entries) {
      if (entry.state === 'completed' || entry.state === 'cancelled') {
        this.entries.delete(id);
      }
    }
    this._save();
    this._notify();
  }

  // Manual resume for downloads left "incomplete" from a previous app session.
  // Uses an HTTP Range request to continue writing to the existing partial file.
  _manualResume(id) {
    const entry = this.entries.get(id);
    if (!entry || !entry.savePath) return;

    let existingBytes = 0;
    try {
      existingBytes = fs.existsSync(entry.savePath) ? fs.statSync(entry.savePath).size : 0;
    } catch (err) {
      existingBytes = 0;
    }

    let urlObj;
    try {
      urlObj = new URL(entry.url);
    } catch (err) {
      entry.state = 'failed';
      this._save();
      this._notify();
      return;
    }

    const client = urlObj.protocol === 'http:' ? http : https;
    entry.state = 'progressing';
    this._save();
    this._notify();

    const req = client.get(entry.url, { headers: { Range: `bytes=${existingBytes}-` } }, (res) => {
      if (res.statusCode !== 206 && res.statusCode !== 200) {
        entry.state = 'failed';
        this._save();
        this._notify();
        res.resume();
        return;
      }

      const supportsRange = res.statusCode === 206;
      const writeStream = fs.createWriteStream(entry.savePath, { flags: supportsRange ? 'a' : 'w' });
      let received = supportsRange ? existingBytes : 0;
      let lastBytes = received;
      let lastTime = Date.now();

      res.on('data', (chunk) => {
        received += chunk.length;
        entry.receivedBytes = received;
        const nowTs = Date.now();
        const dt = (nowTs - lastTime) / 1000;
        if (dt > 0.2) {
          entry.speed = Math.max(0, (received - lastBytes) / dt);
          lastBytes = received;
          lastTime = nowTs;
          this._notify();
        }
      });

      res.pipe(writeStream);

      writeStream.on('finish', () => {
        entry.state = 'completed';
        entry.receivedBytes = received;
        entry.speed = 0;
        this._save();
        this._notify();
      });

      res.on('error', () => {
        entry.state = 'interrupted';
        entry.speed = 0;
        this._save();
        this._notify();
        if (entry.autoResume) setTimeout(() => this._manualResume(id), 1500);
      });
    });

    req.on('error', () => {
      entry.state = 'interrupted';
      this._save();
      this._notify();
      if (entry.autoResume) setTimeout(() => this._manualResume(id), 1500);
    });
  }
}

module.exports = DownloadManager;
