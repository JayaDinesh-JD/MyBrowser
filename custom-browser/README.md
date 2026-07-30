# MyBrowser

A Chromium-based desktop browser (built with Electron) featuring a tabbed
browsing UI and a download manager with a per-download **"Auto-resume"**
checkbox: tick it and that download will automatically keep retrying if it
fails or gets interrupted (network drop, server hiccup, etc). Downloads that
were still in progress when you last closed the app show up as "Incomplete"
next time you open it, with a manual **Resume** button.

## Requirements

- Windows 10/11
- [Node.js](https://nodejs.org) 18 or later (includes npm)

## 1. Install dependencies

Open a terminal (PowerShell or Command Prompt) in this folder and run:

```
npm install
```

This downloads Electron (which bundles Chromium) and electron-builder.

## 2. Run it

```
npm start
```

This launches the app in dev mode — no installer needed, just runs directly.

## 3. Build a Windows installer (.exe)

When you're ready to install it like a real app:

```
npm run dist
```

This produces a Windows installer under `dist/` (e.g.
`MyBrowser Setup 1.0.0.exe`) using NSIS. Running that installer puts a
shortcut in the Start Menu and on the Desktop, just like any other browser
you'd install.

> Replace `build/icon.ico` with your own icon before building if you want a
> custom app icon (256x256 `.ico` recommended).

## Bookmarks

Click the star (☆) next to the address bar to bookmark the current page —
you'll be asked for a name and whether to save it to the **Bookmarks bar**
(shown under the toolbar) or into a folder. Manage folders and see every
bookmark under ☰ Menu → **Bookmarks**.

## Profile & cross-device sync

☰ Menu → **Profile** lets you sign in with Google and sync your bookmarks
across devices. This needs a small backend server — see the separate
`custom-browser-backend` folder and its README for setup (Google Cloud
Console steps, running it locally, and deploying it so sync works from
more than one PC). Until that's set up, everything else in the app works
exactly the same without signing in.

## How the auto-resume checkbox works

- Every download you start appears in the **Downloads** panel (the down-arrow
  button in the toolbar).
- Each entry has an **Auto-resume** checkbox, unchecked by default.
- If you check it and that download later fails or gets interrupted (e.g.
  you lose Wi-Fi mid-download), the app automatically retries it — no need to
  click anything.
- If you leave it unchecked, an interrupted download just sits there and you
  click **Resume** yourself when you're ready.
- If the app is closed entirely while a download is still running, it's
  marked **Incomplete** the next time you open the app. Clicking **Resume**
  there uses a ranged HTTP request to continue writing to the existing
  partial file (this depends on the server supporting resumable downloads,
  which most direct file hosts do).

## Later: Microsoft Store

To publish to the Microsoft Store you'll eventually need to package this as
an **MSIX** instead of (or in addition to) the NSIS installer. electron-builder
supports an `appx`/`msix` target — when you're ready for that step, add:

```json
"win": { "target": ["nsis", "appx"] }
```

to the `build` section of `package.json`, and you'll need a Microsoft
Partner Center developer account to actually submit it. Happy to walk
through that when you get there — it involves some extra manifest fields
(publisher identity, app icons at several sizes) that are easiest to add
once the app itself is finished.

## Project structure

```
main.js            Electron main process: window, session, IPC
preload.js          Safe bridge exposing downloadsAPI to the UI
downloadManager.js  All download tracking, persistence, and resume logic
renderer/           The browser UI (tabs, address bar, downloads panel)
build/              Put your app icon here (icon.ico)
```
