#!/usr/bin/env node
'use strict';

/* ================================================================
   check-releases.js — compare games.js against IGDB

   Read-only. Prints a diff and never edits games.js: you decide what
   to act on. Exits 1 when anything drifted, so CI can gate on it.

   Setup (one time):
     1. Create an application at https://dev.twitch.tv/console/apps
     2. Put the credentials in games-tracker/.env (gitignored):
          TWITCH_CLIENT_ID=xxxx
          TWITCH_CLIENT_SECRET=xxxx
        or export them in your shell instead.

   Usage:
     node scripts/check-releases.js
     node scripts/check-releases.js --json          machine-readable
     node scripts/check-releases.js --only "Nioh 3" check one title
     node scripts/check-releases.js --stale         also list past releases
     node scripts/check-releases.js --no-covers     skip the cover-art audit

   Cover art is checked too: every cover is fetched far enough to read its
   dimensions, and anything missing, broken or non-portrait gets a replacement
   suggested from, in order, IGDB -> Xbox Store -> SteamGridDB.

   Tiers 1 and 2 are official storefront art. SteamGridDB is COMMUNITY art —
   its grids API has no "official" style (only alternate/blurred/white_logo/
   material/no_logo), so publisher box art cannot be requested from it. Those
   suggestions are labelled in the output. It needs a key; without one the
   tier is skipped:
          SGDB_API_KEY=xxxx        # https://www.steamgriddb.com/profile/preferences/api

   Requires Node 18+ (uses global fetch). No npm dependencies.
   ================================================================ */

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const DATA_FILE = path.join(ROOT, 'games.js');
const ENV_FILE = path.join(ROOT, '.env');

const args = process.argv.slice(2);
const AS_JSON = args.includes('--json');
const ONLY = (() => { const i = args.indexOf('--only'); return i === -1 ? null : args[i + 1]; })();
const STALE = args.includes('--stale');
const NO_COVERS = args.includes('--no-covers');

// IGDB asks for no more than 4 requests/second.
const MIN_REQUEST_GAP_MS = 260;

// Our platform keys mapped to the names IGDB uses. Resolved to numeric ids at
// runtime — hardcoding them would bake in a guess, and Switch 2's id in
// particular is not something to assume.
const PLATFORM_NAMES = {
  PC:      ['PC (Microsoft Windows)'],
  PS5:     ['PlayStation 5'],
  Xbox:    ['Xbox Series X|S', 'Xbox Series X', 'Xbox Series X/S'],
  Switch2: ['Nintendo Switch 2'],
};

// ── Small helpers ─────────────────────────────────────────────────
const C = process.stdout.isTTY && !AS_JSON
  ? { dim: s => `\x1b[2m${s}\x1b[0m`, red: s => `\x1b[31m${s}\x1b[0m`,
      yellow: s => `\x1b[33m${s}\x1b[0m`, green: s => `\x1b[32m${s}\x1b[0m`,
      bold: s => `\x1b[1m${s}\x1b[0m`, cyan: s => `\x1b[36m${s}\x1b[0m` }
  : new Proxy({}, { get: () => (s => s) });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const todayIso = () => new Date().toLocaleDateString('en-CA');

/** IGDB dates are unix seconds in UTC — format in UTC or you lose a day. */
const isoFromUnix = sec => new Date(sec * 1000).toISOString().slice(0, 10);

/** Loose title match so "Resident Evil: Requiem" meets "Resident Evil Requiem". */
const normalise = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Last day covered by one of our approximate windows, e.g. "Q3 2026" -> 2026-09-30. */
function windowEndIso(window) {
  const m = String(window || '').match(/^Q([1-4])\s+(\d{4})$/);
  if (m) return [`${m[2]}-03-31`, `${m[2]}-06-30`, `${m[2]}-09-30`, `${m[2]}-12-31`][+m[1] - 1];
  const holiday = String(window || '').match(/^Holiday\s+(\d{4})$/);
  if (holiday) return `${holiday[1]}-12-31`;
  const tba = String(window || '').match(/^(\d{4})\s+TBA$/);
  if (tba) return `${tba[1]}-12-31`;
  return null;
}

/**
 * How precise an IGDB release date is. Derived from the human-readable string
 * rather than the numeric precision field, whose name has changed across API
 * versions — the rendered string is stable and unambiguous.
 */
function precisionOf(rd) {
  const h = String(rd.human || '').trim();
  if (/^[A-Za-z]{3}\s+\d{1,2},\s*\d{4}$/.test(h)) return 'exact';
  if (/^Q[1-4]\s+\d{4}$/.test(h))                 return 'quarter';
  if (/^[A-Za-z]{3}\s+\d{4}$/.test(h))            return 'month';
  if (/^\d{4}$/.test(h))                          return 'year';
  return 'unknown';
}

