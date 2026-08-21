'use strict';
/* Tests for check-releases.js. Feeds synthetic IGDB payloads through compare()
   to prove it catches the errors found in the August 2026 hand audit.
   No network, no credentials, no dependencies:

     node scripts/check-releases.test.js
*/

const { compare, precisionOf, isoFromUnix, normalise, loadLocalGames, windowEndIso,
        readDimensions, coverFromIgdb, PORTRAIT_MAX_RATIO } = require('./check-releases.js');

// Matches the ids the script resolves at runtime; arbitrary here.
const platformIdToKey = new Map([[6, 'PC'], [167, 'PS5'], [169, 'Xbox'], [508, 'Switch2']]);
const unix = iso => Math.floor(Date.parse(iso + 'T00:00:00Z') / 1000);
const rd = (iso, platform, human) => ({ date: unix(iso), platform, human: human || humanise(iso) });
const humanise = iso => {
  const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const [y, m, d] = iso.split('-').map(Number);
  return `${M[m - 1]} ${String(d).padStart(2, '0')}, ${y}`;
};

let pass = 0, fail = 0;
function check(name, actualKinds, expectedKinds) {
  const a = [...actualKinds].sort().join(',');
  const e = [...expectedKinds].sort().join(',');
  if (a === e) { pass++; console.log(`  ok   ${name}`); }
  else { fail++; console.log(`  FAIL ${name}\n         expected: [${e}]\n         actual:   [${a}]`); }
}
const kinds = f => f.map(x => x.kind);

console.log('\nprecisionOf');
[['Feb 06, 2026','exact'], ['Q3 2026','quarter'], ['Sep 2026','month'], ['2026','year'], ['','unknown']]
  .forEach(([h, want]) => check(`"${h}" -> ${want}`, [precisionOf({ human: h })], [want]));

console.log('\nisoFromUnix is UTC (no off-by-one)');
check('2026-06-05', [isoFromUnix(unix('2026-06-05'))], ['2026-06-05']);

console.log('\ncompare() against the real August 2026 audit findings');

// 1. Mario Kart World — recorded 2026-06-05, actually shipped 2025-06-05.
//    The exact year-shift error that hand-editing missed.
check('year-shift (Mario Kart World)',
  kinds(compare(
    { title: 'Mario Kart World', platforms: ['Switch2'], date: '2026-06-05' },
    { name: 'Mario Kart World', release_dates: [rd('2025-06-05', 508)] },
    platformIdToKey)),
  ['date-moved']);

// 2. EA Sports FC 27 — we had a Q3 window; IGDB has a confirmed date.
check('window superseded by confirmed date (EA Sports FC 27)',
  kinds(compare(
    { title: 'EA Sports FC 27', platforms: ['PC','PS5','Xbox','Switch2'], window: 'Q3 2026' },
    { name: 'EA Sports FC 27', release_dates: [rd('2026-09-25', 6), rd('2026-09-25', 167)] },
    platformIdToKey)),
  ['window-now-dated']);

// 3. Hollow Knight: Silksong — listed as 2026 TBA, shipped Sept 2025.
//    A window entry whose game is already out still surfaces as a dated conflict.
check('TBA entry that already shipped (Silksong)',
  kinds(compare(
    { title: 'Hollow Knight: Silksong', platforms: ['PC','PS5'], window: '2026 TBA' },
    { name: 'Hollow Knight: Silksong', release_dates: [rd('2025-09-04', 6), rd('2025-09-04', 167)] },
    platformIdToKey)),
  ['window-now-dated']);

// 4. A correct upcoming entry should be silent.
check('correct future entry is clean (Marvel’s Wolverine)',
  kinds(compare(
    { title: "Marvel's Wolverine", platforms: ['PS5'], date: '2026-09-15' },
    { name: "Marvel's Wolverine", release_dates: [rd('2026-09-15', 167)] },
    platformIdToKey)),
  []);

// 5. A correct past entry is silent by default (the tracker keeps the back catalogue).
check('correct past entry is clean by default (Grounded 2)',
  kinds(compare(
    { title: 'Grounded 2', platforms: ['PC','Xbox','PS5'], date: '2026-08-11' },
    { name: 'Grounded 2', release_dates: [rd('2026-08-11', 6), rd('2026-08-11', 169), rd('2026-08-11', 167)] },
    platformIdToKey)),
  []);

// 6. IGDB knows a platform we do not list.
check('platform we are missing',
  kinds(compare(
    { title: 'Nioh 3', platforms: ['PC','PS5'], date: '2026-02-06' },
    { name: 'Nioh 3', release_dates: [rd('2026-02-06', 6), rd('2026-02-06', 167), rd('2026-02-06', 169)] },
    platformIdToKey)),
  ['missing-platform']);

