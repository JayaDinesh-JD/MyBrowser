// bookmarkManager.js
// Stores bookmarks (each optionally in a folder, or on the bookmarks bar
// when folderId is null) and the folders shown in the Menu > Bookmarks tab.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

class BookmarkManager {
  constructor(userDataPath) {
    this.file = path.join(userDataPath, 'bookmarks.json');
    this.data = { folders: [], bookmarks: [] };
    this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.file)) {
        this.data = JSON.parse(fs.readFileSync(this.file, 'utf-8'));
      }
    } catch (err) {
      console.error('Failed to load bookmarks.json', err);
    }
  }

  _save() {
    try {
      fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2));
    } catch (err) {
      console.error('Failed to save bookmarks.json', err);
    }
  }

  getAll() {
    // What the UI should see - deleted items hidden.
    return {
      folders: this.data.folders.filter((f) => !f.deleted),
      bookmarks: this.data.bookmarks.filter((b) => !b.deleted)
    };
  }

  // Raw data including deletion tombstones - used only for syncing, so a
  // deletion on one device correctly propagates to other devices instead of
  // the item silently reappearing.
  getRaw() {
    return this.data;
  }

  addFolder(name) {
    const folder = { id: crypto.randomUUID(), name, updatedAt: Date.now(), deleted: false };
    this.data.folders.push(folder);
    this._save();
    return folder;
  }

  removeFolder(id) {
    const now = Date.now();
    const folder = this.data.folders.find((f) => f.id === id);
    if (folder) { folder.deleted = true; folder.updatedAt = now; }
    for (const b of this.data.bookmarks) {
      if (b.folderId === id) { b.deleted = true; b.updatedAt = now; }
    }
    this._save();
  }

  add({ title, url, folderId }) {
    const bookmark = {
      id: crypto.randomUUID(),
      title: title || url,
      url,
      folderId: folderId || null, // null = bookmarks bar
      updatedAt: Date.now(),
      deleted: false
    };
    this.data.bookmarks.push(bookmark);
    this._save();
    return bookmark;
  }

  remove(id) {
    const bookmark = this.data.bookmarks.find((b) => b.id === id);
    if (bookmark) {
      bookmark.deleted = true;
      bookmark.updatedAt = Date.now();
      this._save();
    }
  }

  // Used after a successful sync with the backend - replaces local data
  // with the merged truth returned by the server.
  replaceAll(data) {
    this.data = data;
    this._save();
  }
}

module.exports = BookmarkManager;
