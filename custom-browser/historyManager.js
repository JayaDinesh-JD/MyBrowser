// historyManager.js
// Tracks visited pages for the History section of the menu.

const fs = require('fs');
const path = require('path');

const MAX_ENTRIES = 1000;

class HistoryManager {
  constructor(userDataPath) {
    this.file = path.join(userDataPath, 'history.json');
    this.entries = [];
    this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.file)) {
        this.entries = JSON.parse(fs.readFileSync(this.file, 'utf-8'));
      }
    } catch (err) {
      console.error('Failed to load history.json', err);
      this.entries = [];
    }
  }

  _save() {
    try {
      fs.writeFileSync(this.file, JSON.stringify(this.entries, null, 2));
    } catch (err) {
      console.error('Failed to save history.json', err);
    }
  }

  add({ url, title }) {
    if (!url || url.startsWith('about:') || url.startsWith('chrome:')) return;
    this.entries.unshift({ url, title: title || url, timestamp: Date.now() });
    if (this.entries.length > MAX_ENTRIES) this.entries.length = MAX_ENTRIES;
    this._save();
  }

  getAll() {
    return this.entries;
  }

  clear() {
    this.entries = [];
    this._save();
  }
}

module.exports = HistoryManager;
