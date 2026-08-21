// =============================================================
// 2026 AAA GAME RELEASE TRACKER — Data File
// Last updated: 21 August 2026. Sources: Game Informer 2026 schedule,
// GamesRadar, VGC, Wikipedia, Nintendo/Bethesda/Bandai Namco/EA
// announcements, official Steam store pages.
//
// Aug 2026 audit removed seven entries that were not 2026 releases
// (Mafia: The Old Country, Dying Light: The Beast, Hollow Knight:
// Silksong, The Outer Worlds 2, Mario Kart World and Donkey Kong
// Bananza all shipped in 2025; Fable slipped to 23 Feb 2027).
// Cover images: IGDB CDN (images.igdb.com) — image IDs sourced
// via the IGDB API (Twitch auth). URL pattern:
//   https://images.igdb.com/igdb/image/upload/t_cover_big/{id}.jpg
// =============================================================
// Platform keys: "PC" | "PS5" | "Xbox" | "Switch2"
// Date fields:
//   date: "YYYY-MM-DD"   → confirmed release date
//   window: string       → unconfirmed, one of:
//     "Q1 2026" | "Q2 2026" | "Q3 2026" | "Q4 2026" | "Holiday 2026" | "2026 TBA"
// =============================================================

const PLATFORMS = {
  PC:      { label: "PC",              short: "PC",   color: "#8a9bb0", bg: "#8a9bb022", border: "#8a9bb055" },
  PS5:     { label: "PS5",             short: "PS5",  color: "#3d7fff", bg: "#3d7fff22", border: "#3d7fff66" },
  Xbox:    { label: "Xbox Series X|S", short: "Xbox", color: "#19b84a", bg: "#19b84a22", border: "#19b84a66" },
  Switch2: { label: "Switch 2",        short: "NSW2", color: "#e4232a", bg: "#e4232a22", border: "#e4232a66" },
};

const IGDB = id => `https://images.igdb.com/igdb/image/upload/t_cover_big/${id}.jpg`;

// Steam's portrait library art (600x900) matches IGDB's aspect closely enough
// to sit alongside it. Used where no IGDB image id was sourced.
// NOTE: only works for older apps. Steam now serves newer titles from a
// content-hash path (.../apps/<id>/<hash>/header.jpg) with no portrait asset,
// so reach for XBOX() rather than STEAM() when adding a recent release.
const STEAM = id => `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/library_600x900.jpg`;

// Microsoft Store poster art — official 2:3 portrait key art, resized by the
// CDN so we pull ~50KB instead of the full 1440x2160 original. The id is the
// image identifier from the Xbox display catalog.
const XBOX = id => `https://store-images.s-microsoft.com/image/${id}?q=90&w=300&h=450&format=jpg`;

// PlayStation Store hub art. Square (1:1) rather than portrait, so it crops a
// little top and bottom in the 3:4 tiles — used only for PS5/PC titles that
// have no Xbox listing and therefore no poster art.
const PSN = id => `https://image.api.playstation.com/vulcan/ap/rnd/${id}.png?w=440&thumb=false`;

