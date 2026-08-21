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
  return { id, secret };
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
const LEVEL_ORDER = { error: 0, warn: 1, info: 2 };
const LEVEL_TAG = { error: C.red('CHANGED'), warn: C.yellow('CHECK  '), info: C.cyan('NOTE   ') };

function report(rows) {
  const withFindings = rows.filter(r => r.findings.length);
  if (!withFindings.length) {
    console.log(C.green(`\n  All ${rows.length} entries match IGDB. Nothing to do.\n`));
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

  if (!AS_JSON) process.stdout.write(C.dim(`  Checking ${games.length} titles against IGDB`));

  const rows = [];
  for (const local of games) {
    // `release_dates.*` asks for every subfield, so this keeps working even
    // as IGDB renames its date-precision field between API versions.
    const results = await igdb('games',
      `search "${local.title.replace(/"/g, '\\"')}"; fields name,release_dates.*; limit 8;`);
    const target = normalise(local.title);
    const match = results.find(r => normalise(r.name) === target)
      || results.find(r => normalise(r.name).startsWith(target))
      || null;
    rows.push({ title: local.title, local, findings: compare(local, match, platformIdToKey) });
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
  module.exports = { compare, precisionOf, releasesByOurPlatform, isoFromUnix, normalise, loadLocalGames, windowEndIso, report };
}
