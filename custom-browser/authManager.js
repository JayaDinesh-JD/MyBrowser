// authManager.js
// Handles "Sign in with Google" for a desktop app: opens the user's real
// browser to Google's consent screen, receives the redirect on a temporary
// local server, exchanges the code for a Google ID token (using PKCE - no
// client secret needed for a "Desktop app" OAuth client), then hands that
// ID token to our own backend, which verifies it and issues our own
// app session token used for syncing.

const crypto = require('crypto');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { shell } = require('electron');
const config = require('./appConfig');

function base64url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

class AuthManager {
  constructor(userDataPath) {
    this.tokenFile = path.join(userDataPath, 'auth.json');
    this.session = null; // { appToken, user: { email, name, picture } }
    this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.tokenFile)) {
        this.session = JSON.parse(fs.readFileSync(this.tokenFile, 'utf-8'));
      }
    } catch (err) {
      console.error('Failed to load auth.json', err);
    }
  }

  _save() {
    try {
      fs.writeFileSync(this.tokenFile, JSON.stringify(this.session, null, 2));
    } catch (err) {
      console.error('Failed to save auth.json', err);
    }
  }

  getSession() {
    return this.session;
  }

  signOut() {
    this.session = null;
    try { fs.unlinkSync(this.tokenFile); } catch (err) { /* nothing to remove */ }
  }

  signInWithGoogle() {
    const codeVerifier = base64url(crypto.randomBytes(32));
    const codeChallenge = base64url(crypto.createHash('sha256').update(codeVerifier).digest());
    const state = base64url(crypto.randomBytes(16));
    let port; // set once the loopback server is listening

    return new Promise((resolve, reject) => {
      const server = http.createServer(async (req, res) => {
        try {
          const reqUrl = new URL(req.url, 'http://127.0.0.1');
          if (reqUrl.pathname !== '/callback') {
            res.writeHead(404);
            res.end('Not found');
            return;
          }

          const returnedState = reqUrl.searchParams.get('state');
          const code = reqUrl.searchParams.get('code');
          const errorParam = reqUrl.searchParams.get('error');

          res.setHeader('Content-Type', 'text/html');

          if (errorParam || returnedState !== state || !code) {
            res.end('<html><body style="font-family:sans-serif">Sign-in failed or was cancelled. You can close this tab and return to MyBrowser.</body></html>');
            server.close();
            reject(new Error(errorParam || 'Sign-in was cancelled or the request was invalid.'));
            return;
          }

          res.end('<html><body style="font-family:sans-serif">Signed in! You can close this tab and return to MyBrowser.</body></html>');
          server.close();

          const redirectUri = `http://127.0.0.1:${port}/callback`;

          const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              client_id: config.GOOGLE_CLIENT_ID,
              code,
              code_verifier: codeVerifier,
              grant_type: 'authorization_code',
              redirect_uri: redirectUri
            })
          });
          const tokenJson = await tokenRes.json();

          if (!tokenJson.id_token) {
            reject(new Error('Google did not return an ID token: ' + JSON.stringify(tokenJson)));
            return;
          }

          const backendRes = await fetch(`${config.BACKEND_URL}/auth/google`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken: tokenJson.id_token })
          });
          const backendJson = await backendRes.json();

          if (!backendRes.ok) {
            reject(new Error(backendJson.error || `Backend sign-in failed (${backendRes.status})`));
            return;
          }

          this.session = { appToken: backendJson.token, user: backendJson.user };
          this._save();
          resolve(this.session);
        } catch (err) {
          reject(err);
        }
      });

      server.listen(0, '127.0.0.1', () => {
        port = server.address().port;
        const redirectUri = `http://127.0.0.1:${port}/callback`;
        const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
        authUrl.searchParams.set('client_id', config.GOOGLE_CLIENT_ID);
        authUrl.searchParams.set('redirect_uri', redirectUri);
        authUrl.searchParams.set('response_type', 'code');
        authUrl.searchParams.set('scope', 'openid email profile');
        authUrl.searchParams.set('code_challenge', codeChallenge);
        authUrl.searchParams.set('code_challenge_method', 'S256');
        authUrl.searchParams.set('state', state);
        authUrl.searchParams.set('prompt', 'select_account');
        shell.openExternal(authUrl.toString());
      });

      // Safety timeout so a forgotten browser tab doesn't leave a server
      // listening forever.
      setTimeout(() => {
        try { server.close(); } catch (err) { /* already closed */ }
      }, 5 * 60 * 1000);
    });
  }
}

module.exports = AuthManager;
