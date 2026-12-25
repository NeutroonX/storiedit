# Storied IT

Storied IT turns a Letterboxd diary into things you can post: story cards, short videos and a recap of your year in film. You type a username, pick a film, and design the card in the browser.

**[storiedit.vercel.app](https://storiedit.vercel.app)** (invite-only for now: leave an email and you get a code once you are let in)

![Six story cards for the same film, each in a different layout](.github/cards.webp)

<sub>One film in six of the layouts, drawn with placeholder art.</sub>

## Features

- 27 layouts, including a cassette, a cinema ticket, an instant photo and a receipt, in 9:16, 4:5, 1:1 and 16:9.
- An editor where every layer can be moved, resized, rotated, recoloured, reordered or hidden, with undo and redo.
- 11 photo looks, plus sliders for grain, blur, halftone, duotone and more.
- 14 poster designs and 17 backgrounds that the app draws itself.
- Export as PNG or as a six-second MP4.
- A yearly recap: hours, streaks, directors, genres and favourites, saved as slides or one video.
- Wrapped, from 25 December to 30 January: up to 22 animated slides about your year, made from your Letterboxd export ZIP, to share or save as pictures or one video.
- Installs like an app, and pages you have already opened still work offline.

## Architecture

Most of the work happens in the browser. The server fetches public film data, resizes artwork and looks after invites. It never renders the images or videos you export.

```mermaid
flowchart LR
  subgraph Browser
    UI[React pages] --> Scene[Layout functions]
    Scene --> Canvas[Canvas renderer]
    Worker[Web worker<br/>Rust / WebAssembly] --> Canvas
    UI <--> Local[(IndexedDB)]
  end
  subgraph Server[Next.js on Vercel]
    Proxy[Proxy<br/>invite check, rate limits] --> API[Route handlers]
  end
  UI --> Proxy
  API --> LB[Letterboxd]
  API --> Art[Artwork hosts]
  API --> DB[(Postgres on Supabase)]
  UI -- your own key --> TMDB[TMDB]
```

| Part | Built with |
| --- | --- |
| App | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| State | Zustand for the editor, TanStack Query for film data, IndexedDB for storage |
| Image engine | Rust compiled to WebAssembly with SIMD |
| Video | WebCodecs, written to MP4 with Mediabunny |
| Server | Route handlers on Node.js, sharp for artwork, Zod for input |
| Database | Postgres on Supabase |

## How it works

### 1. Reading a diary

`/api/diary/[user]` fetches the member's public RSS feed, parses the XML into typed entries and caches the result for a few minutes.

The feed only covers recent films. For a full history you can drop in the ZIP that Letterboxd exports. It is unzipped and parsed in the browser, and the file is never uploaded.

### 2. Finding artwork

`/api/film` reads the film's public page for its poster, stills, cast and runtime, then caches that for weeks. If you add a TMDB key, the browser asks TMDB directly for more pictures. The key is stored on your device and is never sent to this server.

Pictures load through `/api/img`, which resizes them to one of six sizes and returns WebP. This is needed because a canvas cannot export pixels from another site unless that site allows it. The route only accepts three known image hosts and does not follow redirects, so it cannot be used as an open proxy.

### 3. Building a card

A layout is a plain function. It takes a film and a canvas size and returns a list of layers: art, text, shapes and stars, each with a position. It draws nothing itself.

Your edits are stored separately, as offsets per layer. That is why undo is cheap, and why a layout can change without breaking the editor. To add a layout, write one function in `src/lib/card/templates` and register it in `index.ts`.

### 4. Processing the picture

Photo effects run in a 58 KB Rust module inside a web worker, so the page stays responsive while you drag a slider. Two parts of it are worth a look:

- **Blur** (`engine/src/blur.rs`) is three box blurs in a row, which look almost the same as a Gaussian. Each one keeps a running sum, so a large radius costs the same as a small one.
- **Colour picking** (`engine/src/palette.rs`) sorts pixels into 24 hue groups in the OKLCH colour space. Vivid pixels count for more, and near-black, near-white and grey ones are skipped. The strongest hues become the card's colours.

### 5. Drawing and exporting

One function, `paint()`, draws the preview, the PNG and every video frame, so the export matches what you saw on screen. For video it is called 30 times per second of footage with a time value, and the frames go to the browser's own encoder. Browsers without WebCodecs only offer PNG.

### 6. Sharing

A share link holds the whole card: the design is turned into JSON, compressed with deflate and encoded into the URL. Nothing is saved on the server. Opening a link runs the same steps backwards, with a fixed output buffer and a strict schema, because a link can be edited by anyone.

## Invites and security

The live site is behind an invite gate, and there are no passwords.

- Asking for an invite puts an email on a waiting list. A code is sent once the request is approved, or straight away if automatic sending is switched on.
- Codes are random and work once. The database stores only their SHA-256 hash.
- Every record carries a version tag, and a write only succeeds if the tag is unchanged. If two people enter the same code at the same moment, only one gets in.
- After that, the browser holds a signed, HTTP-only cookie. The proxy checks it before serving any page or data. Shared cards stay open to everyone.
- The proxy also limits requests per visitor, caps body sizes and rejects changes sent from other websites.
- A content security policy limits page connections to this site and TMDB.
- Database tables use row level security, and the public key has no access to them.

Rate limits are counted in memory by each server instance. They slow abuse down but do not replace a firewall.

## Data and privacy

Diaries, exports, photos and unfinished designs stay on your device.

The live site does record visits: IP address, approximate location, device, the Letterboxd username opened, pages, speed and errors. For people with their own invite, a visit is linked to that invite. IP addresses are erased after 7 days and visits after 90, by a scheduled job in the database. Bug reports and feature requests sent from the site are kept until the owner deletes them. Emails, keys and link contents are removed from error reports before they leave the browser. The [privacy page](https://storiedit.vercel.app/privacy) has the full list.

A copy you run yourself has no gate and records nothing until you configure it.

## Run it locally

```sh
git clone https://github.com/NeutroonX/storiedit.git
cd storiedit
npm install
npm run dev
```

You need Node.js 22.13 or newer. No environment variables are required. To turn on invites and visit records, run `db/setup.sql` in a Supabase project and fill in the values described in `.env.example`.

```sh
npm test                    # unit tests
npm run typecheck           # types
npm run lint                # lint
(cd engine && cargo test)   # image engine
```

The compiled engine is already in the repository. You only need Rust to change it, and `engine/build.sh` rebuilds it.

## Project layout

```text
engine/              Rust image engine
db/setup.sql         tables, access rules and the clean-up job
src/proxy.ts         runs before every page and API route
src/app/             pages and route handlers
src/components/      interface, grouped by page
src/lib/card/        layouts, renderer, export and share links
src/lib/engine/      web worker and the compiled engine
src/lib/film/        export parsing and diary statistics
src/lib/server/      Letterboxd, artwork, invites and database
src/lib/store/       editor state and device storage
tests/unit/          unit tests
```

## Licence

[MIT](LICENSE). Made by [gowthamX](https://letterboxd.com/gowthamx/).

Not affiliated with Letterboxd. This product uses the TMDB API but is not endorsed or certified by TMDB.
