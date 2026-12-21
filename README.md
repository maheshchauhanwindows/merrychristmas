# Northstar Noel

An interactive 3D Christmas greeting card experience with personalized shareable links, a winter village, and a private admin studio.

## Stack

- Vite + React + TypeScript
- Tailwind CSS v4
- Three.js
- Firebase Auth + Firestore
- Bun for dependency install

## Local development

```bash
bun install
bun run dev
```

The dev server runs at `http://127.0.0.1:3000`.

## Checks

```bash
bun run lint   # TypeScript type check
bun run test   # Unit tests
bun run build  # Production build into dist/
bun run preview
```

## Deploy with Netlify

`netlify.toml` is included. Connect the repository to Netlify and it will:

1. Run `bun install --frozen-lockfile`
2. Run `npm run build`
3. Publish `dist/`
4. Rewrite unknown paths to `index.html`, so `/card/<id>` and `/admin` work on refresh

No build environment variables are needed. The Firebase web config is in `firebase-applet-config.json`.

## Deploy to another static host

Build with `bun run build` and publish `dist/`. Add a catch-all rewrite to `/index.html` (200) so client-side routes work.

Note: the app references a few root-relative image paths (`/src/assets/...`, `/assets/...`). Deploy it at the domain root, not under a sub-path.

## Firebase

- Firestore security rules are in `firestore.rules`. Apply them to the Firebase project used by `firebase-applet-config.json`.
- The primary admin email is set in `src/lib/firebase.ts` (`PRIMARY_ADMIN_EMAIL`) and must match the email in `firestore.rules`.
- Demo card: `/card/demo-noel`. Admin studio: `/admin`.