const GAMES = [

  // ── JANUARY ──────────────────────────────────────────────────
  {
    title: "Final Fantasy VII Remake Intergrade",
    developer: "Square Enix",
    publisher: "Square Enix",
    genre: "Action RPG",
    description: "The acclaimed FFVII Remake — including the Yuffie DLC episode — arrives on Nintendo Switch 2 and Xbox Series X|S.",
    cover: IGDB("cob9hh"),
    platforms: ["Switch2", "Xbox"],
    date: "2026-01-22",
  },
  {
    title: "2XKO",
    developer: "Riot Games",
    publisher: "Riot Games",
    genre: "Fighting",
    description: "Riot Games' tag-team fighting game featuring League of Legends champions launches in full on all platforms — free to play.",
    cover: IGDB("coc7pp"),
    platforms: ["PC", "PS5", "Xbox"],
    date: "2026-01-20",
  },

  {
    title: "Code Vein II",
    developer: "Bandai Namco Studios",
    publisher: "Bandai Namco Entertainment",
    genre: "Action RPG",
    description: "The vampiric soulslike returns — a time-spanning quest to undo a cursed future, with revamped combat and co-op Revenant partners.",
    cover: XBOX("apps.30729.14350424901161973.5550f7fe-c823-432d-8ed6-b393a2b4f8d3.f8d9390d-4c6a-4bfd-b5a2-536d2cc97f5b"),
    platforms: ["PC", "PS5", "Xbox"],
    date: "2026-01-30",
  },

  // ── FEBRUARY ─────────────────────────────────────────────────
  {
    title: "Dragon Quest VII Reimagined",
    developer: "Square Enix / Heartbeat",
    publisher: "Square Enix",
    genre: "RPG",
    description: "A ground-up remake of the classic 2000 JRPG — rebuilt with modern visuals, voice acting, and quality-of-life improvements.",
    cover: IGDB("cobkan"),
    platforms: ["PC", "PS5", "Xbox", "Switch2"],
    date: "2026-02-05",
  },
  {
    title: "Nioh 3",
    developer: "Team Ninja",
    publisher: "Koei Tecmo",
    genre: "Action RPG",
    description: "Team Ninja's punishing soulslike returns — a new protagonist with dual Samurai/Ninja combat styles battles yokai across a supernatural feudal Japan.",
    cover: IGDB("cobf3x"),
    platforms: ["PC", "PS5"],
    date: "2026-02-06",
  },
  {
    title: "Resident Evil: Requiem",
    developer: "Capcom",
    publisher: "Capcom",
    genre: "Survival Horror",
    description: "The ninth mainline Resident Evil — a new protagonist faces a terrifying new bioweapon threat, with the RE Engine pushed to its absolute limit.",
    cover: IGDB("cobmj0"),
    platforms: ["PC", "PS5", "Xbox"],
    date: "2026-02-27",
  },
  {
    title: "Avowed",
    developer: "Obsidian Entertainment",
    publisher: "Xbox Game Studios",
    genre: "Action RPG",
    description: "Obsidian's acclaimed first-person RPG set in the Pillars of Eternity world finally lands on PS5 — a rich, choice-driven adventure in the Living Lands.",
    cover: IGDB("co7nbb"),
    platforms: ["PS5"],
    date: "2026-02-17",
  },

  // ── MARCH ────────────────────────────────────────────────────
  {
    title: "Marathon",
    developer: "Bungie",
    publisher: "Bungie / Sony Interactive Entertainment",
    genre: "Extraction Shooter",
    description: "Bungie's reimagined sci-fi universe as a tense PvP extraction shooter — infiltrate the colony of Tau Ceti IV, loot relics, and escape alive.",
    cover: IGDB("coc5yb"),
    platforms: ["PC", "PS5", "Xbox"],
    date: "2026-03-05",
  },
  {
    title: "Monster Hunter Stories 3: Twisted Reflection",
    developer: "Capcom",
    publisher: "Capcom",
    genre: "RPG",
    description: "The monster-riding RPG returns with a warped, twisted world where Monsties and their Riders must fight to restore reality.",
    cover: IGDB("coaxze"),
    platforms: ["PC", "PS5", "Xbox", "Switch2"],
    date: "2026-03-13",
  },
  {
    title: "Crimson Desert",
    developer: "Pearl Abyss",
    publisher: "Pearl Abyss",
    genre: "Action Adventure",
    description: "A massive open-world action epic — mercenary Kliff leads his Greymane faction through stunning landscapes and brutal, dynamic combat.",
    cover: IGDB("coaqai"),
    platforms: ["PC", "PS5", "Xbox"],
    date: "2026-03-19",
  },
  {
    title: "Death Stranding 2: On the Beach",
    developer: "Kojima Productions",
    publisher: "Sony Interactive Entertainment / 505 Games",
    genre: "Action Adventure",
    description: "Hideo Kojima's strand sequel arrives on PC — Sam Porter Bridges faces the Beach and new connections across a rebuilt world on the brink.",
    cover: IGDB("co9ipx"),
    platforms: ["PC"],
    date: "2026-03-19",
  },

  // ── APRIL ────────────────────────────────────────────────────
  {
    title: "Hades II",
    developer: "Supergiant Games",
    publisher: "Supergiant Games",
    genre: "Roguelite",
    description: "Supergiant's critically acclaimed roguelite sequel hits its full 1.0 console release — play as Melinoë descending into the Underworld in relentless style.",
    cover: IGDB("coaknx"),
    platforms: ["PS5", "Xbox"],
    date: "2026-04-14",
  },
  {
    title: "Pragmata",
    developer: "Capcom",
    publisher: "Capcom",
    genre: "Action Adventure",
    description: "A haunting sci-fi adventure on a near-future moon — an astronaut named Hugh and android Diana uncover the dark secret behind a colony gone silent.",
    cover: IGDB("cobxnx"),
    platforms: ["PC", "PS5", "Xbox", "Switch2"],
    date: "2026-04-17",
  },

  {
    title: "Starfield",
    developer: "Bethesda Game Studios",
    publisher: "Bethesda Softworks",
    genre: "Action RPG",
    description: "Bethesda's spacefaring RPG finally reaches PlayStation 5, bundling every major update released since launch.",
    cover: STEAM(1716740),
    platforms: ["PS5"],
    date: "2026-04-07",
  },

  // ── MAY ──────────────────────────────────────────────────────
  {
    title: "Forza Horizon 6",
    developer: "Playground Games",
    publisher: "Xbox Game Studios",
    genre: "Racing",
    description: "The Horizon Festival arrives in Japan — sweeping mountain passes, cherry blossom circuits, neon city streets, and hundreds of cars in the series' most beautiful setting.",
    cover: IGDB("cobc5n"),
    platforms: ["PC", "Xbox"],
    date: "2026-05-19",
  },

  // ── JUNE ─────────────────────────────────────────────────────
  {
    title: "EA Sports UFC 6",
    developer: "EA Vancouver",
    publisher: "EA Sports",
    genre: "Sports / Fighting",
    description: "Step into the Octagon in the most realistic UFC simulation yet, with revamped striking, clinch, and ground mechanics and an expanded career mode.",
    cover: IGDB("coc447"),
    platforms: ["PS5", "Xbox"],
    date: "2026-06-19",
  },
  {
    title: "Star Fox",
    developer: "Nintendo EPD",
    publisher: "Nintendo",
    genre: "Rail Shooter / Action",
    description: "Fox McCloud takes flight in a brand-new adventure built for Switch 2 — on-rails dogfighting, a sprawling Lylat System, and the whole team on comms.",
    cover: IGDB("co9vaa"),
    platforms: ["Switch2"],
    date: "2026-06-25",
  },

  {
    title: "Final Fantasy VII Rebirth",
    developer: "Square Enix",
    publisher: "Square Enix",
    genre: "Action RPG",
    description: "The second chapter of the FFVII Remake trilogy expands to Xbox Series X|S and Nintendo Switch 2.",
    cover: STEAM(2909400),
    platforms: ["Xbox", "Switch2"],
    date: "2026-06-03",
  },

  // ── JULY ─────────────────────────────────────────────────────
  {
    title: "Assassin's Creed Black Flag: Resynced",
    developer: "Ubisoft Singapore",
    publisher: "Ubisoft",
    genre: "Action Adventure",
    description: "A full rebuild of the beloved pirate classic — Edward Kenway sails the Caribbean rebuilt from the hull up in Ubisoft's latest Anvil Engine.",
    cover: IGDB("cobyue"),
    platforms: ["PC", "PS5", "Xbox"],
    date: "2026-07-09",
  },
  {
    title: "Palworld",
    developer: "Pocketpair",
    publisher: "Pocketpair",
    genre: "Survival / Crafting",
    description: "Pocketpair's creature-catching survival phenomenon exits Early Access with a massive v1.0 launch — new Pals, story content, and a fully rebuilt world.",
    cover: IGDB("co7n02"),
    platforms: ["PC", "Xbox", "PS5"],
    date: "2026-07-10",
  },
  {
    title: "Halo: Campaign Evolved",
    developer: "343 Industries",
    publisher: "Xbox Game Studios",
    genre: "First-Person Shooter",
    description: "A complete remake of the original Halo — rebuilt in Unreal Engine 5 with new prequel missions, re-recorded audio, and modern gameplay for a new generation.",
    cover: IGDB("coaqxe"),
    platforms: ["PC", "Xbox", "PS5"],
    date: "2026-07-28",
  },

  // ── AUGUST ───────────────────────────────────────────────────
  {
    title: "MARVEL Tōkon: Fighting Souls",
    developer: "Arc System Works",
    publisher: "Sony Interactive Entertainment",
    genre: "Fighting",
    description: "Arc System Works brings its hand-drawn fighting pedigree to the Marvel roster — 4v4 tag battles built for both newcomers and the FGC.",
    cover: PSN("202606/0407/ace9ff730b9916b1c491de681758cdbbdcdce172e0f36147"),
    platforms: ["PC", "PS5"],
    date: "2026-08-06",
  },
  {
    title: "Grounded 2",
    developer: "Obsidian Entertainment",
    publisher: "Xbox Game Studios",
    genre: "Survival / Co-op",
    description: "The backyard survival sequel dives below the surface — the massive Into the Abyss update opens the pond and marks the full PS5 launch.",
    cover: IGDB("co9xwo"),
    platforms: ["PC", "Xbox", "PS5"],
    date: "2026-08-11",
  },
  {
    title: "Metal Gear Solid: Master Collection Vol. 2",
    developer: "Konami",
    publisher: "Konami",
    genre: "Stealth Action",
    description: "MGS4: Guns of the Patriots and Peace Walker HD arrive on modern platforms — Snake's later saga remastered and re-released for the next generation.",
    cover: IGDB("cobtal"),
    platforms: ["PC", "PS5", "Xbox", "Switch2"],
    date: "2026-08-27",
  },

  {
    title: "Star Wars: Zero Company",
    developer: "Bit Reactor",
    publisher: "Electronic Arts",
    genre: "Turn-Based Tactics",
    description: "Squad-level tactics set in the closing days of the Clone Wars — assemble a band of specialists and take on a galaxy-spanning threat.",
    cover: XBOX("apps.40582.14062784469244943.1a8e55a9-6289-4e25-997f-fd26677ab09e.fcdea337-cee7-4a2a-824d-25e3f1623df3"),
    platforms: ["PC", "PS5", "Xbox"],
    date: "2026-08-27",
  },
  {
    title: "Resonance: A Plague Tale Legacy",
    developer: "Asobo Studio",
    publisher: "Focus Entertainment",
    genre: "Action Adventure",
    description: "Asobo returns to the plague-stricken world of Amicia and Hugo with a new chapter in the Plague Tale saga.",
    cover: XBOX("apps.3115.14332070469741251.b219f2ed-9161-4e36-815d-0a90a76aae89.664db98d-75c1-4f0b-9368-8fe70012133a"),
    platforms: ["PC", "PS5", "Xbox"],
    date: "2026-08-27",
  },

  // ── SEPTEMBER ────────────────────────────────────────────────
  {
    title: "The Blood of Dawnwalker",
    developer: "Rebel Wolves",
    publisher: "Bandai Namco Entertainment",
    genre: "Action RPG",
    description: "From ex-Witcher 3 leads: a 14th-century Europe ravaged by the Black Death, where a young man caught between human and vampire has one night-and-day cycle to save his family.",
    cover: XBOX("apps.4722.13850661213403676.bb0ee117-405c-4096-8f09-bc2a21929a0e.49160aec-2c04-4213-a4a8-c12dc5b450b4"),
    platforms: ["PC", "PS5", "Xbox"],
    date: "2026-09-03",
  },
  {
    title: "Marvel's Wolverine",
    developer: "Insomniac Games",
    publisher: "Sony Interactive Entertainment",
    genre: "Action Adventure",
    description: "Logan's claws come to PS5 — a gritty, brutal, and emotionally raw action adventure from the makers of Marvel's Spider-Man, built for mature audiences.",
    cover: IGDB("cob5mk"),
    platforms: ["PS5"],
    date: "2026-09-15",
  },
  {
    title: "Dune: Awakening",
    developer: "Funcom",
    publisher: "Funcom",
    genre: "Survival RPG",
    description: "An expansive open-world survival RPG on Arrakis — build a faction, control the spice trade, and survive sandworm attacks in a living desert world.",
    cover: IGDB("cobf3a"),
    platforms: ["PC", "PS5", "Xbox"],
    date: "2026-09-22",
  },
  {
    title: "Silent Hill: Townfall",
    developer: "No Code / Konami",
    publisher: "Konami",
    genre: "Survival Horror",
    description: "A chilling new chapter in the Silent Hill universe — psychological dread in an isolated Scottish town, from the team behind Stories Untold.",
    cover: IGDB("coc5sw"),
    platforms: ["PC", "PS5"],
    date: "2026-09-24",
  },
  {
    title: "Control Resonant",
    developer: "Remedy Entertainment",
    publisher: "505 Games",
    genre: "Action Adventure",
    description: "Dylan Faden takes the lead in Remedy's open-ended paranormal sequel — a warped Manhattan full of AWE incidents, new powers, and Bureau secrets.",
    cover: IGDB("coc64f"),
    platforms: ["PC", "PS5", "Xbox"],
    date: "2026-09-24",
  },
  {
    title: "Onimusha: Way of the Sword",
    developer: "Capcom",
    publisher: "Capcom",
    genre: "Action Adventure",
    description: "Capcom's legendary samurai series is reborn in Edo-period Kyoto — Malice clouds the city and only a new Oni-wielder can cut through the darkness.",
    cover: IGDB("coc5y7"),
    platforms: ["PC", "PS5", "Xbox"],
    date: "2026-09-25",
  },

  {
    title: "Minecraft Dungeons II",
    developer: "Mojang Studios",
    publisher: "Xbox Game Studios",
    genre: "Dungeon Crawler",
    description: "The blocky dungeon crawler returns with deeper builds and drop-in co-op across a new set of procedurally shifting realms.",
    cover: XBOX("apps.26573.14360336411888409.72be7b12-25b1-41c9-b77e-0930c50aeaca.c2e7b502-2158-4de6-a16e-87d9a399582c"),
    platforms: ["PC", "PS5", "Xbox", "Switch2"],
    date: "2026-09-29",
  },

  // ── OCTOBER ──────────────────────────────────────────────────
  {
    title: "Gears of War: E-Day",
    developer: "The Coalition",
    publisher: "Xbox Game Studios",
    genre: "Third-Person Shooter",
    description: "The Gears prequel — Marcus Fenix and Dom Santiago survive the first 24 brutal hours of the Locust invasion on Emergence Day, built in Unreal Engine 5.",
    cover: IGDB("coc77n"),
    platforms: ["PC", "Xbox"],
    date: "2026-10-06",
  },
  {
    title: "Call of Duty: Modern Warfare 4",
    developer: "Infinity Ward",
    publisher: "Activision / Microsoft",
    genre: "First-Person Shooter",
    description: "The next Modern Warfare chapter arrives — a new campaign, reworked multiplayer, and deep Warzone integration across all platforms including Switch 2.",
    cover: IGDB("coc4mu"),
    platforms: ["PC", "PS5", "Xbox", "Switch2"],
    date: "2026-10-23",
  },
  {
    title: "Phantom Blade Zero",
    developer: "S-GAME",
    publisher: "S-GAME",
    genre: "Action RPG",
    description: "A breathtaking wuxia action RPG — a dying assassin tears through enemies with lightning-fast blade combos in a dark mythological world.",
    cover: IGDB("cob64v"),
    platforms: ["PC", "PS5"],
    date: "2026-10-29",
  },

  // ── NOVEMBER ─────────────────────────────────────────────────
  {
    title: "Grand Theft Auto VI",
    developer: "Rockstar Games",
    publisher: "Rockstar Games",
    genre: "Action Adventure",
    description: "The most anticipated game of all time — Lucia and Jason tear through Vice City and beyond in Rockstar's massive open-world crime epic.",
    cover: IGDB("coc9xk"),
    platforms: ["PS5", "Xbox"],
    date: "2026-11-19",
  },

  // ── APPROXIMATE WINDOWS ───────────────────────────────────────
  {
    title: "EA Sports FC 27",
    developer: "EA Sports",
    publisher: "EA",
    genre: "Sports",
    description: "The world's biggest football game returns — updated squads, club licensing, and the most authentic matchday atmosphere the series has ever delivered.",
    cover: XBOX("apps.27809.13618679251812087.f1d2dec5-00f3-41fb-9f2b-37e86fac8773.c75bdc92-b4b8-448c-9bbc-e6106fedd0c4"),
    platforms: ["PC", "PS5", "Xbox", "Switch2"],
    date: "2026-09-25",
  },
  {
    title: "The Duskbloods",
    developer: "FromSoftware",
    publisher: "Nintendo",
    genre: "Action RPG",
    description: "A new dark fantasy IP from FromSoftware, exclusively for Nintendo Switch 2 — cursed bloodlines, gothic horror, and punishing combat await.",
    cover: IGDB("co9m57"),
    platforms: ["Switch2"],
    window: "2026 TBA",
  },
];

// ── Derived from the data above ───────────────────────────────
// The whole app keys off DATA_YEAR, so swapping in a new season's
// games.js is all that's needed to move the site to another year.
const DATA_YEAR = Math.min(...GAMES.filter(g => g.date).map(g => +g.date.slice(0, 4)));

// Chronological order of the approximate-release windows.
const WINDOW_ORDER = ["Q1", "Q2", "Q3", "Q4", "Holiday", "TBA"]
  .map(w => w === "TBA" ? `${DATA_YEAR} TBA` : `${w} ${DATA_YEAR}`);
