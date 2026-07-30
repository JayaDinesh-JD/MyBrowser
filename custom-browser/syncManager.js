// syncManager.js
// Pushes the local bookmarks/folders to the backend, which merges them with
// whatever's stored for this account (from other devices) and returns the
// merged truth, which we then save locally.

const config = require('./appConfig');

class SyncManager {
  constructor(bookmarkManager, authManager) {
    this.bookmarkManager = bookmarkManager;
    this.authManager = authManager;
  }

  async syncNow() {
    const session = this.authManager.getSession();
    if (!session) throw new Error('Not signed in.');

    const local = this.bookmarkManager.getRaw();
    const res = await fetch(`${config.BACKEND_URL}/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.appToken}`
      },
      body: JSON.stringify(local)
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.error || `Sync failed (${res.status})`);
    }

    const merged = await res.json();
    this.bookmarkManager.replaceAll(merged);
    return merged;
  }
}

module.exports = SyncManager;
