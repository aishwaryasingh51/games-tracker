# 🎮 2026 AAA Game Release Tracker

A sleek, dark-themed static web app that tracks AAA video game releases across 2026. Browse upcoming titles by month, jump between views, and filter by your favourite platforms — all in a single file you can host anywhere.

**🌐 Live site → [https://aishwaryasingh51.github.io/games-tracker/](https://aishwaryasingh51.github.io/games-tracker/)**

---

## Features

- **List view (default)** — Games grouped by month, auto-scrolled to the current month on load
- **Calendar view** — Monthly calendar grid with games on their release day; unconfirmed releases shown in a window panel below
- **Confirmed & approximate dates** — Confirmed titles show an exact date; unconfirmed titles are placed in a labelled release window (Q1–Q4, Holiday, or TBA) at the end of the list
- **Platform filtering** — Toggle PC, PS5, Xbox Series X|S, and Switch 2 independently; any combination works
- **Live search** — Filter by title, genre, or developer as you type
- **Sort options** (list view) — Sort by Date, Title A–Z, or Platform
- **Month jump nav** — Sticky nav bar lets you jump to any month instantly
- **Platform colour coding**
  - 🔵 **PS5** — Blue
  - 🟢 **Xbox** — Green
  - 🔴 **Switch 2** — Red
  - ⚪ **PC** — Grey
- **Cover art with fallback** — External cover images load automatically; a coloured tile with initials shows if an image is unavailable
- **No build step** — Pure HTML, CSS, and vanilla JS; open `index.html` and go

---

## Platform colour legend

| Platform | Colour | Hex |
|---|---|---|
| PS5 | Blue | `#3d7fff` |
| Xbox Series X\|S | Green | `#19b84a` |
| Nintendo Switch 2 | Red | `#e4232a` |
| PC | Grey | `#8a9bb0` |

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

> **Cover image tip:** Steam CDN thumbnails work well for PC/multiplatform titles:
> `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/<APP_ID>/header.jpg`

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

Release dates in the games industry change frequently. The data in `games.js` was accurate as of June 2026 but may be out of date. Dates are community-maintained — feel free to submit a PR with corrections or new titles.

---

## Tech stack

| | |
|---|---|
| Markup | HTML5 |
| Styles | CSS3 (custom properties, grid, sticky positioning) |
| Logic | Vanilla JavaScript (ES6+, no dependencies) |
| Fonts | [Rajdhani](https://fonts.google.com/specimen/Rajdhani) + [DM Sans](https://fonts.google.com/specimen/DM+Sans) via Google Fonts |
| Hosting | GitHub Pages (static) |
