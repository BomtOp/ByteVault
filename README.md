# Byte Vault

The photo archive of Byte Club, the CSE media club at St. Martin's Engineering College, Hyderabad.

Create. Communicate.

## Where it stands

Working: the home page, the archive with search and filters, album pages with a photo viewer, unlocking for Instagram followers, the newsletter, and a team page for approving codes by hand.

Not built yet: managing the team on the site, analytics, the about page, and a form for photo removal (people message the club instead). Downloads have no daily limit.

Every picture of an event is one of the club's photographs. An album without a cover shows plain paper until the team picks one. Each refresh moves every album on to its next picture: the cover, then its previews. So choose previews that would also do as a cover, wide rather than tall. The two logos in `public/brand` are the club's and department's own artwork.

## How unlocking works

1. A visitor gets a one-time code and sends it to the club on Instagram.
2. With Instagram connected, the server confirms that the message came from Meta, matches the code and asks Meta whether the sender follows the club. Otherwise an admin reads the code in the club's messages, checks the follower list and approves it at `/team`.
3. The waiting page opens by itself. Access lasts 30 days on up to three devices.
4. With Instagram connected, the follow is checked again each week and an unfollow ends access. People approved by hand are not checked again before their 30 days are over.

With neither route set up, the site says that unlocking isn't open. Nothing is ever approved by default.

**Folders that are open to anyone with the link can still be opened by anyone who has it.** The site shows an album's Drive link only to people who have unlocked, but they can pass it on, so the lock only means something once the folders are closed. That needs the service account below: with it set, an album whose folder is still open can't be published.

## The newsletter

`/newsletter` shows the newest issue, and everyone can read it. Everything on it comes from the uploaded PDF and a few words typed at `/team/newsletter`, so a changed or new issue needs no new build:

1. In Canva, choose Share, Download, PDF Standard.
2. At `/team/newsletter`, open the issue (or add one) and pick the PDF. The browser turns it into pictures, reads its words for the search and uploads both. The site changes only when every page has arrived, and the version before stays one click away.
3. Chapters are typed one a line, as `page | title | note`. Each one's length decides how it moves: up to 3 pages fan out, up to 8 are dealt, and longer ones take turns as a sideways run, a turning magazine and a sliding wall.

The pictures are in the private storage bucket `newsletter`, which the migration makes. A replaced page can stay in shared caches for up to a day.

## Finding photos by face

At `/find`, someone who has unlocked takes a selfie and sees the photographs they are in, in one album or all of them.

- The selfie is read in their browser by two models in `public/faces` (about 70 MB, once). Only 512 numbers are sent; they are compared once and not kept.
- Faces in the albums are kept as numbers in `archive.faces`, without names. They go when the photograph goes.
- New photographs can't be found until someone in the team presses **Read faces** at `/team/albums/<album>` and keeps the page open while it works.
- A match is "sure" or "Is this you?". The two limits are in `find_face`, in `supabase/migrations/20270102150000_whole_vault_faces.sql`.
- To take a person out of the search, run `select archive.forget_face(<id>)` with the id of one of their rows in `archive.faces`.

## Run it

Needs Node 22 or newer. Without any settings the site runs with the club's album names and unlocking closed.

```sh
npm install
npm run dev        # http://localhost:3000
npm run db:local   # optional: a throwaway database with made-up albums; it prints the settings to use
```

## Set it up for real

All settings are server-side. Names and notes are in `.env.example`.

1. **Database.** Run the files in `supabase/migrations` on a Supabase project. `supabase/import.sql` is only for loading many albums by hand from open folders.
2. **Team.** Create each person in Supabase under Authentication, then add their id, name and role to `archive.team`. The site offers approval by hand once there is an admin.
3. **Google Drive.** In a Google Cloud project, turn on the Drive API, make a service account and create a JSON key for it. Set the whole key as `GOOGLE_SERVICE_ACCOUNT`, share each album folder with the account's email as a viewer, then set the folder's general access to Restricted.
4. **Albums.** At `/team/albums`, add an album, paste its folder link, read the photos, pick a cover and publish. Read the photos again whenever some are added.
5. **Instagram.** Connect the club's professional account to a Meta app through its "Unified login" setup (the older "Instagram login" works too), and set the four `INSTAGRAM_` values. Point the app's webhook at `/api/instagram` and subscribe to `messages`. Then press **Check the connection** at `/team`. Meta's pages disagree on whether messages from the public need App Review, so everyone else stays on approval by hand at first. Once an account with no role on the app gets through, set `INSTAGRAM_PUBLIC` to `yes`. The app's privacy policy is `/privacy` and its data deletion instructions are `/privacy/delete`.
6. **Daily job.** `vercel.json` calls `/api/daily` once a day. It renews Instagram's token, which otherwise ends after 60 days, and deletes old visitor details.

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
| `src/three` | The anime cast, their props, and the 3D scenes they appear in |
| `src/components/play` | Snap in the corner, the clapperboard, and the doodles that jump out when you tap |
| `src/components/doodles`, `src/lib/doodle.ts` | Hand-drawn marks |
| `src/components/motion`, `src/lib/motion.ts` | Springing headings and shared springs |
| `src/features` | Albums and unlocking: the rules, without pages |
| `src/server` | Server-only code: database, sessions, Instagram and Google Drive |
| `supabase` | The database, and the script that reads photo lists from Drive |
| `src/content` | Words and album names shown on the home page |
| `scripts` | `npm run crew` renders the cast's portraits in `public/crew` |

## The look

- **Colour does the talking.** Each section has its own bright paper, torn where it meets the next. Colours and gradients come from the Byte Club logo, letter by letter.
- **The cast is the signature.** Flat shading, ink lines and large eyes, like anime. The students hold the camera, crowned microphone and bulb from the logo. They are built from code in `src/three/toys.ts`, so there are no model files. Snap keeps you company in the corner.
- **One plaything per section.** It never covers a button or the words you came for.
- **Type:** Bagel Fat One for the name only, Figtree for reading, Covered By Your Grace for short asides.
- **Less motion:** nothing is held in place, doodles stay still, and each 3D scene draws a single picture. Without WebGL the cast appears as images. On a slow device the 3D draws less often, so the page keeps responding.

## This repository is public

Never commit keys, student photographs or Google Drive links. A test fails if a Drive link gets in.
