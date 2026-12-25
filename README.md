# Byte Vault

The photo archive of Byte Club, the CSE media club at St. Martin's Engineering College, Hyderabad.

Create. Communicate.

## Where it stands

The site is built in five steps. **Step 1, the look and the home page, is here.** Not built yet: the archive and event pages, the admin area, Google Drive import and Instagram unlocking. The home page says that unlocking isn't open.

The event pictures are drawn stand-ins, not photographs. The two logos in `public/brand` are the club's and department's own artwork.

## Run it

Needs Node 22 or newer. Step 1 needs no keys or accounts.

```sh
npm install
npm run dev        # http://localhost:3000
```

## Check it

```sh
npm run lint
npm run typecheck
npm test                       # unit tests
npm run build && npm run e2e   # browser tests against the production build
```

The browser tests need Chromium once: `npx playwright install chromium`.

## Where things live

| Folder | What's in it |
|---|---|
| `src/app` | Pages, and `globals.css` with colours, type and every scene's styles |
| `src/components/home` | The home page scenes, one file each |
| `src/components/doodles`, `src/lib/doodle.ts` | Hand-drawn marks |
| `src/components/motion`, `src/lib/motion.ts` | Handwriting and shared springs |
| `src/content` | Words and album names shown on the home page |
| `scripts` | Python scripts that made the stand-in pictures and the handwriting |

## This repository is public

Never commit keys, student photographs or Google Drive links. A test fails if a Drive link gets in.