// ── Credentials ───────────────────────────────────────────────────
function loadEnvFile() {
  if (!fs.existsSync(ENV_FILE)) return;
  for (const line of fs.readFileSync(ENV_FILE, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

function credentials() {
  loadEnvFile();
  const id = process.env.TWITCH_CLIENT_ID;
  const secret = process.env.TWITCH_CLIENT_SECRET;
  if (!id || !secret) {
    console.error(C.red('Missing IGDB credentials.'));
    console.error('\nIGDB authenticates through Twitch. Create an app at');
    console.error('  https://dev.twitch.tv/console/apps');
    console.error(`then add to ${path.relative(process.cwd(), ENV_FILE)} (gitignored):\n`);
    console.error('  TWITCH_CLIENT_ID=your_client_id');
    console.error('  TWITCH_CLIENT_SECRET=your_client_secret\n');
    process.exit(2);
  }
  return { id, secret, sgdbKey: process.env.SGDB_API_KEY || null };
}

// ── IGDB client ───────────────────────────────────────────────────
let lastRequestAt = 0;

async function throttle() {
  const wait = MIN_REQUEST_GAP_MS - (Date.now() - lastRequestAt);
  if (wait > 0) await sleep(wait);
  lastRequestAt = Date.now();
}

async function getToken({ id, secret }) {
  const url = 'https://id.twitch.tv/oauth2/token'
    + `?client_id=${encodeURIComponent(id)}`
    + `&client_secret=${encodeURIComponent(secret)}`
    + '&grant_type=client_credentials';
  const res = await fetch(url, { method: 'POST' });
  if (!res.ok) {
    // Deliberately does not echo the body — it can contain the credentials back
    throw new Error(`Twitch auth failed (HTTP ${res.status}). Check your client id and secret.`);
  }
  return (await res.json()).access_token;
}

function makeClient(clientId, token) {
  return async function igdb(endpoint, body) {
    await throttle();
    const res = await fetch(`https://api.igdb.com/v4/${endpoint}`, {
      method: 'POST',
      headers: {
        'Client-ID': clientId,
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'text/plain',
      },
      body,
    });
    if (res.status === 429) {           // over the rate limit — back off once
      await sleep(1000);
      return igdb(endpoint, body);
    }
    if (!res.ok) throw new Error(`IGDB ${endpoint} failed (HTTP ${res.status}): ${await res.text()}`);
    return res.json();
  };
}

// ── Cover art ─────────────────────────────────────────────────────
// The tracker renders covers as 3:4 tiles, so anything squarer than ~0.9 gets
// visibly cropped. Ratios below that are fine; IGDB and Xbox art sit near 0.67.
const PORTRAIT_MAX_RATIO = 0.9;

/** Reads image dimensions from the first few KB — no need for the whole file. */
async function imageInfo(url) {
  if (!url) return { kind: 'missing' };
  try {
    const res = await fetch(url, { headers: { Range: 'bytes=0-8191' } });
    if (!res.ok && res.status !== 206) return { kind: 'broken', status: res.status };
    const buf = Buffer.from(await res.arrayBuffer());
    const dim = readDimensions(buf);
    if (!dim) return { kind: 'unknown', status: res.status };
    const ratio = dim.w / dim.h;
    return {
      kind: ratio <= PORTRAIT_MAX_RATIO ? 'portrait' : (ratio < 1.1 ? 'square' : 'landscape'),
      ...dim, ratio: +ratio.toFixed(3),
    };
  } catch (err) {
    return { kind: 'broken', status: err.message };
  }
}

/** Minimal PNG/JPEG header parse. Returns null for anything else. */
function readDimensions(b) {
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50) {
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };          // PNG IHDR
  }
  if (b.length > 4 && b[0] === 0xFF && b[1] === 0xD8) {               // JPEG SOFn
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xFF) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
        return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
      }
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}

// Tier 1 — IGDB. Free: the id rides along on the search we already make.
function coverFromIgdb(igdbGame) {
  const id = igdbGame && igdbGame.cover && igdbGame.cover.image_id;
  return id
    ? { tier: 'IGDB', url: `https://images.igdb.com/igdb/image/upload/t_cover_big/${id}.jpg`,
        snippet: `IGDB("${id}")` }
    : null;
}

