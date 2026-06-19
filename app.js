/* ================================================================
   2026 AAA GAME TRACKER — Application Logic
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

  // ── State ──────────────────────────────────────────────────────
  let currentView = 'list';   // 'list' | 'calendar'
  let calYear = 2026;
  let calMonth = 0;           // 0-indexed; set on init to current month
  let activeFilters = new Set(['PC','PS5','Xbox','Switch2']);
  let searchQuery = '';
  let sortMode = 'date';

  // ── DOM refs ───────────────────────────────────────────────────
  const listContainer  = document.getElementById('list-container');
  const calGrid        = document.getElementById('cal-grid');
  const calWindows     = document.getElementById('cal-windows');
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
  const pfBtns         = document.querySelectorAll('.pf-btn');
  const calPrev        = document.getElementById('cal-prev');
  const calNext        = document.getElementById('cal-next');
  const tooltip        = document.getElementById('tooltip');

  // ── Utilities ─────────────────────────────────────────────────
  function parseDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return { year: y, month: m - 1, day: d };
  }

  function gameMatchesFilters(game) {
    // Platform filter: game must share at least one platform with activeFilters
    const platformMatch = game.platforms.some(p => activeFilters.has(p));
    if (!platformMatch) return false;
    // Search
    if (searchQuery) {
      return game.title.toLowerCase().includes(searchQuery) ||
             game.genre.toLowerCase().includes(searchQuery) ||
             game.developer.toLowerCase().includes(searchQuery);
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
    for (const p of order) {
      if (game.platforms.includes(p)) return p;
    }
    return game.platforms[0];
  }

  // ── Card building ──────────────────────────────────────────────
  function buildCover(game) {
    const platColor = PLATFORMS[dominantPlatform(game)].color;
    if (game.cover) {
      const img = document.createElement('img');
      img.className = 'card-cover';
      img.src = game.cover;
      img.alt = game.title + ' cover art';
      img.loading = 'lazy';
      img.onerror = function () {
        const fb = buildFallbackCover(game, platColor);
        img.replaceWith(fb);
      };
      return img;
    }
    return buildFallbackCover(game, platColor);
  }

  function buildFallbackCover(game, color) {
    const div = document.createElement('div');
    div.className = 'card-cover-fallback';
    div.style.cssText = `background: ${color}18; color: ${color}; border-right: 1px solid ${color}33;`;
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
    card.appendChild(buildDateCol(game));

    return card;
  }

  // ── Sorting ────────────────────────────────────────────────────
  function sortGames(games) {
    const sorted = [...games];
    if (sortMode === 'title') {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortMode === 'platform') {
      sorted.sort((a, b) => dominantPlatform(a).localeCompare(dominantPlatform(b)));
    } else {
      // date: confirmed dates first (by day), then windowed
      sorted.sort((a, b) => {
        if (a.date && b.date) return a.date.localeCompare(b.date);
        if (a.date) return -1;
        if (b.date) return 1;
        return WINDOW_ORDER.indexOf(a.window) - WINDOW_ORDER.indexOf(b.window);
      });
    }
    return sorted;
  }

  // ── List view ──────────────────────────────────────────────────
  function renderList() {
    listContainer.innerHTML = '';

    const now = new Date();
    const isCurrentYear = now.getFullYear() === 2026;
    const currentMonthIdx = isCurrentYear ? now.getMonth() : -1;

    // Bucket games by month (0–11) or window
    const byMonth = Array.from({ length: 12 }, () => []);
    const byWindow = {};
    WINDOW_ORDER.forEach(w => byWindow[w] = []);

    GAMES.forEach(game => {
      if (!gameMatchesFilters(game)) return;
      if (game.date) {
        const { month } = parseDate(game.date);
        byMonth[month].push(game);
      } else {
        byWindow[game.window].push(game);
      }
    });

    // Render monthly sections
    let anyContent = false;
    byMonth.forEach((games, mi) => {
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
        const totalForMonth = GAMES.filter(g => g.date && parseDate(g.date).month === mi).length;
        empty.textContent = totalForMonth === 0
          ? 'No confirmed release dates for this month.'
          : 'No games match the current filters.';
        section.appendChild(empty);
      } else {
        anyContent = true;
        const list = document.createElement('div');
        list.className = 'game-list';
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
        anyContent = true;

        const group = document.createElement('div');
        group.className = 'window-group';
        const winLabel = document.createElement('div');
        winLabel.className = 'window-group-label';
        winLabel.textContent = win;
        group.appendChild(winLabel);
        const list = document.createElement('div');
        list.className = 'game-list';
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

    if (!anyContent) {
      const noMatch = document.createElement('p');
      noMatch.className = 'empty-state';
      noMatch.style.cssText = 'padding:40px;text-align:center;font-size:16px;';
      noMatch.textContent = 'No games match your filters.';
      listContainer.appendChild(noMatch);
    }

    updateMonthNav(currentMonthIdx);
  }

  // ── Calendar view ──────────────────────────────────────────────
  function renderCalendar() {
    const year = calYear;
    const month = calMonth;
    const monthName = `${MONTHS[month]} ${year}`;
    calTitle.textContent = monthName;

    // Build date → games map
    const dayMap = {};
    GAMES.forEach(game => {
      if (!gameMatchesFilters(game)) return;
      if (game.date) {
        const { year: gy, month: gm, day: gd } = parseDate(game.date);
        if (gy === year && gm === month) {
          if (!dayMap[gd]) dayMap[gd] = [];
          dayMap[gd].push(game);
        }
      }
    });

    // Window games overlapping this month's quarter
    const quarterWindows = getQuarterWindows(month);
    const windowGames = GAMES.filter(g =>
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

      const games = dayMap[d] || [];
      if (games.length > 0) {
        cell.classList.add('has-games');
        const MAX_CHIPS = 2;
        games.slice(0, MAX_CHIPS).forEach(g => {
          const chipClass = games.length === 1
            ? CAL_CHIP_CLASS[dominantPlatform(g)]
            : 'cal-chip-multi';
          const chip = document.createElement('span');
          chip.className = `cal-chip ${chipClass}`;
          chip.textContent = g.title;
          chip.title = g.title;
          chip.addEventListener('mouseenter', (e) => showTooltip(e, g));
          chip.addEventListener('mouseleave', hideTooltip);
          cell.appendChild(chip);
        });
        if (games.length > MAX_CHIPS) {
          const more = document.createElement('div');
          more.className = 'cal-more';
          more.textContent = `+${games.length - MAX_CHIPS} more`;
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
      title.textContent = `Unconfirmed dates — ${getQuarterLabel(month)}`;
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

    updateMonthNav(month);
  }

  function getQuarterWindows(month) {
    if (month <= 2) return ['Q1 2026'];
    if (month <= 5) return ['Q2 2026'];
    if (month <= 8) return ['Q3 2026'];
    return ['Q4 2026','Holiday 2026'];
  }

  function getQuarterLabel(month) {
    if (month <= 2) return 'Q1 2026';
    if (month <= 5) return 'Q2 2026';
    if (month <= 8) return 'Q3 2026';
    return 'Q4 / Holiday 2026';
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

  // Sticky bar height: header(56) + controls(52) + month-nav(38) + breathing room
  const STICKY_OFFSET = 56 + 52 + 38 + 12;

  // Prevents the scroll spy from overriding the nav highlight during programmatic scrolls
  let ignoreScrollSpy = false;

  function scrollToMonth(monthIdx, instant = false) {
    const id = monthIdx === 'windows' ? 'month-windows' : `month-${monthIdx}`;
    const el = document.getElementById(id);
    if (!el) return;
    // offsetTop is reliable regardless of paint state; getBoundingClientRect is not
    const top = el.offsetTop - STICKY_OFFSET;
    if (instant) {
      ignoreScrollSpy = true;
      // Two frames: one for the scroll event, one for its own rAF inside the spy
      requestAnimationFrame(() => requestAnimationFrame(() => { ignoreScrollSpy = false; }));
    }
    window.scrollTo({ top: Math.max(0, top), behavior: instant ? 'instant' : 'smooth' });
  }

  // ── Tooltip ────────────────────────────────────────────────────
  function showTooltip(e, game) {
    tooltip.hidden = false;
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
    positionTooltip(e);
  }

  function positionTooltip(e) {
    const tx = Math.min(e.clientX + 14, window.innerWidth - 260);
    const ty = Math.max(e.clientY - 60, 10);
    tooltip.style.left = tx + 'px';
    tooltip.style.top  = ty + 'px';
  }

  function hideTooltip() {
    tooltip.hidden = true;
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
      renderList();
    } else {
      btnCal.classList.add('active');  btnList.classList.remove('active');
      btnCal.setAttribute('aria-pressed','true'); btnList.setAttribute('aria-pressed','false');
      calView.classList.add('active'); listView.classList.remove('active');
      sortWrap.style.display = 'none';
      renderCalendar();
    }
  }

  btnList.addEventListener('click', () => switchView('list'));
  btnCal.addEventListener('click',  () => switchView('calendar'));

  // Search
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value.trim().toLowerCase();
    clearSearch.hidden = !searchQuery;
    render();
  });
  clearSearch.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    clearSearch.hidden = true;
    searchInput.focus();
    render();
  });

  // Sort
  sortSelect.addEventListener('change', () => {
    sortMode = sortSelect.value;
    render();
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
    });
  });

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
          renderCalendar();
        }
      }
    });
  });

  // Calendar prev/next
  calPrev.addEventListener('click', () => {
    calMonth--;
    if (calMonth < 0) { calMonth = 11; calYear--; }
    renderCalendar();
  });
  calNext.addEventListener('click', () => {
    calMonth++;
    if (calMonth > 11) { calMonth = 0; calYear++; }
    renderCalendar();
  });

  // Scroll spy — update active month button while scrolling list view
  let scrollTicking = false;
  window.addEventListener('scroll', () => {
    if (currentView !== 'list' || scrollTicking || ignoreScrollSpy) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      // Use the same threshold as scrollToMonth so they agree
      const threshold = STICKY_OFFSET + 2;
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
    if (!tooltip.hidden) positionTooltip(e);
  });

  // ── Init ───────────────────────────────────────────────────────
  function init() {
    const now = new Date();
    const isCurrentYear = now.getFullYear() === 2026;
    calMonth = isCurrentYear ? now.getMonth() : 0;
    calYear  = 2026;

    renderList();

    // Jump to current month after the browser has finished painting the full list.
    // rAF alone isn't enough for large renders — a 0ms setTimeout fires after paint.
    if (isCurrentYear) {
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
