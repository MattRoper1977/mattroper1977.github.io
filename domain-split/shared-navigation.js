(() => {
  'use strict';

  const THEMES = [
    ['cream', 'Warm'],
    ['pink', 'Rose'],
    ['blue', 'Sky'],
    ['light', 'Paper'],
    ['dark', 'Night'],
    ['highlumen', 'High lumen'],
  ];
  const SCALES = [
    ['100', '100%'],
    ['115', '115%'],
    ['130', '130%'],
  ];
  const THEME_KEY = 'mbm_reading_theme';
  const SCALE_KEY = 'mbm_edu_scale';
  const SPACE_KEY = 'mbm_edu_spacing';
  const RECENT_KEY = 'mbm.lesson.recent.v1';
  const SYNONYMS = {
    electricity: ['circuits', 'current', 'voltage', 'charge', 'bulb'],
    circuits: ['electricity', 'series', 'parallel', 'current'],
    plants: ['photosynthesis', 'leaves', 'roots', 'pollination', 'botany'],
    photosynthesis: ['plants', 'leaves', 'chlorophyll'],
    forces: ['gravity', 'friction', 'motion', 'magnets', 'balanced'],
    matter: ['states', 'particles', 'solids', 'liquids', 'gases'],
    humanities: ['history', 'geography', 'religion', 'ethics', 'community'],
    lifeskills: ['money', 'wellbeing', 'careers', 'safety', 'cooking', 'independence'],
    art: ['drawing', 'painting', 'sculpture', 'printmaking', 'sketchbook', 'studio'],
    base: ['build', 'foundation'],
    track: ['grow', 'core'],
    summit: ['launch', 'extension'],
    timer: ['clock', 'countdown', 'stopwatch', 'toolkit'],
    picker: ['random', 'wheel', 'names', 'toolkit'],
    seating: ['desk', 'room', 'plan'],
    register: ['outcomes', 'portfolio', 'evidence', 'tracking'],
    phonics: ['reading', 'sound', 'decodable'],
    pack: ['slides', 'worksheet', 'editable', 'pptx', 'docx'],
  };

  function safeStorageGet(key) {
    try { return window.localStorage.getItem(key) || ''; } catch (_) { return ''; }
  }
  function safeStorageSet(key, value) {
    try {
      if (value) window.localStorage.setItem(key, value);
      else window.localStorage.removeItem(key);
    } catch (_) {}
  }

  function syncThemeAttr(val) {
    [document.documentElement, document.body].forEach(el => {
      if (!el) return;
      if (val === 'cream') el.removeAttribute('data-theme');
      else el.setAttribute('data-theme', val);
    });
  }

  function applyTheme(t) {
    const val = THEMES.some(([id]) => id === t) ? t : 'cream';
    syncThemeAttr(val);
    safeStorageSet(THEME_KEY, val === 'cream' ? '' : val);
    if (typeof window.__mbmApplyTheme === 'function') window.__mbmApplyTheme(val, true);
    document.querySelectorAll('[data-mbm-theme-slot] [data-t]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-t') === val));
    });
  }
  function applyScale(s) {
    const val = SCALES.some(([id]) => id === s) ? s : '100';
    if (val === '100') document.documentElement.removeAttribute('data-edu-scale');
    else document.documentElement.setAttribute('data-edu-scale', val);
    safeStorageSet(SCALE_KEY, val === '100' ? '' : val);
    document.querySelectorAll('[data-edu-scale]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-edu-scale') === val));
    });
  }
  function applySpacing(on) {
    if (on) document.documentElement.setAttribute('data-edu-spacing', 'dyslexia');
    else document.documentElement.removeAttribute('data-edu-spacing');
    safeStorageSet(SPACE_KEY, on ? 'dyslexia' : '');
    document.querySelectorAll('[data-edu-spacing]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(Boolean(on)));
    });
  }

  // Apply persisted display accommodations immediately.
  const rawTheme = safeStorageGet(THEME_KEY);
  const initTheme = THEMES.some(([id]) => id === rawTheme) ? rawTheme : 'cream';
  if (initTheme !== 'cream') syncThemeAttr(initTheme);
  const initScale = safeStorageGet(SCALE_KEY) || '100';
  if (initScale === '115' || initScale === '130') document.documentElement.setAttribute('data-edu-scale', initScale);
  const initSpace = safeStorageGet(SPACE_KEY) === 'dyslexia';
  if (initSpace) document.documentElement.setAttribute('data-edu-spacing', 'dyslexia');

  function editWithin(a, b, maxD) {
    if (Math.abs(a.length - b.length) > maxD) return false;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const curr = [i];
      let rowMin = i;
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
        if (curr[j] < rowMin) rowMin = curr[j];
      }
      if (rowMin > maxD) return false;
      prev = curr;
    }
    return prev[b.length] <= maxD;
  }

  function fuzzyWordMatch(hayWords, token) {
    if (token.length < 5 || !/^[a-z]+$/.test(token)) return false;
    const maxD = token.length >= 8 ? 2 : 1;
    for (let i = 0; i < hayWords.length; i++) {
      const cand = hayWords[i];
      if (cand.length < 4 || cand[0] !== token[0]) continue;
      if (maxD === 2 && cand.slice(0, 2) !== token.slice(0, 2)) continue;
      if (Math.abs(cand.length - token.length) > maxD) continue;
      if (editWithin(cand, token, maxD)) return true;
    }
    return false;
  }

  function tokensMatch(hay, query) {
    const clean = String(query || '').toLowerCase().trim();
    if (!clean) return true;
    const words = clean.split(/\s+/).filter(Boolean);
    const hayLower = String(hay || '').toLowerCase();
    const hayWords = hayLower.split(/[^a-z0-9]+/).filter(Boolean);
    return words.every(tok => {
      if (hayLower.includes(tok)) return true;
      const syns = Array.isArray(SYNONYMS[tok]) ? SYNONYMS[tok] : [];
      if (syns.some(s => hayLower.includes(s))) return true;
      return fuzzyWordMatch(hayWords, tok);
    });
  }

  // The route is the stable ID. The hub still supplies labels, descriptions and
  // audience decisions. These aliases describe actions actually available there.
  const APPS = '/Matt-s-Apps-/';
  const KIT = '/Lessons/kits/class_tools/';
  const aliases = new Map([
    ['Classroom_Toolkit.html', 'lesson timer|timer|countdown|clock|picker|name picker|random names|groups|noise meter'],
    ['Exit_Ticket.html', 'exit ticket|quick marks|fresh check|check understanding|quick check|next steps'],
    ['Rubric_Studio.html', 'next step|next steps|feedback|marking|mark|rubric'],
    ['Seating_Studio.html', 'seating|seat|seat plan|room plan|desk|arrange desks'],
    ['StageSightlineStudio.html', 'choreostudio|choreo studio|choreography|sightlines|stage plan'],
    ['NowNext_Board.html', 'now next|help them start|visual timetable|visual schedule|return to task'],
    ['Whiteboard.html', 'model one|model an example|draw|board'],
    ['PDF_Studio.html', 'merge pdf|pdf generator|merge|combine pdf|join pdf|split|extract|annotate|reorder pages'],
    ['FieldOps_Teacher_Studio.html', 'science|field ops|build v4 fieldops|bridge|estuary|process chemistry|wind|science mission'],
    ['mbm-master-hub.html', 'science|science portfolio|science diagnostics|six axis|portfolio hub'],
    ['orbit-vector-diagnostic.html', 'science|simulation|physics|orbit|vector|satellite'],
    ['enzyme-reactor-overdrive.html', 'science|simulation|biology|enzymes|bioreactor'],
    ['wave-interference-iridescence-engine-v2-3.html', 'science|simulation|physics|waves|light|interference'],
    ['ohms-law-fault-finder-v2-3.html', 'science|simulation|physics|electricity|voltage|resistance|circuits|ohms law'],
    ['LundyLoop_Professional_OS.html', 'participation professional os|lundy loop|pupil voice|review date'],
    ['Teesside_Maker_Lab_PRO/index.html', 'teesside maker lab|maker passport|maker lab|moderation'],
    ['Data_Manager_Studio.html', 'data manager|evidence gaps|review queue|criteria|tracking'],
    ['Evidence_Binder.html', 'evidence|binder|portfolio|collect work'],
    ['Graph_Studio.html', 'graph|chart|results table|plot results'],
    ['Writing_Frames.html', 'sentence starters|writing frame|writing support'],
    ['Message_Studio.html', 'write an email|email|messages'],
    ['Quiz_Studio.html', 'flash cards|revision|recall|quiz'],
    ['Mindmap_Studio.html', 'mindmap|mind map|ideas'],
    ['Feelings_Checkin.html', 'feelings|check in'],
    ['Regulation_Station.html', 'calm|quiet break|breathing|grounding'],
    ['/uas/', 'uas|unit award|unit awards register|outcomes|register'],
    ['/asdan/', 'asdan|course credits register|short courses|register'],
    ['/asdan/moderation-lab/', 'moderation|moderator|iv sampling|moderation lab'],
    ['/artsaward/', 'arts award|arts evidence|artsaward'],
    ['/evidence-binder/moderator-pro/', 'moderator pro|moderation|portfolio|evidence binder'],
    ['/spring-1/', 'spring|spring 1|spring one|spring term|spring lessons|s1'],
  ].map(([id, tasks]) => [id.startsWith('/') ? id : APPS + id, tasks.split('|')]));

  function words(text) {
    return String(text || '').toLowerCase().replace(/['’]/g, '').match(/[a-z0-9]+/g) || [];
  }

  function typo(tokens, term) {
    if (term.length < 5 || term.length > 30) return false;
    if (fuzzyWordMatch(tokens, term)) return true;
    for (let i = 1; i < term.length; i++) {
      const swapped = term.slice(0, i - 1) + term[i] + term[i - 1] + term.slice(i + 1);
      if (tokens.includes(swapped)) return true;
    }
    return false;
  }

  function toolScore(route, title, detail, query) {
    const terms = words(query);
    if (!terms.length) return String(query || '').trim() ? 0 : 1;
    const q = terms.join(' ');
    const name = words(title);
    const tasks = aliases.get(route) || [];
    if (name.join(' ') === q) return 100;
    if (terms.every(t => name.includes(t))) return 90;
    if (tasks.includes(q)) return 80;
    const tokens = name.concat(words(detail), words(tasks.join(' ')));
    if (terms.every(t => tokens.includes(t))) return 60;
    // Match a partial final word while typing. Never match "late" in
    // "isolate" or "room" in "classroom". Limit expensive typo checks.
    if (terms.every((t, i) => tokens.includes(t) ||
      (i === terms.length - 1 && t.length >= 3 && tokens.some(w => w.startsWith(t))))) return 40;
    return terms.every(t => tokens.includes(t) || typo(tokens, t)) ? 20 : 0;
  }

  const staffActions = [
    [KIT + 'My_tools.html', 'My tools', 'my tools|teacher desk|teacher tools'],
    [KIT + 'Catch_up_Tracker.html', 'Catch-up Tracker', 'catch up|catchup|missed lesson'],
    [KIT + 'My_tools.html#start-here', 'Rejoin the current lesson', 'late|late arrival|rejoin|catch up|get them back in'],
    [KIT + 'My_tools.html#ta', 'TA view', 'ta|ta view|teaching assistant|ta slip'],
    [KIT + 'Quick_capture.html', 'Quick capture', 'quick capture|record one check|record a check'],
  ];

  function staffMatches(query) {
    const q = words(query).join(' ');
    return staffActions.filter(([, title, phrases]) => !query ||
      [words(title).join(' '), ...phrases.split('|')].includes(q));
  }

  function toolLink(route, label, className) {
    const a = document.createElement('a');
    a.href = route;
    a.className = className;
    a.textContent = label;
    return a;
  }

  window.MBM_EDU_SEARCH = Object.freeze({ SYNONYMS, fuzzyWordMatch, tokensMatch, toolScore, staffMatches, toolLink });


  const header = document.querySelector('[data-mbm-navigation="education"]');
  const menu = header?.querySelector('.mbm-unified-menu');
  if (!header || !menu) return;

  const summary = menu.querySelector(':scope > summary');
  const closeMenu = returnFocus => {
    menu.open = false;
    menu.querySelectorAll('details[open]').forEach(item => { item.open = false; });
    if (returnFocus && summary) summary.focus();
  };

  // Ensure Display options carries all 6 themes + scale + dyslexia spacing buttons.
  const displayBox = header.querySelector('.mbm-menu-display');
  const themeSlot = displayBox?.querySelector('[data-mbm-theme-slot]');
  const hasNativeTheme = Boolean(
    window.__mbmTheme ||
    [...document.scripts].some(s => /(?:^|\/)(?:mbm-)?theme\.js(?:[?#]|$)/i.test(s.getAttribute('src') || ''))
  );
  if (displayBox && themeSlot) {
    if (!hasNativeTheme && !themeSlot.querySelector('[data-t]')) {
      const cur = document.documentElement.getAttribute('data-theme') || 'cream';
      THEMES.forEach(([id, label]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mbm-fallback-theme-btn';
        btn.setAttribute('data-t', id);
        btn.setAttribute('aria-pressed', String(id === cur));
        btn.textContent = label;
        btn.addEventListener('click', () => applyTheme(id));
        themeSlot.appendChild(btn);
      });
    }
    if (!displayBox.querySelector('.mbm-display-extras')) {
      const extras = document.createElement('div');
      extras.className = 'mbm-display-extras';
      SCALES.forEach(([val, label]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('data-edu-scale', val);
        btn.setAttribute('aria-pressed', String((document.documentElement.getAttribute('data-edu-scale') || '100') === val));
        btn.textContent = 'Text ' + label;
        btn.addEventListener('click', () => applyScale(val));
        extras.appendChild(btn);
      });
      const spaceBtn = document.createElement('button');
      spaceBtn.type = 'button';
      spaceBtn.setAttribute('data-edu-spacing', 'dyslexia');
      spaceBtn.setAttribute('aria-pressed', String(document.documentElement.getAttribute('data-edu-spacing') === 'dyslexia'));
      spaceBtn.textContent = 'Dyslexia spacing';
      spaceBtn.addEventListener('click', () => {
        applySpacing(document.documentElement.getAttribute('data-edu-spacing') !== 'dyslexia');
      });
      extras.appendChild(spaceBtn);
      displayBox.appendChild(extras);
    }
  }

  document.addEventListener('pointerdown', event => {
    if (menu.open && !menu.contains(event.target)) closeMenu(false);
  }, { passive: true });
  document.addEventListener('focusin', event => {
    if (menu.open && !menu.contains(event.target)) closeMenu(false);
  });
  menu.addEventListener('click', event => {
    if (event.target.closest('.mbm-menu-close')) { event.preventDefault(); closeMenu(true); return; }
    if (event.target.closest('a')) closeMenu(false);
  });

  const search = header.querySelector('.mbm-unified-search');
  if (search && (search.getAttribute('href') || '').startsWith('#')) {
    search.addEventListener('click', event => {
      const field = document.getElementById(search.getAttribute('href').slice(1));
      if (!field) return;
      event.preventDefault();
      field.scrollIntoView({ block: 'center' });
      field.focus();
    });
  }

  // Lazy-loaded Global Quick-Search Command Palette (#edu-cmd-dialog).
  let searchEntries = null;
  let searchLoading = null;
  let cmdKind = '';
  let lastOpener = null;

  const pupilPage = document.body.dataset.page === 'pupils' || /^\/for\/pupils(?:\/(?:index\.html)?)?$/.test(location.pathname);
  const planning = /^https:\/\/github\.com\/mattroper1977\/Lessons\/tree\/main\/Planning\/(?:BUILD|GROW|LAUNCH)$/;
  const archive = /^https:\/\/github\.com\/MattRoper1977\/Lessons\/raw\/[a-f0-9]{40}\/([^?#]+)$/;

  // Progressive enhancement of the published SW2 Apps hub. Its existing
  // renderer owns all cards, counts, category filters and audience badges.
  // Leave other pages (including standalone apps) entirely alone.
  function enhanceApps() {
    const hub = document.querySelector('main[data-sw2-apps-hub]');
    if (!hub || !/^\/Matt-s-Apps-\/(index\.html)?$/.test(location.pathname) ||
        typeof window.render !== 'function' || typeof window.matches !== 'function' ||
        typeof window.audOf !== 'function' || typeof window.chips !== 'function' ||
        typeof Q !== 'string' || typeof AUD !== 'string' || typeof CAT !== 'string') return;
    const groups = hub.querySelector('#groups');
    const search = hub.querySelector('#search');
    const status = hub.querySelector('#status');
    if (!groups || !status || !search) return;
    const shortcuts = document.createElement('nav');
    shortcuts.className = 'chiprow';
    shortcuts.setAttribute('aria-label', 'Classroom actions');
    status.after(shortcuts);
    const support = [
      [APPS + 'NowNext_Board.html', 'Help them start'],
      [APPS + 'Whiteboard.html', 'Model one'],
      [KIT + 'My_tools.html#start-here', 'Get them back in'],
      [KIT + 'Quick_capture.html', 'Record one check'],
    ];
    function showActions() {
      shortcuts.replaceChildren();
      // Student filtering never opens a route into staff records.
      if (AUD === 'g') {
        shortcuts.append('TA · ');
        for (const [route, label] of support) shortcuts.append(toolLink(route, label, 'chip'));
      } else if (AUD === 't') {
        shortcuts.append(toolLink('/tools/', 'Full tools shelf', 'chip'));
        for (const [route, label] of staffMatches(Q)) shortcuts.append(toolLink(route, label, 'chip'));
      } else if (!AUD && Q && staffMatches(Q).length) {
        shortcuts.textContent = 'Choose Teacher to see matching staff shortcuts.';
      } else if (!AUD && !Q && !CAT) {
        shortcuts.append(toolLink('/tools/', 'All tools, including site-only tools', 'chip'));
      }
      if (!AUD && Q && !CAT && !groups.querySelector('.card')) {
        shortcuts.append(toolLink('/tools/?q=' + encodeURIComponent(Q), 'Search the full shelf', 'chip'));
      }
      shortcuts.hidden = !shortcuts.childNodes.length;
    }
    // Use an app's manifest path as its identity, including the registers on Site.
    const rank = it => toolScore(new URL(it.f, location.href).pathname, it.n, it.d, Q);
    const renderHub = window.render;
    const matchesAudience = window.matches;
    window.matches = it => {
      // Reuse the source visibility rules without its substring query.
      const previous = Q;
      try { Q = ''; if (!matchesAudience(it)) return false; }
      finally { Q = previous; }
      return !Q || rank(it) > 0;
    };
    let initial = true;
    window.render = () => {
      if (initial) {
        initial = false;
        const params = new URL(location.href).searchParams;
        const buttons = [...hub.querySelectorAll('.seg[data-aud]')];
        if (buttons.some(b => b.dataset.aud === params.get('aud'))) AUD = params.get('aud');
        if (DATA.spaces.some(s => s.cat === params.get('cat'))) CAT = params.get('cat');
        buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.aud === AUD)));
        window.chips();
      }
      renderHub();
      if (Q) {
        // Keep the category headings with their grids. Within a heading
        // the highest scoring card goes first, in DOM and keyboard order.
        const scores = new Map();
        for (const space of DATA.spaces) {
          for (const item of space.items) scores.set(new URL(item.f, location.href).href, rank(item));
        }
        const byScore = node => scores.get(node.querySelector('a.open')?.href) || 0;
        const rows = [];
        for (const grid of groups.querySelectorAll('.grid')) {
          const heading = grid.previousElementSibling;
          if (!heading?.classList.contains('cat')) continue;
          const cards = [...grid.children].sort((a, b) => byScore(b) - byScore(a));
          grid.replaceChildren(...cards);
          rows.push({grid, heading, score: byScore(grid)});
        }
        for (const {heading, grid} of rows.sort((a, b) => b.score - a.score)) groups.append(heading, grid);
      }
      showActions();
      const url = new URL(location.href);
      for (const [key, value] of [['q', search.value.trim()], ['cat', CAT], ['aud', AUD]]) {
        if (value) url.searchParams.set(key, value);
        else url.searchParams.delete(key);
      }
      if (url.href !== location.href) {
        try { history.replaceState(history.state, '', url); } catch (_) { /* local preview */ }
      }
    };
    // apps.json may have completed before or after this deferred script.
    if (typeof DATA === 'object' && DATA?.spaces) window.render();
  }
  if (!pupilPage) enhanceApps();

  function searchRoute(value, memberPath) {
    if (typeof value !== 'string' || !value) return '';
    try {
      if (planning.test(value) && !memberPath && !pupilPage) return value;
      const match = archive.exec(value);
      const path = decodeURIComponent(match ? match[1] : value.split(/[?#]/, 1)[0]);
      if (/[\\\x00-\x1f\x7f]/.test(decodeURIComponent(value)) || /[:%]|\/\/|(?:^|\/)\.{1,2}(?:\/|$)/.test(path)) return '';
      if (match) {
        if (path.startsWith('/') || (memberPath && path !== memberPath)) return '';
        return value;
      }
      return !memberPath && value.startsWith('/') && new URL(value, location.origin).origin === location.origin ? value : '';
    } catch (_) { return ''; }
  }

  function fallbackEntries() {
    // The general hub and page anchors may include teacher-only resources.
    if (pupilPage) return [];
    const fallback = [];
    const known = new Set();
    const rows = window.MBM_HUB?.state?.rows;
    if (Array.isArray(rows)) rows.forEach(r => {
      const path = r._path || r.file || r.url;
      if (!path) return;
      const local = path.startsWith('/') || planning.test(path) ? path : '/Lessons/' + path;
      const member = r.kind === 'pack' && r.files?.find(f => f.path === path);
      const route = member?.download ? searchRoute(member.download, path) : searchRoute(local);
      known.add(local);
      if (!route || (planning.test(route) && r.type !== 'teacher')) return;
      known.add(route);
      fallback.push({
        title: r.displayTitle || r.title || path,
        route,
        kind: r.kind === 'pack' ? 'packs' : 'lessons',
        meta: [r.subject, r.halfTerm, r._tier].filter(Boolean).join(' · '),
        hay: [r.displayTitle, r.title, r.subject, r.family, r.unit, r.halfTerm, ...(r.keywords || [])].join(' '),
      });
    });
    document.querySelectorAll('main a[href]').forEach(a => {
      const href = searchRoute(a.getAttribute('href'));
      const text = (a.textContent || '').replace(/\s+/g, ' ').trim();
      if (href.startsWith('/') && text && !known.has(href)) {
        known.add(href);
        fallback.push({ title: text, route: href, kind: 'tools', meta: href, hay: text + ' ' + href });
      }
    });
    return fallback;
  }

  function loadUnifiedEntries() {
    if (searchEntries) return Promise.resolve(searchEntries);
    if (searchLoading) return searchLoading;
    // Use the existing reviewed pupil search feed, including its explicit
    // audience decisions, instead of downloading the staff index here.
    const source = pupilPage ? '/data/domain-catalogue.json' : '/data/mbm-unified-search.json';
    searchLoading = fetch(source, { credentials: 'same-origin' })
      .then(res => (res.ok ? res.json() : Promise.reject()))
      .then(data => {
        if (!pupilPage) return data.entries.filter(item => searchRoute(item?.route));
        return data.pupils.filter(item => item?.safeForPupils === true && searchRoute(item.route)
          && (item.route.startsWith('/') || data.externalRoutes?.includes(item.route))).map(item => ({
          title: item.title, route: item.route, meta: item.subject,
          kind: archive.test(item.route) ? 'packs' : 'lessons',
          hay: [item.title, item.subject, item.description, ...(item.keywords || [])].join(' '),
        }));
      })
      .catch(fallbackEntries)
      .then(entries => {
        searchEntries = entries;
        return entries;
      });
    return searchLoading;
  }

  function quickMatches(query, kind) {
    const current = (searchEntries || []).filter(item => !kind || item.kind === kind);
    if (!query || pupilPage) return current.filter(item => tokensMatch(item.hay || (item.title + ' ' + item.meta), query));
    const rows = new Map();
    const wordsInQuery = words(query);
    function add(item, score) {
      if (!score || !searchRoute(item.route)) return;
      if (score > (rows.get(item.route)?.score || 0)) rows.set(item.route, {item, score});
    }
    if (current.length && (!kind || kind === 'tools')) {
      // Supplemental routes appear only with a query. No change to the
      // approved pupil feed, empty-state census or offline page fallback.
      const extras = [
        ['/spring-1/', 'Spring 1'],
        ['/artsaward/', 'Arts evidence studio'],
        ['/asdan/moderation-lab/', 'Moderation lab'],
        ['/evidence-binder/moderator-pro/', 'Evidence Binder · Moderator Pro'],
      ];
      for (const [route, title] of extras) {
        add({route, title, kind: 'tools', meta: 'Classroom tools'}, toolScore(route, title, '', query));
      }
      const staff = staffMatches(query);
      const teacher = /^\/(for\/teachers|teach)\//.test(location.pathname) ||
        document.querySelector('[data-staff-shortcuts][aria-pressed="true"], main[data-sw2-apps-hub] .seg[data-aud="t"][aria-pressed="true"]');
      if (teacher) {
        for (const [route, title] of staff) add({route, title, kind: 'tools', meta: 'Staff shortcut'}, 95);
      } else if (staff.length) {
        add({route: '/tools/?q=' + encodeURIComponent(query), title: 'Staff shortcuts', kind: 'tools',
          meta: 'Choose Staff shortcuts for ' + staff[0][1]}, 95);
      }
    }
    const hasStage = current.some(item => item.route === APPS + 'StageSightlineStudio.html');
    for (const item of current) {
      if (hasStage && item.route === APPS + 'ChoreoStudio.html') continue;
      if (item.kind === 'tools') add(item, toolScore(item.route, item.title, item.hay || item.meta, query));
      else {
        const hay = item.hay || (item.title + ' ' + item.meta);
        // Keep lesson synonyms and code search, without substring accidents
        // such as "late" in "isolate" competing with the rejoin action.
        const titleWords = words(item.title);
        const hayWords = words(hay);
        const matches = (list, word) => list.some(w => w === word || (word.length >= 3 && w.startsWith(word)));
        if (wordsInQuery.length && wordsInQuery.every(t => matches(titleWords, t))) add(item, 75);
        else if (wordsInQuery.length && wordsInQuery.every(t => matches(hayWords, t) ||
          (Array.isArray(SYNONYMS[t]) && SYNONYMS[t].some(s => hayWords.includes(s))) ||
          (t.length <= 30 && fuzzyWordMatch(hayWords, t)))) add(item, 10);
      }
    }
    return [...rows.values()].sort((a, b) => b.score - a.score).map(row => row.item);
  }

  function ensureCmdDialog() {
    let dlg = document.getElementById('edu-cmd-dialog');
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.id = 'edu-cmd-dialog';
    dlg.className = 'edu-cmd-dialog';
    dlg.setAttribute('aria-labelledby', 'edu-cmd-title');
    dlg.innerHTML =
      '<div class="edu-cmd-wrap">' +
      '<div class="edu-cmd-top"><h2 id="edu-cmd-title">Quick find</h2>' +
      '<button type="button" class="edu-cmd-close" id="edu-cmd-close">Close</button></div>' +
      '<label class="sr-only" for="edu-cmd-input">Search lessons, resources and tools</label>' +
      '<input id="edu-cmd-input" class="edu-cmd-input" type="search" autocomplete="off" spellcheck="false" placeholder="Type a topic, week, subject or tool…">' +
      '<div class="edu-cmd-chips" role="group" aria-label="Filter quick find">' +
      '<button type="button" class="edu-cmd-chip" data-cmd-kind="" aria-pressed="true">All</button>' +
      '<button type="button" class="edu-cmd-chip" data-cmd-kind="lessons" aria-pressed="false">Lessons</button>' +
      '<button type="button" class="edu-cmd-chip" data-cmd-kind="packs" aria-pressed="false">Packs</button>' +
      '<button type="button" class="edu-cmd-chip" data-cmd-kind="tools" aria-pressed="false">Tools &amp; Studios</button>' +
      '</div>' +
      '<p class="edu-cmd-status" id="edu-cmd-status" aria-live="polite"></p>' +
      '<ul class="edu-cmd-list" id="edu-cmd-list"></ul>' +
      '</div>';
    document.body.appendChild(dlg);

    const input = dlg.querySelector('#edu-cmd-input');
    const closeBtn = dlg.querySelector('#edu-cmd-close');
    const status = dlg.querySelector('#edu-cmd-status');
    const listEl = dlg.querySelector('#edu-cmd-list');

    function renderResults() {
      const q = (input.value || '').trim();
      const rows = quickMatches(q, cmdKind);
      const shown = rows.slice(0, 12);
      status.textContent = !searchEntries?.length ? 'Quick find is unavailable. Please use the page search.' : q ? `${rows.length} matches${rows.length > 12 ? ' (showing first 12)' : ''}` : `${rows.length} items indexed`;
      if (q && searchEntries?.length && !rows.length) status.textContent = pupilPage || cmdKind === 'lessons' || cmdKind === 'packs' ? 'No matches. Try a subject or a shorter word.' : 'No matches. Try seating, lesson timer or merge PDF.';
      listEl.replaceChildren();
      shown.forEach(item => {
        const li = document.createElement('li');
        li.className = 'edu-cmd-item';
        const a = document.createElement('a');
        a.href = item.route;
        if (item.route.startsWith('https://')) a.rel = 'noreferrer external';
        const strong = document.createElement('strong');
        strong.textContent = item.title;
        const small = document.createElement('small');
        small.textContent = item.meta || item.route;
        a.appendChild(strong);
        a.appendChild(small);
        li.appendChild(a);
        listEl.appendChild(li);
      });
    }

    input.addEventListener('input', renderResults);
    dlg.querySelectorAll('.edu-cmd-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        cmdKind = chip.getAttribute('data-cmd-kind') || '';
        dlg.querySelectorAll('.edu-cmd-chip').forEach(c => {
          c.setAttribute('aria-pressed', String(c === chip));
        });
        renderResults();
      });
    });
    const hideCmd = () => {
      if (typeof dlg.close === 'function' && dlg.open) dlg.close();
      else {
        dlg.removeAttribute('open');
        if (lastOpener && lastOpener.isConnected) lastOpener.focus();
      }
    };
    closeBtn.addEventListener('click', hideCmd);
    dlg.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        hideCmd();
      }
    });
    dlg.addEventListener('click', e => {
      if (e.target === dlg) hideCmd();
    });
    dlg.addEventListener('close', () => {
      if (lastOpener && lastOpener.isConnected) lastOpener.focus();
    });
    dlg._renderResults = renderResults;
    return dlg;
  }

  function openCmd(opener) {
    lastOpener = opener || document.activeElement;
    const dlg = ensureCmdDialog();
    if (!dlg.open) {
      if (typeof dlg.showModal === 'function') {
        try { dlg.showModal(); } catch (_) { dlg.setAttribute('open', ''); }
      } else {
        dlg.setAttribute('open', '');
      }
    }
    const status = dlg.querySelector('#edu-cmd-status');
    status.textContent = 'Loading quick find…';
    dlg.querySelector('#edu-cmd-input').focus();
    loadUnifiedEntries().then(() => dlg._renderResults());
  }

  // Site-wide Ctrl/Cmd+K and non-destructive / keyboard shortcuts.
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openCmd(document.activeElement);
      return;
    }
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.key !== '/') return;
    const active = document.activeElement;
    if (active && (/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName) || active.isContentEditable)) return;
    if (document.querySelector('dialog[open]') || menu.open) return;
    const localSearch = document.querySelector('#search, #tq, #rxSearch, #teachers-q, #pupils-q, #teach-search, #teach-results-query, #resource-q, #gv-search');
    if (localSearch && localSearch.offsetParent !== null) {
      event.preventDefault();
      localSearch.scrollIntoView({ block: 'center' });
      localSearch.focus();
    } else {
      event.preventDefault();
      openCmd(active);
    }
  });

  // Collapsible Snake-Side Wayfinder Rail on workspace/catalogue surfaces.
  const normPath = location.pathname.replace(/index\.html$/i, '');
  const RAIL_ROUTES = ['/Lessons/', '/Lessons/subject.html', '/resources/', '/tools/', '/teach/'];
  if (RAIL_ROUTES.includes(normPath)) {
    const rail = document.createElement('aside');
    rail.id = 'edu-snake-rail';
    rail.className = 'edu-snake-rail';
    rail.setAttribute('aria-label', 'Wayfinder and quick navigation');
    rail.innerHTML =
      '<div class="edu-snake-bar">' +
      '<button type="button" class="edu-snake-fab" id="edu-snake-toggle" aria-expanded="false" aria-controls="edu-snake-panel">Wayfinder</button>' +
      '<button type="button" class="edu-snake-fab" id="edu-cmd-open" aria-haspopup="dialog">Quick find</button>' +
      '</div>' +
      '<div class="edu-snake-panel" id="edu-snake-panel" hidden>' +
      '<div class="snake-head"><p class="snake-title">Wayfinder</p>' +
      '<button type="button" class="snake-close" id="edu-snake-close">Close</button></div>' +
      '<div class="snake-sec"><p class="snake-h">Subjects &amp; areas</p>' +
      '<div class="snake-links">' +
      '<a href="/Lessons/">All lessons</a>' +
      '<a href="/Lessons/subject.html?subject=science">Science</a>' +
      '<a href="/Lessons/subject.html?subject=humanities-re">Humanities &amp; RE</a>' +
      '<a href="/Lessons/subject.html?subject=art-studio">Art Studio</a>' +
      '<a href="/Lessons/subject.html?subject=lifeskills">Lifeskills</a>' +
      '<a href="/resources/">Resources</a>' +
      '<a href="/tools/">Tools</a>' +
      '<a href="/Matt-s-Apps-/">Studios</a>' +
      '<a href="/teach/">Workspace</a>' +
      '</div></div>' +
      '<div class="snake-sec" id="snake-pathway-sec" hidden><p class="snake-h">Pathway bridge</p><div class="snake-links" id="snake-pathways"></div></div>' +
      '<div class="snake-sec" id="snake-week-sec" hidden><p class="snake-h">Half-term snake track</p><div class="snake-weeks" id="snake-weeks"></div></div>' +
      '<div class="snake-sec" id="snake-recent-sec" hidden><p class="snake-h">Pick up where you left off</p><div class="snake-links" id="snake-recent"></div></div>' +
      '</div>';
    header.insertAdjacentElement('afterend', rail);

    const toggleBtn = rail.querySelector('#edu-snake-toggle');
    const closeBtn = rail.querySelector('#edu-snake-close');
    const panel = rail.querySelector('#edu-snake-panel');
    const cmdBtn = rail.querySelector('#edu-cmd-open');

    function setRailOpen(open, restoreFocus) {
      panel.hidden = !open;
      toggleBtn.setAttribute('aria-expanded', String(open));
      if (open) {
        syncRailState();
        closeBtn.focus();
      } else if (restoreFocus) {
        toggleBtn.focus();
      }
    }

    function syncRailState() {
      const currentHref = location.pathname + location.search;
      rail.querySelectorAll('.snake-links a[href]').forEach(a => {
        const href = a.getAttribute('href');
        const active = href === currentHref || (normPath === '/Lessons/' && href === '/Lessons/') || (!location.search && href === normPath);
        if (active) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });

      const segTabs = [...document.querySelectorAll('#seg [role="tab"]')];
      const pwSec = rail.querySelector('#snake-pathway-sec');
      const pwBox = rail.querySelector('#snake-pathways');
      if (segTabs.length) {
        pwSec.hidden = false;
        pwBox.replaceChildren();
        const names = { BUILD: 'BASE · Build', GROW: 'TRACK · Grow', LAUNCH: 'SUMMIT · Launch', ALL: 'All' };
        segTabs.forEach(tab => {
          const btn = document.createElement('button');
          btn.type = 'button';
          const key = tab.dataset.pathway || '';
          btn.textContent = names[key] || tab.textContent.trim();
          btn.setAttribute('aria-pressed', tab.getAttribute('aria-selected') || 'false');
          btn.addEventListener('click', () => { tab.click(); syncRailState(); });
          pwBox.appendChild(btn);
        });
      } else {
        pwSec.hidden = true;
      }

      const wkBtns = [...document.querySelectorAll('#sci-weeks button[data-week-filter]')];
      const wkSec = rail.querySelector('#snake-week-sec');
      const wkBox = rail.querySelector('#snake-weeks');
      if (wkBtns.length > 1) {
        wkSec.hidden = false;
        wkBox.replaceChildren();
        const specific = wkBtns.filter(b => b.getAttribute('data-week-filter'));
        for (let i = 0; i < specific.length; i += 3) {
          const row = document.createElement('div');
          row.className = 'snake-row' + ((Math.floor(i / 3) % 2 === 1) ? ' snake-row-rev' : '');
          specific.slice(i, i + 3).forEach(srcBtn => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'snake-wk-btn';
            b.textContent = srcBtn.textContent.replace(/^.*?·\s*/, '').trim() || srcBtn.textContent.trim();
            b.setAttribute('aria-label', srcBtn.textContent.trim());
            b.setAttribute('aria-pressed', srcBtn.getAttribute('aria-pressed') || 'false');
            b.addEventListener('click', () => { srcBtn.click(); syncRailState(); });
            row.appendChild(b);
          });
          wkBox.appendChild(row);
        }
      } else {
        wkSec.hidden = true;
      }

      const recSec = rail.querySelector('#snake-recent-sec');
      const recBox = rail.querySelector('#snake-recent');
      let recentList = [];
      try { recentList = JSON.parse(safeStorageGet(RECENT_KEY) || '[]'); } catch (_) { recentList = []; }
      const firstRecent = Array.isArray(recentList) ? recentList.find(p => typeof p === 'string' && p && !/^(?:javascript|data):/i.test(p)) : '';
      if (firstRecent) {
        recSec.hidden = false;
        recBox.replaceChildren();
        const a = document.createElement('a');
        a.href = firstRecent.startsWith('/') ? firstRecent : '/Lessons/' + firstRecent.replace(/^\/+/, '');
        const cleanTitle = decodeURIComponent(firstRecent.split('/').pop().replace(/\.[^.]+$/, '')).replace(/[_-]+/g, ' ');
        a.textContent = cleanTitle || 'Resume last lesson';
        recBox.appendChild(a);
      } else {
        recSec.hidden = true;
      }
    }

    toggleBtn.addEventListener('click', () => setRailOpen(panel.hidden, false));
    closeBtn.addEventListener('click', () => setRailOpen(false, true));
    cmdBtn.addEventListener('click', () => openCmd(cmdBtn));
    rail.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !panel.hidden) {
        e.preventDefault();
        setRailOpen(false, true);
      }
    });
  }
})();
