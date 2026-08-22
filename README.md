# 🎮 2026 AAA Game Release Tracker

A sleek, dark-themed static web app that tracks AAA video game releases across 2026. Browse upcoming titles by month, jump between views, and filter by your favourite platforms — all in a single file you can host anywhere.

**🌐 Live site → [https://aishwaryasingh51.github.io/games-tracker/](https://aishwaryasingh51.github.io/games-tracker/)**

---

## Features

- **List view (default)** — Games grouped by month, auto-scrolled to the current month on load
- **Calendar view** — Large monthly grid showing each game's **cover art** on its release day; unconfirmed releases shown in a window panel below. Days with more than two releases expand in place via "+N more"
- **Confirmed & approximate dates** — Confirmed titles show an exact date; unconfirmed titles are placed in a labelled release window (Q1–Q4, Holiday, or TBA) at the end of the list
- **Platform filtering** — Toggle PC, PS5, Xbox Series X|S, and Switch 2 independently; any combination works
- **Released filter** — Games whose confirmed date has passed are badged **Out now** and dimmed; the `Released` toggle hides them entirely
- **Live search** — Filter by title, genre, developer, or publisher as you type; a search with no hits shows a single result panel with a reset button rather than an empty month list
- **Responsive layout** — Two card columns on wide screens (keeps line length readable), one on narrow; the release date sits beside the cover art
- **Sort options** (list view) — Sort by Date, Title A–Z, or Platform
- **Month jump nav** — Sticky nav bar lets you jump to any month instantly
- **Platform colour coding**
  - 🔵 **PS5** — Blue
  - 🟢 **Xbox** — Green
  - 🔴 **Switch 2** — Red
  - ⚪ **PC** — Grey
- **Cover art with fallback** — External cover images load automatically; a coloured tile with initials shows if an image is unavailable
- **Shareable URLs** — View, filters, search, sort, and calendar month are stored in the query string, so any state can be linked and survives a reload
- **Keyboard and screen-reader support** — A skip link, visible focus rings throughout, calendar tiles as focusable buttons with tooltips on focus (Escape dismisses), debounced live-region result counts, WCAG AA contrast on all text, and `prefers-reduced-motion` honoured
- **Installable** — Add to Home Screen on iOS/Android for a standalone, full-screen app. On iPhone this also fixes the status bar: in plain Safari `env(safe-area-inset-*)` reports `0` and scrolled content shows behind the status bar (Wikipedia behaves the same), but a standalone launch reports real insets and the header sits cleanly below the notch
- **No build step** — Pure HTML, CSS, and vanilla JS; open `index.html` and go

> **What counts as released:** only a title with a **confirmed past date**. An approximate window such as `Q3 2026` can't tell us whether a game shipped, so windowed titles are never badged.

---

## URL parameters

Every control writes its state to the query string (defaults are omitted, so an untouched session has a clean URL).

| Param | Values | Meaning |
|---|---|---|
| `view` | `calendar` | Open in calendar view (list is the default) |
| `p` | e.g. `PC,PS5` | Active platform filters |
| `q` | any text | Search query |
| `sort` | `title` \| `platform` | Sort mode (`date` is the default) |
| `m` | `0`–`11` | Calendar month, 0-indexed |
| `rel` | `0` | Hide already-released games |

Example: `?view=calendar&p=PS5,Switch2&m=8&rel=0`

Opening a URL that carries any state skips the usual auto-scroll to the current month — a shared link is treated as an explicit position.

---

## Platform colour legend

| Platform | Colour | Hex |
|---|---|---|
| PS5 | Blue | `#3d7fff` |
| Xbox Series X\|S | Green | `#19b84a` |
| Nintendo Switch 2 | Red | `#e4232a` |
| PC | Grey | `#8a9bb0` |

Colours are defined once, in `styles.css`. `app.js` reads them from the CSS custom properties at startup so the JS-drawn fallback tiles can't drift out of sync with the chips.

The table above is the platform identity colour, used for borders and fallback tiles. Chip **label text** uses slightly lighter variants (`--ps-text`, `--sw-text`) because the brand blue and red fall below WCAG AA contrast when set on a tint of themselves.

---

## How to add or edit games

All game data lives in **`games.js`**. Open the file and add entries to the `GAMES` array.

### Game object schema

```js
{
  title: "Game Title",          // string — display name
  developer: "Studio Name",     // string
  publisher: "Publisher Name",  // string
  genre: "Action RPG",          // string — shown as a chip
  description: "One-line blurb about the game.",
  cover: "https://example.com/cover.jpg",  // external image URL (or "" for initials fallback)
  platforms: ["PS5", "PC"],     // array — any combination of: "PC", "PS5", "Xbox", "Switch2"

  // Use EITHER date (confirmed) OR window (approximate) — not both:
  date: "2026-07-15",           // ISO date string — confirmed release
  window: "Q3 2026",            // approximate window — one of the values below
}
```

The tracker's year is derived from the data — `DATA_YEAR` is the earliest year in `GAMES`, and the window list, page title, and calendar all follow from it. Swapping in a new season's `games.js` is enough to move the site to another year.

### Allowed `window` values (in chronological order)

| Value | When to use |
|---|---|
| `"Q1 2026"` | January – March |
| `"Q2 2026"` | April – June |
| `"Q3 2026"` | July – September |
| `"Q4 2026"` | October – December |
| `"Holiday 2026"` | November – December (holiday window) |
| `"2026 TBA"` | Announced for 2026 but no quarter confirmed |

### Platform key reference

| Key | Renders as |
|---|---|
| `"PC"` | PC |
| `"PS5"` | PS5 |
| `"Xbox"` | Xbox Series X\|S |
| `"Switch2"` | Switch 2 |

### Cover art

Covers should be **portrait** (roughly 2:3 to 3:4) — the calendar renders them as 3:4 tiles, and a landscape banner gets cropped to about a third of its width. Three helpers are available:

| Helper | Source | When |
|---|---|---|
| `IGDB("co9m57")` | IGDB `t_cover_big` | Default. Most entries use this. |
| `XBOX("apps.30729.…")` | Microsoft Store poster art | Best fallback — official 2:3 key art, CDN-resized to ~50KB |
| `STEAM(1716740)` | Steam `library_600x900` | Older Steam apps only (see below) |

`STEAM()` only resolves for **older** apps. Steam now serves newer titles from a content-hash path (`.../apps/<id>/<hash>/header.jpg`) that exposes no portrait asset, so reach for `XBOX()` when adding a recent release.

To find an Xbox poster id:

```bash
# 1. get the product id
curl -s "https://www.microsoft.com/msstoreapiprod/api/autosuggest?market=en-us&sources=DCatAll-Products&query=GAME+NAME"
# 2. pull its images and pick the portrait "Poster"
curl -s "https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=PRODUCT_ID&market=US&languages=en-us&MS-CV=x"
```

Leaving `cover: ""` is fine — the card falls back to a coloured tile with the title's initials.

---

## Keeping the data honest

`games.js` is hand-maintained, and the August 2026 audit showed how far that drifts — seven of thirty-eight entries were for games that had already shipped or had slipped out of the year entirely.

`scripts/check-releases.js` compares every entry against [IGDB](https://www.igdb.com/) (the same database the cover images come from) and prints a diff. **It never writes to `games.js`** — you decide what to act on.

```bash
node scripts/check-releases.js
```

### Setup

IGDB authenticates through Twitch. Create an app at [dev.twitch.tv/console/apps](https://dev.twitch.tv/console/apps), then put the credentials in a `.env` file at the repo root (already gitignored):

```
TWITCH_CLIENT_ID=your_client_id
TWITCH_CLIENT_SECRET=your_client_secret
```

Optionally add a [SteamGridDB key](https://www.steamgriddb.com/profile/preferences/api) to enable the last cover-art tier:

```
SGDB_API_KEY=your_key
```

Exported shell variables work too. The script needs Node 18+ and has no npm dependencies.

### Cover-art audit

The same run also checks every cover. Each image is fetched far enough to read its dimensions, and anything **missing, broken, or not portrait** gets a replacement suggested from three tiers in order:

| Tier | Source | Notes |
|---|---|---|
| 1 | IGDB | Free — the image id rides along on the search already being made |
| 2 | Microsoft Store | Official 2:3 poster art, no key required |
| 3 | SteamGridDB | **Community art**, clearly labelled; skipped without `SGDB_API_KEY` |

The SteamGridDB tier is a genuine last resort, and its suggestions are labelled `(COMMUNITY art, not official)`. Its grids API has **no `official` style** — the enum is `alternate`, `blurred`, `white_logo`, `material`, `no_logo`. Only the *logos* endpoint offers `official`, and a logo is a transparent wordmark rather than box art. So publisher artwork simply cannot be requested from that API, and the tier is positioned last so it can never displace an official cover.

Suggestions come out paste-ready:

```
Nioh 3 2026-02-06
  CHECK    cover does not load (404) — IGDB has 264x352: IGDB("cobf3x")
```

Pass `--no-covers` to skip this pass.

### What it reports

| Level | Meaning |
|---|---|
| `CHANGED` | The date moved, or an approximate window now has a confirmed date, or a window has elapsed with nothing confirmed. Exits `1`. |
| `CHECK` | No IGDB match — usually a title-spelling difference to resolve by hand. |
| `NOTE` | IGDB lists a platform release we don't track. |

Entries whose date has simply passed are **not** flagged by default — the tracker keeps the year's back catalogue on purpose. Use `--stale` to list them anyway.

### Options

| Flag | Effect |
|---|---|
| `--json` | Machine-readable output, for CI |
| `--only "Nioh 3"` | Check a single title |
| `--stale` | Also list entries whose date has passed |
| `--no-covers` | Skip the cover-art audit |

Exit codes: `0` clean, `1` something changed, `2` a setup or credentials problem.

### Tests

The comparison logic has tests that need no network and no credentials:

```bash
node scripts/check-releases.test.js
```

---

## Icons

`icon.svg` is the source for the PWA icons. Regenerate after editing it:

```bash
for n in 180 192 512; do rsvg-convert -w $n -h $n icon.svg -o icons/icon-$n.png; done
```

Artwork sits inside the centre 80% so it survives maskable cropping on Android.

---

## Running locally

No build step or server required for basic use — just open the file:

```bash
# Option 1: open directly in browser
open index.html

# Option 2: serve locally (mirrors GitHub Pages behaviour)
python -m http.server 8080
# then visit http://localhost:8080
```

---

## Deploying to GitHub Pages

1. Push this repo to GitHub.
2. Go to **Settings → Pages**.
3. Under **Source**, select **Deploy from a branch**.
4. Choose your main branch and **/ (root)** folder, then click **Save**.
5. GitHub will give you a URL like `https://your-username.github.io/your-repo-name/` — update the live link at the top of this README.

---

## Data accuracy disclaimer

Release dates in the games industry change frequently. The data in `games.js` was re-audited on **21 August 2026**.

That audit removed seven entries that were not 2026 releases at all: *Mafia: The Old Country*, *Dying Light: The Beast*, *Hollow Knight: Silksong*, *The Outer Worlds 2*, *Mario Kart World* and *Donkey Kong Bananza* all shipped during 2025, and *Fable* has slipped to 23 February 2027. *EA Sports FC 27* moved from an approximate Q3 window to its confirmed 25 September date, and *Code Vein II*, *Starfield* (PS5) and *Final Fantasy VII Rebirth* (Xbox / Switch 2) were added.

A further sixteen entries were spot-checked against publisher announcements and the Game Informer 2026 schedule and confirmed correct (including *Death Stranding 2* PC, *Dune: Awakening* console, *Palworld* 1.0, *Grounded 2* PS5, *Hades II* console and *Star Fox*). The remaining handful were carried over from the June 2026 data and were **not** individually re-checked.

Dates are community-maintained — feel free to submit a PR with corrections or new titles. Malformed rows (bad platform key, impossible date, unrecognised `window` value) are dropped at load with a console warning rather than breaking the page.

---

## Tech stack

| | |
|---|---|
| Markup | HTML5 |
| Styles | CSS3 (custom properties, grid, sticky positioning) |
| Logic | Vanilla JavaScript (ES6+, no dependencies) |
| Fonts | [Rajdhani](https://fonts.google.com/specimen/Rajdhani) + [DM Sans](https://fonts.google.com/specimen/DM+Sans) via Google Fonts |
| Hosting | GitHub Pages (static) |
