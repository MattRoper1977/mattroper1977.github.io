// This subject page is shared by two publications. The catalogue owns its
// existing packs and editions. These links open boards owned by the main site.
(() => {
  'use strict';
  const hub = window.MBM_HUB;
  const rows = document.getElementById('rows');
  const tabs = document.getElementById('seg');
  if (!hub || !rows || !tabs || document.getElementById('spring-boards')) return;

  const week = 'Spring 1 · Week 1';
  // Code, subject routes, subject label, pathway, lesson number, title,
  // optional previous edition, reserve flag and subject search words.
  const boards = [
    ["ART_BUILD_S1_W01_P1", ["art-studio"], "Art", "BUILD", 1, "The colour of waiting", null, false, "I can use a colour change to suggest a feeling."],
    ["ART_BUILD_S1_W01_P2", ["art-studio"], "Art", "BUILD", 2, "A score for a folded door", null, false, "I can join a sound and a colour cue to suggest a feeling."],
    ["ART_GROW_S1_W01_P1", ["art-studio"], "Art", "GROW", 1, "What keeps moving?", null, false, "I can test how a repeated form can suggest resilience through change."],
    ["ART_GROW_S1_W01_P2", ["art-studio"], "Art", "GROW", 2, "A change in the body's line", null, false, "I can make and review a sequence that suggests resilience."],
    ["BUILD_RE_S1_W01", ["humanities-re"], "RE", "BUILD", 1, "How can a story show care?", null, false, "To be able to… find care in a story."],
    ["CAREERS_BUILD_S1_W01", ["x-careers"], "Careers", "BUILD", 1, "Keep a spending diary", null, false, "I can track what went out and what stayed in a purse."],
    ["CAREERS_LAUNCH_S1_W01", ["x-careers"], "Careers", "LAUNCH", 1, "Workplace Expectations & Behaviours", null, false, "Plan reliable shift arrival buffers and apply workplace dress, device, privacy and absence-call standards."],
    ["CHALLENGE_ALL_S1_W01", ["lifeskills"], "Challenge", "ALL", 1, "Budget a £12.00 Kit Tray & Set Your Challenge Goal", null, false, "Complete a practical £12.00 classroom kit-budgeting challenge using practice coins and notes, prove exact change, and set one checkable Challenge award goal."],
    ["COMMUNITY_GROW_S1_W01_L1", ["x-community-projects"], "Community Projects", "GROW", 1, "Review our project", null, false, "Review my own project work and use proof to choose one thing to keep or check."],
    ["COMMUNITY_GROW_S1_W01_L2", ["x-community-projects"], "Community Projects", "GROW", 2, "Refresh our project focus", null, true, "Compare two ways to meet a real need and put my reasoned proposal to the group."],
    ["DT_LAUNCH_S1_W01", ["x-dt", "lifeskills"], "Design and technology", "LAUNCH", 1, "Two bowls, one budget", null, false, "I can plan two balanced bowls and check their cost against a limit."],
    ["GROW_RE_S1_W01", ["humanities-re"], "RE", "GROW", 1, "How can beliefs help when a plan must change?", null, false, "To be able to explain how a belief can help someone face change."],
    ["HOSP_LAUNCH_S1_W01_L1", ["lifeskills"], "Hospitality", "LAUNCH", 1, "Follow the order", null, false, "I can illustrate how four different businesses get food and drink to a guest."],
    ["HOSP_LAUNCH_S1_W01_L2", ["lifeskills"], "Hospitality", "LAUNCH", 2, "Read four menus", null, false, "I can compare the food types and drinks at four places and recommend an item for the café car."],
    ["HUM_BUILD_S1_W01", ["humanities-re"], "Humanities", "BUILD", 1, "My week in three moments", "Humanities/BUILD_W14-W20_2026-27/BUILD_HUM_W15_My_Week_Timeline_and_Caring_Stories.html", false, "I can put three events from a week in order and tell what happened before or after."],
    ["HUM_GROW_S1_W01", ["humanities-re"], "Humanities", "GROW", 1, "Protest and Rights Chronology", "Humanities/GROW_W15-W20_2026-27/GROW_HUM_W15_Rights_Timeline_and_Belief_Resilience.html", false, "Place key protest and rights events on a timeline accurately using centuries, exact year intervals, and chronological reasoning."],
    ["HUM_LAUNCH_S1_W01", ["humanities-re"], "Humanities", "LAUNCH", 1, "Causes of the First World War (1914)", "Humanities/LAUNCH_W15-W20_2026-27/LAUNCH_HUM_W15_Conflict_Causes_and_Ethical_Decisions.html", false, "Explain how long-term European tensions and the June 1914 trigger interacted to cause the First World War."],
    ["ICT_LAUNCH_S1_W01", ["x-ict"], "ICT", "LAUNCH", 1, "Which shelf needs attention?", null, false, "I can enter stock data, sort whole records and use the result to brief the desk."],
    ["PSHE_GROW_S1_W01", ["lifeskills"], "PSHE", "GROW", 1, "Recognising Emotions & Healthy Ways to Manage Stress", null, false, "Recognise early emotion and body cues of stress in fictional cases, and build a practical reset plan."],
    ["RSE_LAUNCH_S1_W01", ["x-rse"], "RSE", "LAUNCH", 1, "Wellbeing, Resilience & Mental Health Indicators", null, false, "Read sleep, workload and mood indicators in post-16 transition logs, separate temporary pressure from persistent strain, and set protective anchors and early support routes."],
    ["RSHE_BUILD_S1_W01", ["x-rshe"], "RSHE", "BUILD", 1, "Signs of a Healthy Relationship", null, false, "Recognise what a healthy relationship feels like, separate healthy signs from warning signs, and know when to tell a trusted adult."],
    ["SCI_BUILD_S1_W01_P1", ["science"], "Science", "BUILD", 1, "Fossil Formation and Fieldwork", "Science/Build/W14-W20_2026-27/SCI_B_W15A_Fossil_Formation_Story_Explore.html", false, "Describe how fossils can form inside ancient sedimentary rock layers and link coastal cliff erosion to the collector's fieldwork at the coast."],
    ["SCI_BUILD_S1_W01_P2", ["science"], "Science", "BUILD", 2, "Types of Fossils and Field Records", "Science/Build/W14-W20_2026-27/SCI_B_W15B_Fossil_Formation_Evidence_Do.html", false, "Distinguish body and trace fossils from mould and cast preservation forms accurately, and use field evidence to explain the collector's scientific work."],
    ["SCI_GROW_S1_W01_P1", ["science"], "Science", "GROW", 1, "Compare materials: hardness and conductivity", "Science/Grow/W15-W20_2026-27/SCI_G_W15A_Materials_Properties_Explore.html", false, "To test and compare scratch hardness and electrical or thermal conductivity fairly, then group materials in a two-property table."],
    ["SCI_GROW_S1_W01_P2", ["science"], "Science", "GROW", 2, "Group materials: solubility and three-property specs", "Science/Grow/W15-W20_2026-27/SCI_G_W15B_Materials_Properties_Evidence_Do.html", false, "To test solubility fairly in water and combine hardness, conductivity and solubility evidence to group materials and judge which option meets a job brief."],
    ["SCI_LAUNCH_S1_W01_L1", ["science"], "Science", "LAUNCH", 1, "Variation and natural selection", "Science/Launch/W15-W20_2026-27/SCI_L_W15L1_Variation_and_Natural_Selection_Introduce.html", false, "To explain how inherited traits can spread across a population over many generations using a five-link chain, source clues, and model limits."],
    ["SCI_LAUNCH_S1_W01_L2", ["science"], "Science", "LAUNCH", 2, "Natural selection evidence", "Science/Launch/W15-W20_2026-27/SCI_L_W15L2_Natural_Selection_Evidence_Explore.html", false, "To read a population frequency trend accurately, keep observations separate from explanations, compare two sources using exact locators, and state limits and checks."],
    ["SCI_LAUNCH_S1_W01_L3", ["science"], "Science", "LAUNCH", 3, "Natural selection explanation", "Science/Launch/W15-W20_2026-27/SCI_L_W15L3_Natural_Selection_Explanation_Do.html", false, "To build a connected five-link natural selection explanation backed by exact source locators, audit and repair common myths, and state an explicit uncertainty."],
    ["VOC_BUILD_S1_W01", ["lifeskills"], "Vocational", "BUILD", 1, "My choice and my reason", null, false, "To compare a folder with a flap and a low open tray for keeping, sliding and finding two plain sheets, make a real choice with a practical reason, trial it, and review honestly."]
  ].map(([code, routes, subject, pathway, sequence, title, previous, reserve, words]) => ({
    code, routes, subject, pathway, sequence, title, previous, reserve,
    href: '/spring-1/' + code + '/index.html', halfTerm: 'Spring 1',
    keywords: [week, 'Week 1', 'Lesson ' + sequence, words, reserve ? 'Reserve' : '']
  }));
  const make = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const panel = make('section');
  panel.id = 'spring-boards';
  panel.hidden = true;
  panel.setAttribute('aria-labelledby', 'spring-boards-heading');
  tabs.after(panel);

  function linkTo(board) {
    const a = make('a');
    a.dataset.board = board.code;
    a.href = board.href;
    return a;
  }

  // Keep the catalogue's downloads and explicit access to its previous
  // edition on the exact matching card. Never match just by title or week.
  function pairCard(card, board) {
    const prior = card.querySelector('.lrow-acts a.go:not(.lcard-pack):not(.lesson-downloads)');
    const title = card.querySelector('a.lrow-title');
    if (!prior || !title || card.querySelector('a[data-board]')) return;
    const oldURL = new URL(board.previous, document.baseURI).href;
    if (prior.href !== oldURL || title.href !== oldURL) return;
    const open = linkTo(board);
    open.className = 'go';
    open.textContent = 'Open lesson';
    open.setAttribute('aria-label', 'Open lesson · ' + board.title);
    prior.before(open);
    prior.textContent = 'Earlier version';
    prior.setAttribute('aria-label', 'Earlier version · ' + title.textContent);
    prior.classList.add('previous-board');
    title.href = board.href;
    title.title = board.title;
    for (const a of [open, prior, title]) {
      if (a.closest('.acc-body[hidden]')) a.tabIndex = -1;
    }
  }

  // The catalogue re-creates these controls when a filter or a tab changes.
  // Use its own week action for subjects without a previous Week 1 edition.
  function weekButton(hasBoards, selected) {
    const bar = document.getElementById('sci-weeks');
    if (!bar) return;
    const extra = bar.querySelector('[data-board-week]');
    if (!hasBoards) {
      if (extra) extra.remove();
      return;
    }
    if (Array.from(bar.children).some(b => b.dataset.weekFilter === week)) return;
    if (!bar.children.length) {
      const all = make('button', 'All');
      all.type = 'button';
      all.dataset.weekFilter = '';
      all.setAttribute('aria-pressed', String(!selected));
      bar.append(all);
    }
    const b = make('button', week);
    b.type = 'button';
    b.dataset.weekFilter = week;
    b.dataset.boardWeek = '';
    b.setAttribute('aria-pressed', String(selected === week));
    const later = Array.from(bar.children).find(t => /^(Spring|Summer)/.test(t.dataset.weekFilter || ''));
    bar.insertBefore(b, later || null);
    bar.hidden = false;
  }

  function render() {
    const active = tabs.querySelector('[data-pathway][aria-selected="true"]');
    if (!active) { panel.hidden = true; return; }
    const pathway = active.dataset.pathway;
    const p = new URLSearchParams(location.search);
    const slug = hub.slugForQuery(p.get('subject') || '');
    const pool = boards.filter(b => b.routes.includes(slug) && (b.pathway === pathway || b.pathway === 'ALL'));
    const selected = p.get('week');
    weekButton(pool.length > 0, selected);
    const allowed = (!selected || selected === week) && (!p.get('format') || p.get('format') === 'html');
    const eligible = allowed ? pool.filter(b => {
      const old = b.previous && hub.state.rows.find(r => r._path === b.previous);
      return (!p.get('unit') || old?.unit === p.get('unit')) &&
        (!p.get('strand') || old?.strand === p.get('strand'));
    }) : [];
    const matches = hub.searchFilter(eligible, p.get('q') || '');
    const editions = new Map(eligible.filter(b => b.previous).map(b => [b.previous, b]));
    for (const card of rows.querySelectorAll('.lrow[data-resource-path]')) {
      const board = editions.get(card.dataset.resourcePath);
      if (board) pairCard(card, board);
    }
    panel.hidden = !matches.length;
    if (!matches.length) { panel.replaceChildren(); return; }

    const heading = make('h2', week);
    heading.id = 'spring-boards-heading';
    const label = pathway === 'ALL' ? 'All pathways' : hub.pathwayLabel(pathway);
    heading.append(make('span', label + ' · Full lesson boards'));
    const list = make('div', null, 'spring-links');
    for (const board of matches) {
      const a = linkTo(board);
      const marker = board.reserve ? 'Reserve' : board.pathway === 'ALL' ? 'All pathways' : 'Lesson ' + board.sequence;
      a.append(make('span', board.subject + ' · ' + marker), make('strong', board.title));
      const arrow = make('b', '→');
      arrow.setAttribute('aria-hidden', 'true');
      a.append(arrow);
      list.append(a);
    }
    panel.replaceChildren(heading, list);
    if (!rows.querySelector('.lrow')) {
      const empty = rows.querySelector('p.status');
      if (empty) empty.textContent = 'No additional catalogue resources match these filters.';
      const status = document.getElementById('status');
      if (status?.firstChild?.nodeType === 3) status.firstChild.nodeValue = 'Showing the matching boards above. ';
      const summary = document.getElementById('summary');
      if (summary) summary.textContent = matches.length === 1 ? '1 full lesson board' : matches.length + ' full lesson boards';
    }
  }

  // Observe the top-level list only. Card action changes are descendants,
  // and the subject controls live outside it, so this cannot trigger itself.
  new MutationObserver(render).observe(rows, { childList: true });
  render();
})();
