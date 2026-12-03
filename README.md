# Clipboard Manager

A complete, installable clipboard management app that remembers everything you copy — locally first, with optional end-to-end cloud sync across devices.

## Features

- **Auto-capture** — clipboard changes are picked up automatically
- **Local-first storage** — everything is stored in IndexedDB on your device
- **Sync across devices** — items sync to the cloud (Firestore) when you're signed in, so your clipboard history follows you
- **Bookmarks** — flag items you care about
- **Tags** — organize and filter items
- **Realtime search** — find items instantly as you type
- **Always at your fingertips** — the newest item appears first; any item you interact with (bookmark, tag, edit) jumps to the top
- **PWA** — installable, with service worker and offline support

## How it works

- **Offline-first**: clipboard history lives in IndexedDB; cloud sync is merged with "newest wins" on the same item (timestamp comparison).
- **Cross-device sync**: when signed in, changes are pushed to Firestore and pulled back, so edits made on one device appear on another.
- **About** — an About panel in the app describes each feature.

## Development

```bash
npm install
npm run dev
```

For production build:

```bash
npm run build
```

The build outputs to `dist/` and works as a PWA (service worker included).

## Deployment (GitHub Pages)

The repo contains a GitHub Actions workflow (`.github/workflows/deploy.yml`) that, on every push to `main`, runs the build (with `PAGES_BASE_PATH=/clipboard-manager/`) and deploys `dist/` to GitHub Pages.

Live site: https://ronouk.github.io/clipboard-manager/

## Tech stack

- React 18 + TypeScript + Vite 6 + Tailwind CSS
- PWA via `vite-plugin-pwa` (service worker, manifest, offline support)
- Firebase (Firestore) for cloud sync
- IndexedDB via the `idb` library

## Notes

- Firebase web config keys are set in `vite.config.ts`.
- For local dev with HTTPS (needed for clipboard permission), generate a key/cert pair and place them as `key.pem` / `cert.pem` in the project root.
