// permissionManager.js
// Remembers per-origin decisions for privacy-sensitive permissions (camera/
// microphone, location, notifications) so the user isn't asked every visit -
// same behavior as a real browser's site permissions.

const fs = require('fs');
const path = require('path');

class PermissionManager {
  constructor(userDataPath) {
    this.file = path.join(userDataPath, 'permissions.json');
    this.data = {}; // key: "origin|permission" -> true/false
    this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.file)) {
        this.data = JSON.parse(fs.readFileSync(this.file, 'utf-8'));
      }
    } catch (err) {
      console.error('Failed to load permissions.json', err);
    }
  }

  _save() {
    try {
      fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2));
    } catch (err) {
      console.error('Failed to save permissions.json', err);
    }
  }

  _key(origin, permission) {
    return `${origin}|${permission}`;
  }

  get(origin, permission) {
    const v = this.data[this._key(origin, permission)];
    return typeof v === 'boolean' ? v : undefined;
  }

  set(origin, permission, allow) {
    this.data[this._key(origin, permission)] = allow;
    this._save();
  }

  resetAll() {
    this.data = {};
    this._save();
  }
}

module.exports = PermissionManager;
