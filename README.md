# Storied IT

Turn a Letterboxd diary into story cards, short videos and a year in film.

**Live:** [storiedit.vercel.app](https://storiedit.vercel.app)

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React pages] --> Card[Canvas card renderer]
    Card <--> Engine[Rust image engine<br/>WebAssembly in a worker]
    UI <--> Store[(IndexedDB and<br/>localStorage)]
  end
  subgraph Server
    API[Next.js route handlers]
  end
  UI --> API
  API --> LB[Letterboxd<br/>RSS and film pages]
  API --> Art[Artwork hosts]
  UI -- reader's own key --> TMDB[TMDB]
```

### Diary: RSS

`/api/diary/[user]` fetches the member's public Letterboxd RSS feed, parses the XML into typed entries (film, date, rating, rewatch, like, review) and caches the result for a few minutes. The feed only holds recent activity, so a full history comes from the Letterboxd export ZIP, which is unpacked in the browser and never uploaded.

### Server

Next.js App Router on Vercel. The server has no database, accounts or stored keys.

| Route | Job |
| --- | --- |
| `/api/diary/[user]` | RSS feed to JSON |
| `/api/film` | Film details and artwork, cached for weeks |
| `/api/search` | Exact-title film lookup |
| `/api/img` | Resizes artwork to WebP with sharp, from an allowlist of hosts |
| `/api/og` | Link preview images |

Input is validated, and requests are rate limited per client on each server instance.

### Image engine: Rust

`engine/` is a Rust crate compiled to WebAssembly with SIMD. It handles colour grading, duotone, grain, blur and palette extraction. It runs in a web worker on raw RGBA pixels, so the page stays responsive while a card is edited.

### Cards

A template turns a film into a list of layers, and one renderer paints those layers to a canvas. The preview, the PNG and the MP4 all use that renderer, so an export matches what is on screen. Video is encoded in the browser.

### Data and privacy

- Diaries, exports, photos and card designs stay in the browser.
- A share link carries the compressed card in its own address, so nothing is saved on the server.
- Each reader can add their own TMDB key for more artwork. It is stored in their browser and sent only to TMDB. A content security policy limits where pages can send data.
- A service worker keeps visited pages and artwork available offline.

## Run it

```sh
npm install
npm run dev
```

No environment variables are required. The compiled engine is included, so Rust is only needed to change it: `engine/build.sh`.

## Licence

[MIT](LICENSE) © 2026 [gowthamX](https://letterboxd.com/gowthamx/)

Not affiliated with Letterboxd or TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.
