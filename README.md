# Byte Vault

The photo archive of Byte Club, the CSE media club at St. Martin's Engineering College, Hyderabad.

Create. Communicate.

## Where it stands

The site is built in five steps. **Step 1, the look and the home page, is here.** Not built yet: the archive and event pages, the admin area, Google Drive import and Instagram unlocking. The home page says that unlocking isn't open.

The event pictures are toy scenes, not photographs. The two logos in `public/brand` are the club's and department's own artwork.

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
| `src/components/home` | The home page sections, one file each |
| `src/three` | The crew (Bit, Snap, Mike, Watt), their props, and the 3D scenes they appear in |
| `src/components/play` | Snap in the corner, the clapperboard, and the doodles that jump out when you tap |
| `src/components/doodles`, `src/lib/doodle.ts` | Hand-drawn marks |
| `src/components/motion`, `src/lib/motion.ts` | Springing headings and shared springs |
| `src/content` | Words and album names shown on the home page |
| `scripts` | `npm run samples` acts out the stand-in pictures with the crew and saves them |

## The look

- **Colour does the talking.** Each section has its own bright paper, torn where it meets the next. Colours come from the Byte Club logo.
- **The crew is the signature.** They are built from code in `src/three/toys.ts`, so there are no model files. Snap keeps you company in the corner.
- **One plaything per section.** It never covers a button or the words you came for.
- **Type:** Bagel Fat One for the name only, Figtree for reading, Covered By Your Grace for short asides.
- **Less motion:** nothing is held in place, doodles stay still, and each 3D scene draws a single picture. Without WebGL the crew appears as images.

## This repository is public

Never commit keys, student photographs or Google Drive links. A test fails if a Drive link gets in.
