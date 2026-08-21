/* ================================================================
   AAA GAME TRACKER — Application Logic
   ================================================================ */

(function () {
  'use strict';

  // ── Constants ─────────────────────────────────────────────────
  const MONTHS = [
    'January','February','March','April','May','June',
    'July','August','September','October','November','December'
  ];
  const MONTHS_SHORT = [
    'Jan','Feb','Mar','Apr','May','Jun',
    'Jul','Aug','Sep','Oct','Nov','Dec'
  ];
  const PLATFORM_CHIP_CLASS = {
    PC: 'chip-pc', PS5: 'chip-ps5', Xbox: 'chip-xbox', Switch2: 'chip-switch2'
  };
  const CAL_CHIP_CLASS = {
    PC: 'cal-chip-pc', PS5: 'cal-chip-ps5', Xbox: 'cal-chip-xbox', Switch2: 'cal-chip-switch2'
  };
  const ALL_PLATFORMS = ['PC', 'PS5', 'Xbox', 'Switch2'];

  // Platform colours live in styles.css; read them from the custom properties so
  // the JS-drawn fallback tiles can never drift out of sync with the CSS chips.
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const PLATFORM_COLOR = {
    PC:      cssVar('--pc')   || PLATFORMS.PC.color,
    PS5:     cssVar('--ps')   || PLATFORMS.PS5.color,
    Xbox:    cssVar('--xbox') || PLATFORMS.Xbox.color,
    Switch2: cssVar('--sw')   || PLATFORMS.Switch2.color,
  };

  // Local calendar date as YYYY-MM-DD. toISOString() would be UTC and would flip
  // a day early for anyone west of Greenwich.
  const TODAY_ISO = new Date().toLocaleDateString('en-CA');

  // games.js is community-maintained, and a single bad entry used to throw
  // inside the render and leave a blank page. Drop bad rows once, loudly.
  function isValidGame(g) {
    if (!g || !g.title || !Array.isArray(g.platforms) || !g.platforms.length) return false;
    if (!g.platforms.every(p => ALL_PLATFORMS.includes(p))) return false;
    if (g.date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(g.date)) return false;
      const { month, day } = parseDate(g.date);
      return month >= 0 && month <= 11 && day >= 1 && day <= 31;
    }
    return WINDOW_ORDER.includes(g.window);
  }

  const GAME_LIST = GAMES.filter(isValidGame);
  if (GAME_LIST.length !== GAMES.length) {
    console.warn('games.js: skipped %d invalid entr%s',
      GAMES.length - GAME_LIST.length,
      GAMES.length - GAME_LIST.length === 1 ? 'y' : 'ies',
      GAMES.filter(g => !isValidGame(g)).map(g => (g && g.title) || g));
  }

  // ── State ──────────────────────────────────────────────────────
  let currentView = 'list';   // 'list' | 'calendar'
  let calYear = DATA_YEAR;
  let calMonth = 0;           // 0-indexed; set on init to current month
  let activeFilters = new Set(ALL_PLATFORMS);
  let searchQuery = '';
  let sortMode = 'date';
  let showReleased = true;    // false hides games whose confirmed date has passed

  // ── DOM refs ───────────────────────────────────────────────────
  const listContainer  = document.getElementById('list-container');
  const calGrid        = document.getElementById('cal-grid');
  const calWindows     = document.getElementById('cal-windows');
  const calEmpty       = document.getElementById('cal-empty');
  const calTitle       = document.getElementById('cal-title');
  const btnList        = document.getElementById('btn-list');
  const btnCal         = document.getElementById('btn-cal');
  const listView       = document.getElementById('list-view');
  const calView        = document.getElementById('calendar-view');
  const searchInput    = document.getElementById('search-input');
  const clearSearch    = document.getElementById('clear-search');
  const sortSelect     = document.getElementById('sort-select');
  const sortWrap       = document.getElementById('sort-wrap');
  const mnBtns         = document.querySelectorAll('.mn-btn');
  const pfBtns         = document.querySelectorAll('.pf-btn[data-platform]');
  const calPrev        = document.getElementById('cal-prev');
  const calNext        = document.getElementById('cal-next');
  const tooltip        = document.getElementById('tooltip');
  const siteHeader     = document.querySelector('.site-header');
  const controlsBar    = document.getElementById('controls-bar');
  const relBtn         = document.getElementById('toggle-released');
  const mnWinBtn       = document.querySelector('.mn-win');
  const brandTitle     = document.querySelector('.brand-title');
  const resultsStatus  = document.getElementById('results-status');

  // ── Utilities ─────────────────────────────────────────────────
  function parseDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return { year: y, month: m - 1, day: d };
  }

  // Only a *confirmed* past date counts as released. A window like "Q3 2026"
  // can't tell us a game shipped, so windowed titles are never marked.
  function isReleased(game) {
    return !!game.date && game.date < TODAY_ISO;
  }

  function gameMatchesFilters(game) {
    // Platform filter: game must share at least one platform with activeFilters
    const platformMatch = game.platforms.some(p => activeFilters.has(p));
    if (!platformMatch) return false;
    // Released filter
    if (!showReleased && isReleased(game)) return false;
    // Search
    if (searchQuery) {
      return game.title.toLowerCase().includes(searchQuery) ||
             game.genre.toLowerCase().includes(searchQuery) ||
             game.developer.toLowerCase().includes(searchQuery) ||
             game.publisher.toLowerCase().includes(searchQuery);
    }
    return true;
  }

  function visiblePlatforms(game) {
    return game.platforms.filter(p => activeFilters.has(p));
  }

  function dateLabel(game) {
    if (game.date) {
      const { month, day } = parseDate(game.date);
      return `${MONTHS_SHORT[month]} ${day}`;
    }
    return game.window;
  }

  function dominantPlatform(game) {
    // For color: pick first matching active platform in priority order
    const order = ['PS5','Xbox','Switch2','PC'];
    const visible = visiblePlatforms(game);
    const pool = visible.length ? visible : game.platforms;
    for (const p of order) {
      if (pool.includes(p)) return p;
    }
    return pool[0];
  }

  // ── Card building ──────────────────────────────────────────────
  // variant is 'card' (list view) or 'cal' (calendar tile) — both share the
  // same image/fallback logic, only the sizing classes differ.
  function buildCover(game, variant = 'card') {
    const platColor = PLATFORM_COLOR[dominantPlatform(game)];
    if (game.cover) {
      const img = document.createElement('img');
      img.className = `${variant}-cover`;
      img.src = game.cover;
      img.alt = game.title + ' cover art';
      img.loading = 'lazy';
      img.onerror = function () {
        img.replaceWith(buildFallbackCover(game, platColor, variant));
      };
      return img;
    }
    return buildFallbackCover(game, platColor, variant);
  }

  function buildFallbackCover(game, color, variant = 'card') {
    const div = document.createElement('div');
    div.className = `${variant}-cover-fallback`;
    div.style.background = `${color}18`;
    div.style.color = color;
    // The list card needs a divider against the body; the calendar tile doesn't
    if (variant === 'card') div.style.borderRight = `1px solid ${color}33`;
    div.textContent = game.title.split(' ').map(w => w[0]).join('').slice(0, 4);
    return div;
  }

  function buildDateCol(game) {
    const col = document.createElement('div');
    col.className = 'card-date-col';
    if (game.date) {
      const { month, day, year } = parseDate(game.date);
      const dayEl = document.createElement('span');
      dayEl.className = 'date-day';
      dayEl.textContent = String(day).padStart(2, '0');
      const monEl = document.createElement('span');
      monEl.className = 'date-month';
      monEl.textContent = MONTHS_SHORT[month];
      const yrEl = document.createElement('span');
      yrEl.className = 'date-year';
      yrEl.textContent = year;
      col.appendChild(dayEl);
      col.appendChild(monEl);
      col.appendChild(yrEl);
    } else {
      const w = document.createElement('span');
      w.className = 'date-window';
      w.textContent = game.window;
      col.appendChild(w);
    }
    return col;
  }

  function buildCard(game) {
    const card = document.createElement('div');
    card.className = 'game-card';
    card.setAttribute('role', 'listitem');

    // Date first, then cover — the two sit side by side on the leading edge
    card.appendChild(buildDateCol(game));
    card.appendChild(buildCover(game));

    const body = document.createElement('div');
    body.className = 'card-body';

    const titleEl = document.createElement('div');
    titleEl.className = 'card-title';
    titleEl.textContent = game.title;

    const metaEl = document.createElement('div');
    metaEl.className = 'card-meta';
    metaEl.textContent = `${game.developer} · ${game.publisher}`;

    const descEl = document.createElement('div');
    descEl.className = 'card-desc';
    descEl.textContent = game.description;

    const tagsEl = document.createElement('div');
    tagsEl.className = 'card-tags';

    // "Out now" leads the row so shipped titles read at a glance
    if (isReleased(game)) {
      card.classList.add('is-released');
      const relChip = document.createElement('span');
      relChip.className = 'chip chip-released';
      relChip.textContent = 'Out now';
      tagsEl.appendChild(relChip);
    }

    // The date column is hidden under 600px, so carry the date in the tag row
    // instead. CSS shows this chip only at the widths where the column is gone.
    const dateChip = document.createElement('span');
    dateChip.className = 'chip chip-date';
    dateChip.textContent = dateLabel(game);
    tagsEl.appendChild(dateChip);

    const genreChip = document.createElement('span');
    genreChip.className = 'chip chip-genre';
    genreChip.textContent = game.genre;
    tagsEl.appendChild(genreChip);

    visiblePlatforms(game).forEach(p => {
      const chip = document.createElement('span');
      chip.className = `chip ${PLATFORM_CHIP_CLASS[p]}`;
      chip.textContent = PLATFORMS[p].short;
      tagsEl.appendChild(chip);
    });

    body.appendChild(titleEl);
    body.appendChild(metaEl);
    body.appendChild(descEl);
    body.appendChild(tagsEl);
    card.appendChild(body);

    return card;
  }

  // ── Sorting ────────────────────────────────────────────────────
  // Confirmed dates first (by day), then windowed titles in window order.
  function compareByDate(a, b) {
    if (a.date && b.date) return a.date.localeCompare(b.date);
    if (a.date) return -1;
    if (b.date) return 1;
    return WINDOW_ORDER.indexOf(a.window) - WINDOW_ORDER.indexOf(b.window);
  }

  function sortGames(games) {
    const sorted = [...games];
    if (sortMode === 'title') {
      sorted.sort((a, b) => a.title.localeCompare(b.title) || compareByDate(a, b));
    } else if (sortMode === 'platform') {
      // Tiebreak on date — otherwise ties fall back to data-file order
      sorted.sort((a, b) =>
        dominantPlatform(a).localeCompare(dominantPlatform(b)) || compareByDate(a, b));
    } else {
      sorted.sort(compareByDate);
    }
    return sorted;
  }

  // ── List view ──────────────────────────────────────────────────
  function renderList() {
    listContainer.innerHTML = '';

    const now = new Date();
    const isCurrentYear = now.getFullYear() === DATA_YEAR;
    const currentMonthIdx = isCurrentYear ? now.getMonth() : -1;

    // Bucket games by month (0–11) or window
    const byMonth = Array.from({ length: 12 }, () => []);
    const byWindow = {};
    WINDOW_ORDER.forEach(w => byWindow[w] = []);

    GAME_LIST.forEach(game => {
      if (!gameMatchesFilters(game)) return;
      if (game.date) {
        const { month } = parseDate(game.date);
        byMonth[month].push(game);
      } else {
        byWindow[game.window].push(game);
      }
    });

    // With a filter or search on, a month with no hits is noise — suppress it.
    // Unfiltered, an empty month is real information ("nothing confirmed yet"),
    // so it stays. This is what stopped a no-hit search rendering twelve
    // headings and thirteen repeated messages.
    const isNarrowed = !!searchQuery || activeFilters.size < ALL_PLATFORMS.length || !showReleased;
    const totalMatches = byMonth.reduce((n, g) => n + g.length, 0)
      + WINDOW_ORDER.reduce((n, w) => n + byWindow[w].length, 0);

    announceResults(totalMatches);

    if (totalMatches === 0) {
      listContainer.appendChild(buildResultsEmpty());
      markEmptyMonths(new Set(), false);
      updateMonthNav(currentMonthIdx);
      return;
    }

    // Render monthly sections
    const monthsWithGames = new Set();
    byMonth.forEach((games, mi) => {
      if (games.length === 0 && isNarrowed) return;   // skip, don't render an empty shell
      if (games.length > 0) monthsWithGames.add(mi);
      const section = document.createElement('div');
      section.className = 'month-section';
      section.id = `month-${mi}`;
      if (mi === currentMonthIdx) section.classList.add('is-current');

      const sortedGames = sortGames(games);
      const heading = document.createElement('h2');
      heading.className = 'month-heading';
      heading.textContent = MONTHS[mi];
      if (sortedGames.length > 0) {
        const countSpan = document.createElement('span');
        countSpan.className = 'month-count';
        countSpan.textContent = `${sortedGames.length} game${sortedGames.length !== 1 ? 's' : ''}`;
        heading.appendChild(countSpan);
      }
      section.appendChild(heading);

      if (sortedGames.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'empty-state';
        // Distinguish between "filtered out" and "genuinely nothing confirmed"
        const totalForMonth = GAME_LIST.filter(g => g.date && parseDate(g.date).month === mi).length;
        empty.textContent = totalForMonth === 0
          ? 'No confirmed release dates for this month.'
          : 'No games match the current filters.';
        section.appendChild(empty);
      } else {
        const list = document.createElement('div');
        list.className = 'game-list';
        list.setAttribute('role', 'list');
        sortedGames.forEach((g, i) => {
          const card = buildCard(g);
          card.style.animationDelay = `${i * 30}ms`;
          list.appendChild(card);
        });
        section.appendChild(list);
      }
      listContainer.appendChild(section);
    });

    // Render windows section
    const windowsHaveGames = WINDOW_ORDER.some(w => byWindow[w].length > 0);
    if (windowsHaveGames) {
      const section = document.createElement('div');
      section.className = 'month-section windows-section';
      section.id = 'month-windows';
      const winHeading = document.createElement('h2');
      winHeading.className = 'month-heading';
      winHeading.textContent = 'Approximate Release Windows';
      section.appendChild(winHeading);

      WINDOW_ORDER.forEach(win => {
        const games = sortGames(byWindow[win]);
        if (games.length === 0) return;

        const group = document.createElement('div');
        group.className = 'window-group';
        const winLabel = document.createElement('div');
        winLabel.className = 'window-group-label';
        winLabel.textContent = win;
        group.appendChild(winLabel);
        const list = document.createElement('div');
        list.className = 'game-list';
        list.setAttribute('role', 'list');
        games.forEach((g, i) => {
          const card = buildCard(g);
          card.style.animationDelay = `${i * 30}ms`;
          list.appendChild(card);
        });
        group.appendChild(list);
        section.appendChild(group);
      });
      listContainer.appendChild(section);
    }

    markEmptyMonths(monthsWithGames, windowsHaveGames);
    updateMonthNav(currentMonthIdx);
  }

  // Dim the nav buttons for months with nothing to jump to, so the strip
  // reflects where content actually is rather than always showing twelve.
  function markEmptyMonths(monthsWithGames, hasWindows) {
    mnBtns.forEach(btn => {
      const m = btn.dataset.month;
      btn.classList.toggle('is-empty', m === 'windows'
        ? !hasWindows
        : !monthsWithGames.has(Number(m)));
    });
  }

  // Debounced: this region updates on every keystroke, and an unthrottled
  // live region reads out a new count for each character typed.
  let announceTimer;
  function announceResults(n, scope) {
    if (!resultsStatus) return;
    clearTimeout(announceTimer);
    announceTimer = setTimeout(() => {
      if (n === 0) {
        resultsStatus.textContent = scope
          ? `No games in ${scope} match the current filters.`
          : 'No games match the current filters.';
      } else {
        resultsStatus.textContent = scope
          ? `${n} game${n !== 1 ? 's' : ''} in ${scope}.`
          : `${n} game${n !== 1 ? 's' : ''} matching.`;
      }
    }, 500);
  }

  // One clear dead end with a way out, instead of a message repeated per month
  function buildResultsEmpty() {
    const box = document.createElement('div');
    box.className = 'results-empty';

    const icon = document.createElement('div');
    icon.className = 'results-empty-icon';
    icon.textContent = '◈';

    const title = document.createElement('div');
    title.className = 'results-empty-title';
    title.textContent = 'No games found';

    const note = document.createElement('p');
    note.className = 'results-empty-note';
    if (searchQuery) {
      note.append('Nothing matches ');
      const q = document.createElement('strong');
      q.textContent = `“${searchInput.value.trim()}”`;
      note.append(q, ' with the current filters.');
    } else {
      note.textContent = 'No games match the current filters.';
    }

    const reset = document.createElement('button');
    reset.className = 'results-reset';
    reset.type = 'button';
    reset.textContent = 'Reset filters';
    reset.addEventListener('click', resetFilters);

    box.append(icon, title, note, reset);
    return box;
  }

  function resetFilters() {
    searchInput.value = '';
    searchQuery = '';
    clearSearch.hidden = true;
    activeFilters = new Set(ALL_PLATFORMS);
    showReleased = true;
    pfBtns.forEach(btn => {
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
    });
    syncReleasedBtn();
    render();
    syncUrl();
    searchInput.focus();
  }

  // ── Calendar view ──────────────────────────────────────────────
  function renderCalendar() {
    const year = calYear;
    const month = calMonth;
    const monthName = `${MONTHS[month]} ${year}`;
    calTitle.textContent = monthName;

    // Build date → games map
    const dayMap = {};
    GAME_LIST.forEach(game => {
      if (!gameMatchesFilters(game)) return;
      if (game.date) {
        const { year: gy, month: gm, day: gd } = parseDate(game.date);
        if (gy === year && gm === month) {
          if (!dayMap[gd]) dayMap[gd] = [];
          dayMap[gd].push(game);   // sorted below, once the day is complete
        }
      }
    });

    // Stable order within a day — otherwise tiles follow games.js order
    Object.values(dayMap).forEach(list => list.sort((a, b) => a.title.localeCompare(b.title)));

    // Window games overlapping this month's quarter
    const quarterWindows = getQuarterWindows(month, year);
    const windowGames = GAME_LIST.filter(g =>
      !g.date && gameMatchesFilters(g) && quarterWindows.includes(g.window)
    );

    // Build grid
    calGrid.innerHTML = '';

    // Day labels
    ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach(d => {
      const lbl = document.createElement('div');
      lbl.className = 'cal-day-label';
      lbl.textContent = d;
      calGrid.appendChild(lbl);
    });

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

    // Empty leading cells
    for (let i = 0; i < firstDay; i++) {
      const cell = document.createElement('div');
      cell.className = 'cal-cell empty';
      calGrid.appendChild(cell);
    }

    // Day cells
    for (let d = 1; d <= daysInMonth; d++) {
      const cell = document.createElement('div');
      cell.className = 'cal-cell';
      if (isCurrentMonth && d === today.getDate()) cell.classList.add('today');

      const numEl = document.createElement('div');
      numEl.className = 'cal-day-num';
      numEl.textContent = d;
      cell.appendChild(numEl);

      const cellIso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (cellIso < TODAY_ISO) cell.classList.add('is-past');

      const games = dayMap[d] || [];
      if (games.length > 0) {
        cell.classList.add('has-games');
        const MAX_CHIPS = 2;
        games.forEach((g, i) => {
          // Colour by the game's own platform — keying this off how many games
          // share the day greyed out every busy date.
          const chipClass = CAL_CHIP_CLASS[dominantPlatform(g)];
          // A button, not a span: the tooltip was mouse-only and unreachable
          // by keyboard, and the chip had no accessible name beyond `title`.
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = `cal-chip ${chipClass}`;
          chip.appendChild(buildCover(g, 'cal'));
          const label = document.createElement('span');
          label.className = 'cal-chip-title';
          const labelText = document.createElement('span');
          labelText.className = 'cal-chip-title-text';
          labelText.textContent = g.title;
          label.appendChild(labelText);
          chip.appendChild(label);
          chip.setAttribute('aria-label', `${g.title} — ${dateLabel(g)}`);
          if (i >= MAX_CHIPS) chip.classList.add('cal-chip-extra');
          chip.addEventListener('mouseenter', (e) => showTooltip(e, g));
          chip.addEventListener('mouseleave', hideTooltip);
          chip.addEventListener('focus', () => showTooltipAt(chip, g));
          chip.addEventListener('blur', hideTooltip);
          cell.appendChild(chip);
        });
        if (games.length > MAX_CHIPS) {
          // Was a dead-end label; now it reveals the rest of the day in place
          const more = document.createElement('button');
          more.type = 'button';
          more.className = 'cal-more';
          const hiddenCount = games.length - MAX_CHIPS;
          more.textContent = `+${hiddenCount} more`;
          more.setAttribute('aria-expanded', 'false');
          more.addEventListener('click', () => {
            const open = cell.classList.toggle('expanded');
            more.textContent = open ? 'Show less' : `+${hiddenCount} more`;
            more.setAttribute('aria-expanded', String(open));
          });
          cell.appendChild(more);
        }
      }
      calGrid.appendChild(cell);
    }

    // Windows panel
    calWindows.innerHTML = '';
    if (windowGames.length > 0) {
      const title = document.createElement('div');
      title.className = 'cal-windows-title';
      title.textContent = `Unconfirmed dates — ${getQuarterLabel(month, year)}`;
      calWindows.appendChild(title);

      const chips = document.createElement('div');
      chips.className = 'cal-window-chips';
      windowGames.forEach(g => {
        const chip = document.createElement('div');
        chip.className = 'cal-window-chip';
        const chipTitle = document.createElement('strong');
        chipTitle.style.color = 'var(--text-primary)';
        chipTitle.textContent = g.title;
        const chipWin = document.createElement('span');
        chipWin.style.cssText = 'color:var(--gold);font-size:11px';
        chipWin.textContent = ` ${g.window}`;
        chip.appendChild(chipTitle);
        chip.appendChild(chipWin);
        chips.appendChild(chip);
      });
      calWindows.appendChild(chips);
    }

    const monthsWithGames = new Set();
    let matchesAnywhere = 0;
    GAME_LIST.forEach(g => {
      if (!gameMatchesFilters(g)) return;
      matchesAnywhere++;
      if (g.date && parseDate(g.date).year === year) monthsWithGames.add(parseDate(g.date).month);
    });
    markEmptyMonths(monthsWithGames, windowGames.length > 0);

    // Nothing on screen needs explaining — an empty grid on its own reads as broken
    const shownHere = Object.values(dayMap).reduce((n, l) => n + l.length, 0) + windowGames.length;
    calEmpty.innerHTML = '';
    calGrid.hidden = matchesAnywhere === 0;
    if (matchesAnywhere === 0) {
      calEmpty.appendChild(buildResultsEmpty());
    } else if (shownHere === 0) {
      const note = document.createElement('p');
      note.className = 'cal-empty-note';
      note.textContent = `Nothing matching lands in ${monthName}. Try another month.`;
      calEmpty.appendChild(note);
    }

    // Scope the announcement to what the calendar is actually showing
    announceResults(shownHere, matchesAnywhere === 0 ? null : monthName);

    updateMonthNav(month);
  }

  // The release windows only describe DATA_YEAR, so any other year has none —
  // without this guard, paging to Sept 2027 would list "Q3 2026" titles.
  function getQuarterWindows(month, year) {
    if (year !== DATA_YEAR) return [];
    if (month <= 2) return [`Q1 ${DATA_YEAR}`];
    if (month <= 5) return [`Q2 ${DATA_YEAR}`];
    if (month <= 8) return [`Q3 ${DATA_YEAR}`];
    return [`Q4 ${DATA_YEAR}`, `Holiday ${DATA_YEAR}`];
  }

  function getQuarterLabel(month, year) {
    if (year !== DATA_YEAR) return '';
    if (month <= 2) return `Q1 ${DATA_YEAR}`;
    if (month <= 5) return `Q2 ${DATA_YEAR}`;
    if (month <= 8) return `Q3 ${DATA_YEAR}`;
    return `Q4 / Holiday ${DATA_YEAR}`;
  }

  // ── Month navigation bar ───────────────────────────────────────
  function updateMonthNav(activeMonth) {
    mnBtns.forEach(btn => {
      btn.classList.remove('active');
      const m = btn.dataset.month;
      if (m === 'windows' && activeMonth === 'windows') {
        btn.classList.add('active');
      } else if (Number(m) === activeMonth) {
        btn.classList.add('active');
        // scroll the month nav button into view within its bar
        btn.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
      }
    });
  }

  // Height of the sticky stack. Measured rather than hardcoded: under 800px the
  // controls bar wraps to multiple rows, so any fixed number scrolls headings
  // underneath it. #controls-bar wraps both the controls and the month nav.
  function stickyOffset() {
    return siteHeader.offsetHeight + controlsBar.offsetHeight + 12;
  }

  // Prevents the scroll spy from overriding the nav highlight during programmatic scrolls
  let ignoreScrollSpy = false;

  function scrollToMonth(monthIdx, instant = false) {
    const id = monthIdx === 'windows' ? 'month-windows' : `month-${monthIdx}`;
    const el = document.getElementById(id);
    if (!el) return;
    // offsetTop is reliable regardless of paint state; getBoundingClientRect is not
    const top = el.offsetTop - stickyOffset();
    if (instant) {
      ignoreScrollSpy = true;
      // Two frames: one for the scroll event, one for its own rAF inside the spy
      requestAnimationFrame(() => requestAnimationFrame(() => { ignoreScrollSpy = false; }));
    }
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: Math.max(0, top), behavior: (instant || reduceMotion) ? 'instant' : 'smooth' });
  }

  // ── Tooltip ────────────────────────────────────────────────────
  // True when the tooltip was opened by keyboard focus — the mouse shouldn't
  // then drag it around under the pointer.
  let tooltipPinned = false;

  function fillTooltip(game) {
    tooltip.innerHTML = '';

    const titleEl = document.createElement('div');
    titleEl.className = 'tooltip-title';
    titleEl.textContent = game.title;

    const metaEl = document.createElement('div');
    metaEl.className = 'tooltip-meta';
    // Build meta safely — no innerHTML with user data
    metaEl.textContent = `${game.developer} · ${game.genre}`;
    const br = document.createElement('br');
    const dateLine = document.createTextNode(dateLabel(game));
    metaEl.appendChild(br);
    metaEl.appendChild(dateLine);

    tooltip.appendChild(titleEl);
    tooltip.appendChild(metaEl);
    tooltip.hidden = false;
  }

  function showTooltip(e, game) {
    // The pointer always wins over a focus-pinned tooltip — you're pointing at
    // this tile now. Unpinning here keeps hover/leave symmetric.
    fillTooltip(game);
    tooltipPinned = false;
    positionTooltip(e.clientX, e.clientY);
  }

  // Focus/keyboard entry point — anchors the tooltip to the element itself
  function showTooltipAt(el, game) {
    fillTooltip(game);
    tooltipPinned = true;
    const r = el.getBoundingClientRect();
    positionTooltip(r.left + r.width / 2, r.bottom + 52);
  }

  function positionTooltip(x, y) {
    // Measure after it's visible; the old code assumed a fixed 240px width
    // and never clamped the bottom edge.
    const t = tooltip.getBoundingClientRect();
    const pad = 10;
    const left = Math.min(Math.max(pad, x + 14), window.innerWidth  - t.width  - pad);
    const top  = Math.min(Math.max(pad, y - 60), window.innerHeight - t.height - pad);
    tooltip.style.left = Math.max(pad, left) + 'px';
    tooltip.style.top  = Math.max(pad, top) + 'px';
  }

  function hideTooltip() {
    tooltip.hidden = true;
    tooltipPinned = false;
  }

  // ── URL state ──────────────────────────────────────────────────
  // Session state lives in the query string so a view can be linked and survives
  // a reload. Defaults are omitted, so an untouched session keeps a clean URL.

  function syncUrl() {
    const params = new URLSearchParams();
    if (currentView !== 'list') params.set('view', currentView);
    if (activeFilters.size !== ALL_PLATFORMS.length) {
      params.set('p', ALL_PLATFORMS.filter(p => activeFilters.has(p)).join(','));
    }
    if (searchQuery) params.set('q', searchInput.value.trim());
    if (sortMode !== 'date') params.set('sort', sortMode);
    // Only meaningful while the calendar is on the data year — the param
    // carries no year, so storing it off-year would restore the wrong month.
    if (currentView === 'calendar' && calYear === DATA_YEAR) params.set('m', String(calMonth));
    if (!showReleased) params.set('rel', '0');
    const qs = params.toString();
    // replaceState, not pushState: filter toggles shouldn't pile up history entries
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  }

  let urlDebounce;
  function syncUrlDebounced() {
    clearTimeout(urlDebounce);
    urlDebounce = setTimeout(syncUrl, 250);
  }

  // Returns true if the URL carried any state, so init() knows not to override
  // an explicitly shared position with the scroll-to-current-month jump.
  function applyUrlState() {
    const params = new URLSearchParams(location.search);
    const known = ['view','p','q','sort','m','rel'];
    if (!known.some(k => params.has(k))) return false;

    const p = params.get('p');
    if (p) {
      const wanted = p.split(',').filter(x => ALL_PLATFORMS.includes(x));
      if (wanted.length) activeFilters = new Set(wanted);
    }

    const q = params.get('q');
    if (q) {
      searchInput.value = q;
      searchQuery = q.trim().toLowerCase();
      clearSearch.hidden = !searchQuery;
    }

    const sort = params.get('sort');
    if (['date','title','platform'].includes(sort)) {
      sortMode = sort;
      sortSelect.value = sort;
    }

    if (params.get('rel') === '0') showReleased = false;

    if (params.has('m')) {
      const m = Number(params.get('m'));
      if (Number.isInteger(m) && m >= 0 && m <= 11) calMonth = m;
    }

    if (params.get('view') === 'calendar') currentView = 'calendar';

    // Mirror the restored state onto the controls
    pfBtns.forEach(btn => {
      const on = activeFilters.has(btn.dataset.platform);
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    syncReleasedBtn();
    return true;
  }

  function syncReleasedBtn() {
    if (!relBtn) return;
    relBtn.classList.toggle('active', showReleased);
    relBtn.setAttribute('aria-pressed', String(showReleased));
  }

  // ── Render dispatcher ──────────────────────────────────────────
  function render() {
    if (currentView === 'list') {
      renderList();
    } else {
      renderCalendar();
    }
  }

  // ── Event listeners ────────────────────────────────────────────

  // View toggle
  function switchView(view) {
    currentView = view;
    if (view === 'list') {
      btnList.classList.add('active');  btnCal.classList.remove('active');
      btnList.setAttribute('aria-pressed','true'); btnCal.setAttribute('aria-pressed','false');
      listView.classList.add('active'); calView.classList.remove('active');
      sortWrap.style.display = '';
      if (mnWinBtn) mnWinBtn.disabled = false;
      renderList();
    } else {
      btnCal.classList.add('active');  btnList.classList.remove('active');
      btnCal.setAttribute('aria-pressed','true'); btnList.setAttribute('aria-pressed','false');
      calView.classList.add('active'); listView.classList.remove('active');
      sortWrap.style.display = 'none';
      // No windows section exists in calendar view — the jump target isn't there
      if (mnWinBtn) mnWinBtn.disabled = true;
      renderCalendar();
    }
  }

  btnList.addEventListener('click', () => { switchView('list'); syncUrl(); });
  btnCal.addEventListener('click',  () => { switchView('calendar'); syncUrl(); });

  // Search
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value.trim().toLowerCase();
    clearSearch.hidden = !searchQuery;
    render();
    syncUrlDebounced();
  });
  clearSearch.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    clearSearch.hidden = true;
    searchInput.focus();
    render();
    syncUrl();
  });

  // Sort
  sortSelect.addEventListener('change', () => {
    sortMode = sortSelect.value;
    render();
    syncUrl();
  });

  // Platform filters
  pfBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.platform;
      if (activeFilters.has(p)) {
        // Don't allow deselecting all
        if (activeFilters.size === 1) return;
        activeFilters.delete(p);
        btn.classList.remove('active');
        btn.setAttribute('aria-pressed','false');
      } else {
        activeFilters.add(p);
        btn.classList.add('active');
        btn.setAttribute('aria-pressed','true');
      }
      render();
      syncUrl();
    });
  });

  // Released toggle
  if (relBtn) {
    relBtn.addEventListener('click', () => {
      showReleased = !showReleased;
      syncReleasedBtn();
      render();
      syncUrl();
    });
  }

  // Month jump
  mnBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.month;
      if (currentView === 'list') {
        const idx = m === 'windows' ? 'windows' : Number(m);
        scrollToMonth(idx);
        updateMonthNav(idx);
      } else {
        if (m !== 'windows') {
          calMonth = Number(m);
          calYear = DATA_YEAR;   // otherwise a jump after paging lands in the wrong year
          renderCalendar();
          syncUrl();
        }
      }
    });
  });

  // Calendar prev/next
  calPrev.addEventListener('click', () => {
    calMonth--;
    if (calMonth < 0) { calMonth = 11; calYear--; }
    renderCalendar();
    syncUrl();
  });
  calNext.addEventListener('click', () => {
    calMonth++;
    if (calMonth > 11) { calMonth = 0; calYear++; }
    renderCalendar();
    syncUrl();
  });

  // Scroll spy — update active month button while scrolling list view
  let scrollTicking = false;
  window.addEventListener('scroll', () => {
    if (currentView !== 'list' || scrollTicking || ignoreScrollSpy) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      // Use the same threshold as scrollToMonth so they agree
      const threshold = stickyOffset() + 2;
      let activeMonth = null;
      for (let i = 11; i >= 0; i--) {
        const el = document.getElementById(`month-${i}`);
        if (el && el.getBoundingClientRect().top <= threshold) {
          activeMonth = i;
          break;
        }
      }
      const winEl = document.getElementById('month-windows');
      if (winEl && winEl.getBoundingClientRect().top <= threshold) activeMonth = 'windows';
      if (activeMonth !== null) updateMonthNav(activeMonth);
      scrollTicking = false;
    });
  }, { passive: true });

  // Tooltip follows mouse
  document.addEventListener('mousemove', (e) => {
    if (!tooltip.hidden && !tooltipPinned) positionTooltip(e.clientX, e.clientY);
  });

  // Escape dismisses the tooltip for keyboard users
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !tooltip.hidden) hideTooltip();
  });

  // ── Init ───────────────────────────────────────────────────────
  function init() {
    const now = new Date();
    const isCurrentYear = now.getFullYear() === DATA_YEAR;
    calMonth = isCurrentYear ? now.getMonth() : 0;
    calYear  = DATA_YEAR;

    // Let the data drive the chrome, so a new games.js re-skins the whole page
    document.title = `${DATA_YEAR} AAA Game Tracker`;
    if (brandTitle) {
      const em = document.createElement('em');
      em.textContent = 'Game';
      brandTitle.replaceChildren(`${DATA_YEAR} `, em, ' Tracker');
    }

    const hadUrlState = applyUrlState();
    switchView(currentView);

    // Jump to current month after the browser has finished painting the full list.
    // rAF alone isn't enough for large renders — a 0ms setTimeout fires after paint.
    // A URL that carries state is an explicit position — don't override it.
    if (isCurrentYear && !hadUrlState && currentView === 'list') {
      const targetMonth = now.getMonth();
      setTimeout(() => {
        scrollToMonth(targetMonth, true);
        // Re-assert nav after the scroll spy's own rAF has had a chance to fire
        requestAnimationFrame(() => requestAnimationFrame(() => updateMonthNav(targetMonth)));
      }, 0);
    }
  }

  init();

})();