// 7. No IGDB match at all.
check('no match', kinds(compare({ title: 'Made Up', platforms: ['PC'], date: '2026-01-01' }, null, platformIdToKey)),
  ['no-match']);

// 8. Approximate IGDB date must NOT be reported as a moved date.
check('quarter-precision IGDB date does not trigger date-moved',
  kinds(compare(
    { title: 'Some Game', platforms: ['PC'], date: '2026-07-01' },
    { name: 'Some Game', release_dates: [{ date: unix('2026-07-01'), platform: 6, human: 'Q3 2026' }] },
    platformIdToKey)),
  []);

// 9. Earliest date across listed platforms wins (early access then 1.0).
check('earliest release per platform is used',
  kinds(compare(
    { title: 'Palworld', platforms: ['PC'], date: '2026-07-10' },
    { name: 'Palworld', release_dates: [rd('2026-07-10', 6), rd('2027-01-01', 6)] },
    platformIdToKey)),
  []);

// 10. We list a platform IGDB has no date for.
check('no IGDB date for a platform we list',
  kinds(compare(
    { title: 'Star Fox', platforms: ['Switch2'], date: '2026-06-25' },
    { name: 'Star Fox', release_dates: [rd('2026-06-25', 6)] },
    platformIdToKey)),
  ['no-platform-date', 'missing-platform']);

// 11. An undated entry whose window has already elapsed.
check('elapsed window with no confirmed date',
  kinds(compare(
    { title: 'Some Delayed Game', platforms: ['PC'], window: 'Q1 2026' },
    { name: 'Some Delayed Game', release_dates: [] },
    platformIdToKey)),
  ['window-elapsed']);

// 12. A window still in the future stays quiet.
check('future window is clean',
  kinds(compare(
    { title: 'The Duskbloods', platforms: ['Switch2'], window: '2026 TBA' },
    { name: 'The Duskbloods', release_dates: [] },
    platformIdToKey)),
  []);

console.log('\nwindowEndIso');
[['Q1 2026','2026-03-31'],['Q3 2026','2026-09-30'],['Q4 2026','2026-12-31'],
 ['Holiday 2026','2026-12-31'],['2026 TBA','2026-12-31']]
  .forEach(([w,want]) => check(`"${w}" -> ${want}`, [windowEndIso(w)], [want]));

console.log('\nreadDimensions');
const png = Buffer.alloc(32); png[0]=0x89; png[1]=0x50; png.writeUInt32BE(600,16); png.writeUInt32BE(900,20);
check('PNG header', [JSON.stringify(readDimensions(png))], [JSON.stringify({w:600,h:900})]);
const jpg = Buffer.from([0xFF,0xD8, 0xFF,0xC0, 0x00,0x11, 0x08, 0x01,0x2C, 0x00,0xC8, 0x03]);
check('JPEG SOF0 header', [JSON.stringify(readDimensions(jpg))], [JSON.stringify({h:300,w:200})]);
check('non-image returns null', [readDimensions(Buffer.from([1,2,3,4]))], [null]);

console.log('\naspect classification thresholds');
// Mirrors imageInfo()'s buckets without needing the network
const kindFor = r => r <= PORTRAIT_MAX_RATIO ? 'portrait' : (r < 1.1 ? 'square' : 'landscape');
[[0.667,'portrait'],[0.75,'portrait'],[0.9,'portrait'],[1.0,'square'],[1.05,'square'],[2.14,'landscape']]
  .forEach(([r,want]) => check(`ratio ${r} -> ${want}`, [kindFor(r)], [want]));

console.log('\ncoverFromIgdb');
check('builds a t_cover_big url',
  [coverFromIgdb({ cover: { image_id: 'co9m57' } }).url],
  ['https://images.igdb.com/igdb/image/upload/t_cover_big/co9m57.jpg']);
check('emits a paste-ready snippet',
  [coverFromIgdb({ cover: { image_id: 'co9m57' } }).snippet], ['IGDB("co9m57")']);
check('no cover on the igdb record', [coverFromIgdb({})], [null]);
check('no igdb match at all', [coverFromIgdb(null)], [null]);

console.log('\nloadLocalGames() reads the real data file');
const { GAMES, DATA_YEAR } = loadLocalGames();
check('parses games.js', [GAMES.length > 0 && DATA_YEAR === 2026], [true]);
console.log(`       ${GAMES.length} games, DATA_YEAR ${DATA_YEAR}`);

console.log(`\n${fail ? 'FAILED' : 'PASSED'}: ${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
