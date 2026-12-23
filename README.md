# Storied IT

**Your film diary, worth framing.** Type a Letterboxd username and turn what you watched into posters, short videos and a year in film. No account needed.

**[Open the app →](https://storiedit.vercel.app)**

![Six story cards for the same film, each in a different layout](.github/cards.webp)

<sub>One film, six of the layouts, drawn with placeholder art.</sub>

## What it does

- **27 layouts.** A cassette, a cinema ticket, an instant photo, a clapperboard, a receipt, a film strip and more, each in 9:16, 4:5, 1:1 and 16:9.
- **A real editor.** Drag, resize, tilt, recolour, reorder or hide the layers. Add text and stamps. Undo and redo as you go.
- **A darkroom.** 11 looks, from Noir and Nitrate to Newsprint, with grain, halftone, duotone, blur and light all adjustable.
- **Artwork it draws itself.** 14 poster designs made from a film's own stills and colours, and 17 backgrounds that need no picture at all.
- **Cards that move.** Any card exports as a PNG or, where the browser can record, a six-second MP4.
- **Your year in film.** Hours, streaks, directors, genres, decades and favourites, as slides or a single video.
- **Installable, and still opens offline.** On true black, for OLED screens.

## The interesting parts

**The image lab is 57 KB of Rust.** Every look runs in a WebAssembly engine with SIMD, inside a web worker, so sliders stay smooth while it works through raw pixels.

**The blur costs the same at any size.** Three box blurs in a row look like a Gaussian, and a running sum makes a huge radius as cheap as a small one.

**Posters choose their own colours.** Each pixel votes for its hue, weighted by how vivid it is. Near-black and near-white do not get a vote. The winners tint the card and the room around it.

**A shared card has no database row.** The whole design is compressed into the link itself. Opening the link redraws the card from scratch.

**One renderer for everything.** The preview, the PNG and every video frame go through the same function, and a video settles into the still card.

**Your TMDB key never reaches the server.** It stays in your browser and goes only to TMDB, and a content security policy blocks pages from connecting to any other outside service.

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

**Diary.** The server reads the member's public Letterboxd RSS feed, turns the XML into typed entries and caches it for a few minutes. The feed only holds recent films, so a full history comes from the Letterboxd export ZIP, which is unpacked in the browser and never uploaded.

**Server.** Next.js App Router on Vercel, with no accounts and no stored TMDB keys. Input is validated, and requests are rate limited per client on each server instance.

| Route | Job |
| --- | --- |
| `/api/invite/join` | Adds an email to the waitlist |
| `/api/invite/redeem` | Uses up a code and unlocks the browser |
| `/api/telemetry` | Checks and saves visits and error reports |
| `/api/owner` | The waitlist and reports, for the owner only |
| `/api/owner/invites` | Approves or declines someone, or lets codes go out by themselves |
| `/api/owner/session` | The owner's sign-in and sign-out |
| `/api/diary/[user]` | RSS feed to JSON |
| `/api/film` | Film details and artwork, cached for weeks |
| `/api/search` | Exact-title film lookup |
| `/api/img` | Resizes artwork to WebP with sharp, from an allowlist of hosts |
| `/api/og` | Link preview images |

**Invites.** The site can run invite-only, without passwords or accounts. A visitor leaves an email and waits until the owner approves it, or gets a code at once when the owner has turned that on. The code is random and works once. Only a hash of the code is kept, and using it is a conditional write, so two people entering the same code at the same moment cannot both get in. The browser then holds a signed, HTTP-only cookie, which the proxy checks before any page or data. Cards shared by link stay open to everyone.

**Security.** The owner's page has its own sign-in: a signed, HTTP-only, same-site cookie that lasts half a day, is only sent to the owner's routes, and can be ended everywhere at once. Sign-ins and wrong codes are listed on the page. The proxy refuses changes that another site started, oversized requests and known probes, and limits each visitor, counting an IPv6 block as one. Every input goes through a schema, a strict content policy limits what a page may load, and the database answers only to the server.

**Cards.** A template turns a film into a list of layers, and one renderer paints them to a canvas. Adding a layout means writing one function in `src/lib/card/templates`.

**Data.** Diaries, exports, photos and designs stay in the browser. The waitlist keeps an email address and the dates its code was sent and used.

**Telemetry.** Optional, and off without a database. A visit is a random number held in memory, so nothing is stored on the device. It records the device, a rough location, pages, choices, speed and errors, with addresses, keys and emails removed from error text before it leaves the browser. IP addresses are erased after 7 days and visits after 90, by a job inside the database. None of it is sold or shared. The [privacy page](https://storiedit.vercel.app/privacy) lists it all in plain words.

## Run it

```sh
npm install
npm run dev
```

No environment variables are required. Set the ones in `.env.example` to turn on the invite gate and telemetry, after running `db/setup.sql` in a Supabase project. The compiled engine is included, so Rust is only needed to change it: `engine/build.sh`.

## Licence

[MIT](LICENSE) © 2026 [gowthamX](https://letterboxd.com/gowthamx/)

Not affiliated with Letterboxd or TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.