// Tier 2 — Microsoft Store poster art. Official 2:3, no key needed.
async function coverFromXbox(title) {
  const sug = await fetchJson('https://www.microsoft.com/msstoreapiprod/api/autosuggest'
    + `?market=en-us&sources=DCatAll-Products&query=${encodeURIComponent(title)}`);
  const target = normalise(title);
  const hit = (sug?.ResultSets || [])
    .flatMap(rs => rs.Suggests || [])
    .filter(x => normalise(x.Title) === target || normalise(x.Title).startsWith(target))
    .map(x => (x.Metas || []).find(m => m.Key === 'BigCatalogId')?.Value)
    .find(Boolean);
  if (!hit) return null;

  const cat = await fetchJson('https://displaycatalog.mp.microsoft.com/v7.0/products'
    + `?bigIds=${hit}&market=US&languages=en-us&MS-CV=x`);
  const img = (cat?.Products?.[0]?.LocalizedProperties?.[0]?.Images || [])
    .filter(i => i.ImagePurpose === 'Poster' && i.Height > i.Width)
    .sort((a, b) => b.Height - a.Height)[0];
  if (!img) return null;

  const id = img.Uri.replace(/^\/\//, '').replace('store-images.s-microsoft.com/image/', '');
  return { tier: 'Xbox', url: `https://store-images.s-microsoft.com/image/${id}?q=90&w=300&h=450&format=jpg`,
           snippet: `XBOX("${id}")` };
}

// Tier 3 — SteamGridDB. Last resort, and COMMUNITY art, not official.
//
// The grids endpoint has no "official" style: its Styles enum is
// alternate | blurred | white_logo | material | no_logo. Only the *logos*
// endpoint has StylesLogo = official | white | black | custom, and a logo is a
// transparent wordmark, not box art. So there is no way to ask this API for
// publisher artwork — every grid it returns is made by a community uploader.
//
// That is why suggestions from here are labelled: tiers 1 and 2 are official
// storefront art, and this one must never be mistaken for it.
async function coverFromSteamGridDb(title, key) {
  if (!key) return null;
  const auth = { headers: { Authorization: `Bearer ${key}` } };
  const found = await fetchJson(
    `https://www.steamgriddb.com/api/v2/search/autocomplete/${encodeURIComponent(title)}`, auth);
  const target = normalise(title);
  const game = (found?.data || []).find(g => normalise(g.name) === target) || (found?.data || [])[0];
  if (!game) return null;

  // Portrait dimensions only; both are valid members of the Dimensions enum.
  const grids = await fetchJson('https://www.steamgriddb.com/api/v2/grids/game/'
    + `${game.id}?dimensions=600x900,660x930&types=static&nsfw=false&humor=false&limit=1`, auth);
  const grid = (grids?.data || [])[0];
  return grid
    ? { tier: 'SteamGridDB', community: true, url: grid.url, snippet: `"${grid.url}"` }
    : null;
}

// Failed lookups are recorded rather than swallowed. A silent null here is how
// an invalid SteamGridDB style parameter went unnoticed: the API rejected every
// request with a 400 and the tier just looked like it had nothing to offer.
const apiWarnings = new Set();

async function fetchJson(url, init) {
  const host = (() => { try { return new URL(url).host; } catch { return url; } })();
  try {
    const res = await fetch(url, init);
    if (!res.ok) {
      apiWarnings.add(`${host} returned HTTP ${res.status}`);
      return null;
    }
    return await res.json();
  } catch (err) {
    apiWarnings.add(`${host} request failed: ${err.message}`);
    return null;
  }
}

/** Walks the tiers in order and returns the first usable portrait cover. */
async function suggestCover(local, igdbGame, sgdbKey) {
  const tiers = [
    () => coverFromIgdb(igdbGame),
    () => coverFromXbox(local.title),
    () => coverFromSteamGridDb(local.title, sgdbKey),
  ];
  for (const get of tiers) {
    const hit = await get();
    if (!hit) continue;
    if (hit.url === local.cover) continue;      // already what we're using
    const info = await imageInfo(hit.url);
    if (info.kind === 'portrait') return { ...hit, ...info };
  }
  return null;
}

async function checkCover(local, igdbGame, sgdbKey) {
  const info = await imageInfo(local.cover);
  if (info.kind === 'portrait' || info.kind === 'unknown') return [];

  const better = await suggestCover(local, igdbGame, sgdbKey);
  const describe = {
    missing:   'has no cover',
    broken:    `cover does not load (${info.status})`,
    square:    `cover is square (${info.w}x${info.h}), so it crops in the 3:4 tiles`,
    landscape: `cover is landscape (${info.w}x${info.h}), so it crops heavily`,
  }[info.kind];

  return [{
    level: info.kind === 'missing' || info.kind === 'broken' ? 'warn' : 'info',
    kind: `cover-${info.kind}`,
    message: better
      ? `${describe} — ${better.tier} has ${better.w}x${better.h}`
        + `${better.community ? ' (COMMUNITY art, not official)' : ''}: ${better.snippet}`
      : `${describe}; no portrait replacement found in IGDB, Xbox`
        + (sgdbKey ? ' or SteamGridDB.' : ' (SteamGridDB skipped — no SGDB_API_KEY).'),
  }];
}

// ── Local data ────────────────────────────────────────────────────
/** games.js is a browser script, not a module — evaluate it in a sandbox. */
function loadLocalGames() {
  const src = fs.readFileSync(DATA_FILE, 'utf8');
  const sandbox = {};
  vm.runInNewContext(`${src};\n__out = { GAMES, WINDOW_ORDER, DATA_YEAR };`, sandbox,
    { filename: 'games.js' });
  return sandbox.__out;
}

// ── Comparison ────────────────────────────────────────────────────
/**
 * Build our-key -> earliest IGDB release for that platform.
 * A game can have several dates per platform (early access, then 1.0);
 * the earliest announced one is what a release tracker lists.
 */
function releasesByOurPlatform(igdbGame, platformIdToKey) {
  const out = {};
  for (const rd of igdbGame.release_dates || []) {
    const key = platformIdToKey.get(rd.platform);
    if (!key || !rd.date) continue;
    const iso = isoFromUnix(rd.date);
    const prec = precisionOf(rd);
    if (!out[key] || iso < out[key].iso) out[key] = { iso, human: rd.human, precision: prec };
  }
  return out;
}

function compare(local, igdbGame, platformIdToKey) {
  const findings = [];
  const today = todayIso();

  if (!igdbGame) {
    findings.push({ level: 'warn', kind: 'no-match',
      message: 'No IGDB match found — check the title spelling by hand.' });
    return findings;
  }

  const byPlatform = releasesByOurPlatform(igdbGame, platformIdToKey);
  const ours = new Set(local.platforms);

  // Earliest date across the platforms we actually list
  const listed = local.platforms.map(p => byPlatform[p]).filter(Boolean);
  const earliest = listed.sort((a, b) => a.iso.localeCompare(b.iso))[0];

  if (local.date) {
    if (!earliest) {
      findings.push({ level: 'warn', kind: 'no-platform-date',
        message: `We list ${local.date}, but IGDB has no date for ${[...ours].join('/')}.` });
    } else if (earliest.precision === 'exact' && earliest.iso !== local.date) {
      findings.push({ level: 'error', kind: 'date-moved',
        message: `Date moved: ours ${local.date} -> IGDB ${earliest.iso} (${earliest.human}).` });
    }
    // Deliberately no blanket "this date is in the past" finding: the tracker
    // keeps the year's back catalogue on purpose, so that would flag most of
    // the file. `--stale` opts into listing them.
    if (STALE && local.date < today) {
      findings.push({ level: 'info', kind: 'already-released',
        message: `Released ${local.date}.` });
    }
  } else if (local.window) {
    if (earliest && earliest.precision === 'exact') {
      findings.push({ level: 'error', kind: 'window-now-dated',
        message: `We show "${local.window}", but IGDB has a confirmed date: ${earliest.iso} (${earliest.human}).` });
    }
    // An undated entry whose window has already elapsed is always actionable:
    // the game either shipped or slipped, and either way the row is wrong.
    const end = windowEndIso(local.window);
    if (end && end < today) {
      findings.push({ level: 'error', kind: 'window-elapsed',
        message: `"${local.window}" ended ${end} and there is still no confirmed date — it shipped or slipped.` });
    }
  }

  // Platforms IGDB knows about that we do not list
  for (const [key, rel] of Object.entries(byPlatform)) {
    if (!ours.has(key)) {
      findings.push({ level: 'info', kind: 'missing-platform',
        message: `IGDB also lists ${key} (${rel.human}) — not in our platforms.` });
    }
  }

  return findings;
}

// ── Report ────────────────────────────────────────────────────────
function printApiWarnings() {
  if (!apiWarnings.size) return;
  console.log(C.yellow('  Some lookups failed, so suggestions may be incomplete:'));
  for (const w of apiWarnings) console.log(C.dim(`    ${w}`));
  console.log('');
}

const LEVEL_ORDER = { error: 0, warn: 1, info: 2 };
const LEVEL_TAG = { error: C.red('CHANGED'), warn: C.yellow('CHECK  '), info: C.cyan('NOTE   ') };

function report(rows) {
  const withFindings = rows.filter(r => r.findings.length);
  if (!withFindings.length) {
    console.log(C.green(`\n  All ${rows.length} entries match IGDB. Nothing to do.\n`));
    printApiWarnings();
    return 0;
  }

  console.log('');
  for (const row of withFindings) {
    console.log(`  ${C.bold(row.title)} ${C.dim(row.local.date || row.local.window || '')}`);
    for (const f of row.findings.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level])) {
      console.log(`    ${LEVEL_TAG[f.level]}  ${f.message}`);
    }
    console.log('');
  }

  const counts = withFindings.flatMap(r => r.findings)
    .reduce((acc, f) => (acc[f.level] = (acc[f.level] || 0) + 1, acc), {});
  console.log(C.dim('  ─────────────────────────────────────────────'));
  const n = counts.info || 0;
  console.log(`  ${rows.length} checked · `
    + `${C.red((counts.error || 0) + ' changed')} · `
    + `${C.yellow((counts.warn || 0) + ' to check')} · `
    + `${C.cyan(n + (n === 1 ? ' note' : ' notes'))}\n`);
  console.log(C.dim('  Nothing was written. Edit games.js by hand to act on these.\n'));
  printApiWarnings();

  return counts.error ? 1 : 0;
}

