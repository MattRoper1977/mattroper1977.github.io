/* Tools filters run entirely on the rendered shelf. The usual public ?q=
   link and category survive a return trip. Staff mode lasts only on this page. */
(() => {
  'use strict';
  const form = document.querySelector('[data-tools-search]');
  if (!form) return;

  function start() {
    const finder = window.MBM_EDU_SEARCH;
    const drawer = document.getElementById('drawer');
    const input = document.getElementById('tq');
    const status = document.getElementById('tcount');
    const empty = document.getElementById('th-empty');
    const clear = document.getElementById('th-clear');
    const chips = [...drawer.querySelectorAll('.tchip')];
    const sections = [...drawer.querySelectorAll('[data-shelf-section]')];
    const groups = [...drawer.querySelectorAll('[data-group]')];
    const collections = drawer.querySelector('.th-collections');
    const nav = drawer.querySelector('.th-shelf-nav');
    const rows = [...drawer.querySelectorAll('.tcard')].map(li => {
      const anchor = li.querySelector('a');
      const title = li.querySelector('.th-card-title')?.firstChild?.textContent || anchor.textContent;
      return {li, title, route: anchor.pathname, home: li.parentNode, tool: anchor.classList.contains('th-card')};
    });
    const total = rows.filter(row => row.tool).length;
    const shortcuts = document.createElement('nav');
    shortcuts.setAttribute('aria-label', 'Quick actions');
    shortcuts.className = 'th-elsewhere';
    const actions = document.createElement('div');
    actions.className = 'th-elsewhere';
    const staff = document.createElement('button');
    staff.type = 'button';
    staff.dataset.staffShortcuts = '';
    staff.className = 'th-btn th-btn-outline';
    staff.textContent = 'Staff shortcuts';
    staff.setAttribute('aria-pressed', 'false');
    const ranked = document.createElement('ul');
    ranked.className = 'th-grid';
    ranked.setAttribute('aria-label', 'Matching tools');
    form.after(shortcuts, actions, ranked);
    if (finder?.toolScore) {
      for (const [file, label] of [['Classroom_Toolkit', 'Lesson timer'], ['Exit_Ticket', 'Exit ticket'], ['PDF_Studio', 'Merge PDF']]) {
        const path = '/Matt-s-Apps-/' + file + '.html';
        if (rows.some(row => row.route === path)) shortcuts.append(finder.toolLink(path, label, 'th-btn th-btn-outline'));
      }
      form.querySelector('.th-chips').append(staff);
    }

    let cat = '';
    function score(row, q) {
      if (cat && row.li.dataset.cat !== cat) return 0;
      if (!q) return 1;
      const detail = row.li.dataset.s || '';
      if (finder?.toolScore) return finder.toolScore(row.route, row.title, detail, q);
      // The raw shelf also works without the published navigation script.
      const tokens = detail.toLowerCase().split(/[^a-z0-9]+/);
      return q.split(/\s+/).every(word => tokens.includes(word)) ? 1 : 0;
    }

    function apply(updateUrl) {
      const q = input.value.toLowerCase().trim();
      chips.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === cat)));
      const matches = [];
      for (const row of rows) {
        const rank = score(row, q);
        row.li.hidden = !rank;
        if (rank && row.tool) matches.push({row, rank});
      }
      // Move the actual cards, never clones. Clearing restores group and tab order.
      if (q) {
        ranked.replaceChildren(...matches.sort((a, b) => b.rank - a.rank).map(item => item.row.li));
        for (const row of rows) if (!row.li.isConnected) row.home.append(row.li);
      } else {
        for (const row of rows) row.home.append(row.li);
      }
      ranked.hidden = !q || !matches.length;
      for (const group of groups) {
        const n = group.querySelectorAll('.tcard:not([hidden])').length;
        group.hidden = !n;
        group.querySelector('[data-group-count]').textContent = String(n);
      }
      collections.hidden = !collections.querySelector('.tcard:not([hidden])');
      for (const section of sections) section.hidden = !section.querySelector('.tcard:not([hidden])');
      nav.hidden = Boolean(q || cat);
      shortcuts.hidden = Boolean(q || cat);
      const active = staff.getAttribute('aria-pressed') === 'true';
      const staffHits = !cat && finder?.staffMatches ? finder.staffMatches(q) : [];
      actions.replaceChildren();
      if (active && staffHits.length) {
        actions.append('Staff only ');
        for (const [route, title] of staffHits) actions.append(finder.toolLink(route, title, 'th-btn th-btn-outline'));
      } else if (q && staffHits.length) {
        actions.textContent = 'Choose Staff shortcuts above for ' + staffHits.map(row => row[1]).join(' or ') + '.';
      }
      actions.hidden = !actions.childNodes.length;
      empty.hidden = Boolean(matches.length || staffHits.length || !collections.hidden);
      if (!empty.hidden) {
        empty.firstChild.textContent = cat ? 'No match in this category. Try All tools. ' : 'Try lesson timer, seating, science or merge PDF. ';
      }
      status.textContent = 'Showing ' + matches.length + ' of ' + total + ' tools' +
        (staffHits.length && q ? ' · ' + staffHits.length + ' staff shortcut' + (staffHits.length === 1 ? '' : 's') : '');
      if (updateUrl) {
        const url = new URL(location.href);
        for (const [key, value] of [['q', input.value.trim()], ['cat', cat]]) {
          if (value) url.searchParams.set(key, value);
          else url.searchParams.delete(key);
        }
        try { history.replaceState(history.state, '', url); } catch (_) { /* local file preview */ }
      }
    }
    function restore() {
      const params = new URL(location.href).searchParams;
      input.value = params.get('q') || '';
      cat = chips.some(b => b.dataset.cat === params.get('cat')) ? params.get('cat') : '';
      apply(false);
    }
    staff.addEventListener('click', () => {
      staff.setAttribute('aria-pressed', String(staff.getAttribute('aria-pressed') !== 'true'));
      apply(false);
    });
    chips.forEach(b => b.addEventListener('click', () => { cat = b.dataset.cat; apply(true); }));
    input.addEventListener('input', () => apply(true));
    form.addEventListener('submit', e => { e.preventDefault(); apply(true); input.focus(); });
    clear.addEventListener('click', () => { input.value = ''; cat = ''; apply(true); input.focus(); });
    window.addEventListener('popstate', restore);
    restore();
  }
  // The build loads the shared matcher as a deferred script after this one.
  if (document.readyState === 'complete') start();
  else document.addEventListener('DOMContentLoaded', start, {once: true});
})();
