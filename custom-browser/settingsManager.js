// settingsManager.js
// Small persisted settings store backing the "Options" panel.

const fs = require('fs');
const path = require('path');

class SettingsManager {
  constructor(userDataPath, defaultDownloadsDir) {
    this.file = path.join(userDataPath, 'settings.json');
    this.data = {
      defaultDownloadDir: defaultDownloadsDir,
      askEachTime: true,
      autoResumeDefault: false,
      themeMode: 'dark',
      themeColor: '#241b3d',
      pushPanels: false,
      wallpaperPath: null,
      privacyPolicyAccepted: false
    };
    this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.file)) {
        const raw = JSON.parse(fs.readFileSync(this.file, 'utf-8'));
        this.data = { ...this.data, ...raw };
      }
    } catch (err) {
      console.error('Failed to load settings.json', err);
    }
  }

  _save() {
    try {
      fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2));
    } catch (err) {
      console.error('Failed to save settings.json', err);
    }
  }

  get() {
    return this.data;
  }

  set(partial) {
    this.data = { ...this.data, ...partial };
    this._save();
    return this.data;
  }
}

module.exports = SettingsManager;