// ── Main ──────────────────────────────────────────────────────────
async function main() {
  const { GAMES } = loadLocalGames();
  const games = ONLY
    ? GAMES.filter(g => normalise(g.title).includes(normalise(ONLY)))
    : GAMES;

  if (!games.length) {
    console.error(C.red(`No local entry matches --only "${ONLY}".`));
    process.exit(2);
  }

  const creds = credentials();
  const token = await getToken(creds);
  const igdb = makeClient(creds.id, token);

  // Resolve platform names -> ids, so we never hardcode an id we guessed at
  const wanted = Object.values(PLATFORM_NAMES).flat();
  const platformRows = await igdb('platforms',
    `fields id,name; where name = (${wanted.map(n => `"${n}"`).join(',')}); limit 50;`);
  const platformIdToKey = new Map();
  for (const [key, names] of Object.entries(PLATFORM_NAMES)) {
    for (const row of platformRows) {
      if (names.includes(row.name)) platformIdToKey.set(row.id, key);
    }
  }
  const unresolved = Object.keys(PLATFORM_NAMES)
    .filter(k => ![...platformIdToKey.values()].includes(k));
  if (unresolved.length && !AS_JSON) {
    console.warn(C.yellow(`  Note: IGDB returned no platform named for ${unresolved.join(', ')}.`));
    console.warn(C.dim(`  Releases on those platforms will not be compared. Adjust PLATFORM_NAMES.\n`));
  }

  if (!AS_JSON) {
    process.stdout.write(C.dim(`  Checking ${games.length} titles against IGDB`));
    if (!NO_COVERS && !creds.sgdbKey) {
      process.stdout.write(C.dim(' (no SGDB_API_KEY — SteamGridDB tier skipped)'));
    }
  }

  const rows = [];
  for (const local of games) {
    // `release_dates.*` asks for every subfield, so this keeps working even
    // as IGDB renames its date-precision field between API versions.
    const results = await igdb('games',
      `search "${local.title.replace(/"/g, '\\"')}"; fields name,release_dates.*,cover.image_id; limit 8;`);
    const target = normalise(local.title);
    const match = results.find(r => normalise(r.name) === target)
      || results.find(r => normalise(r.name).startsWith(target))
      || null;
    const findings = compare(local, match, platformIdToKey);
    if (!NO_COVERS) findings.push(...await checkCover(local, match, creds.sgdbKey));
    rows.push({ title: local.title, local, findings });
    if (!AS_JSON) process.stdout.write(C.dim('.'));
  }
  if (!AS_JSON) console.log('');

  if (AS_JSON) {
    console.log(JSON.stringify(
      { checkedAt: new Date().toISOString(), total: rows.length,
        entries: rows.filter(r => r.findings.length) }, null, 2));
    process.exit(rows.some(r => r.findings.some(f => f.level === 'error')) ? 1 : 0);
  }

  process.exit(report(rows));
}

// Running the file executes the check; requiring it exposes the pure helpers
// so the comparison logic can be tested without hitting the API.
if (require.main === module) {
  main().catch(err => {
    console.error(C.red(`\n  ${err.message}\n`));
    process.exit(2);
  });
} else {
  module.exports = { compare, precisionOf, releasesByOurPlatform, isoFromUnix, normalise, apiWarnings,
    loadLocalGames, windowEndIso, report,
    readDimensions, imageInfo, coverFromIgdb, coverFromXbox, coverFromSteamGridDb,
    suggestCover, checkCover, PORTRAIT_MAX_RATIO };
}
