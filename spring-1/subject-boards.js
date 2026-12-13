// This subject page is shared by two publications. The catalogue owns its
// existing packs and editions. These links open boards owned by the main site.
(() => {
  'use strict';
  const hub = window.MBM_HUB;
  const rows = document.getElementById('rows');
  const tabs = document.getElementById('seg');
  if (!hub || !rows || !tabs || document.getElementById('spring-boards')) return;

  // Shown with no week filter: this teaching week of Spring 1 (term starts Mon 4 Jan 2027),
  // kept within the weeks that have boards.
  const weekLabel = n => 'Spring 1 · Week ' + n;
  // Code, subject routes, subject label, pathway, lesson number, title,
  // optional previous edition, reserve flag, subject search words and week.
  const boards = [
    ["ART_BUILD_S1_W01_P1", ["art-studio"], "Art", "BUILD", 1, "The colour of waiting", null, false, "I can use a colour change to suggest a feeling.", 1],
    ["ART_BUILD_S1_W01_P2", ["art-studio"], "Art", "BUILD", 2, "A score for a folded door", null, false, "I can join a sound and a colour cue to suggest a feeling.", 1],
    ["ART_GROW_S1_W01_P1", ["art-studio"], "Art", "GROW", 1, "What keeps moving?", null, false, "I can test how a repeated form can suggest resilience through change.", 1],
    ["ART_GROW_S1_W01_P2", ["art-studio"], "Art", "GROW", 2, "A change in the body's line", null, false, "I can make and review a sequence that suggests resilience.", 1],
    ["BUILD_RE_S1_W01", ["humanities-re"], "RE", "BUILD", 1, "How can a story show care?", null, false, "To be able to… find care in a story.", 1],
    ["CAREERS_BUILD_S1_W01", ["x-careers"], "Careers", "BUILD", 1, "Keep a spending diary", null, false, "I can track what went out and what stayed in a purse.", 1],
    ["CAREERS_LAUNCH_S1_W01", ["x-careers"], "Careers", "LAUNCH", 1, "Workplace Expectations & Behaviours", null, false, "Plan reliable shift arrival buffers and apply workplace dress, device, privacy and absence-call standards.", 1],
    ["CHALLENGE_ALL_S1_W01", ["lifeskills"], "Challenge", "ALL", 1, "Budget a £12.00 Kit Tray & Set Your Challenge Goal", null, false, "Complete a practical £12.00 classroom kit-budgeting challenge using practice coins and notes, prove exact change, and set one checkable Challenge award goal.", 1],
    ["COMMUNITY_GROW_S1_W01_L1", ["x-community-projects"], "Community Projects", "GROW", 1, "Review our project", null, false, "Review my own project work and use proof to choose one thing to keep or check.", 1],
    ["COMMUNITY_GROW_S1_W01_L2", ["x-community-projects"], "Community Projects", "GROW", 2, "Refresh our project focus", null, true, "Compare two ways to meet a real need and put my reasoned proposal to the group.", 1],
    ["DT_LAUNCH_S1_W01", ["x-dt", "lifeskills"], "Design and technology", "LAUNCH", 1, "Two bowls, one budget", null, false, "I can plan two balanced bowls and check their cost against a limit.", 1],
    ["GROW_RE_S1_W01", ["humanities-re"], "RE", "GROW", 1, "How can beliefs help when a plan must change?", null, false, "To be able to explain how a belief can help someone face change.", 1],
    ["HOSP_LAUNCH_S1_W01_L1", ["lifeskills"], "Hospitality", "LAUNCH", 1, "Follow the order", null, false, "I can illustrate how four different businesses get food and drink to a guest.", 1],
    ["HOSP_LAUNCH_S1_W01_L2", ["lifeskills"], "Hospitality", "LAUNCH", 2, "Read four menus", null, false, "I can compare the food types and drinks at four places and recommend an item for the café car.", 1],
    ["HUM_BUILD_S1_W01", ["humanities-re"], "Humanities", "BUILD", 1, "My week in three moments", "Humanities/BUILD_W14-W20_2026-27/BUILD_HUM_W15_My_Week_Timeline_and_Caring_Stories.html", false, "I can put three events from a week in order and tell what happened before or after.", 1],
    ["HUM_GROW_S1_W01", ["humanities-re"], "Humanities", "GROW", 1, "Protest and Rights Chronology", "Humanities/GROW_W15-W20_2026-27/GROW_HUM_W15_Rights_Timeline_and_Belief_Resilience.html", false, "Place key protest and rights events on a timeline accurately using centuries, exact year intervals, and chronological reasoning.", 1],
    ["HUM_LAUNCH_S1_W01", ["humanities-re"], "Humanities", "LAUNCH", 1, "Causes of the First World War (1914)", "Humanities/LAUNCH_W15-W20_2026-27/LAUNCH_HUM_W15_Conflict_Causes_and_Ethical_Decisions.html", false, "Explain how long-term European tensions and the June 1914 trigger interacted to cause the First World War.", 1],
    ["ICT_LAUNCH_S1_W01", ["x-ict"], "ICT", "LAUNCH", 1, "Which shelf needs attention?", null, false, "I can enter stock data, sort whole records and use the result to brief the desk.", 1],
    ["PSHE_GROW_S1_W01", ["lifeskills"], "PSHE", "GROW", 1, "Recognising Emotions & Healthy Ways to Manage Stress", null, false, "Recognise early emotion and body cues of stress in fictional cases, and build a practical reset plan.", 1],
    ["RSE_LAUNCH_S1_W01", ["x-rse"], "RSE", "LAUNCH", 1, "Wellbeing, Resilience & Mental Health Indicators", null, false, "Read sleep, workload and mood indicators in post-16 transition logs, separate temporary pressure from persistent strain, and set protective anchors and early support routes.", 1],
    ["RSHE_BUILD_S1_W01", ["x-rshe"], "RSHE", "BUILD", 1, "Signs of a Healthy Relationship", null, false, "Recognise what a healthy relationship feels like, separate healthy signs from warning signs, and know when to tell a trusted adult.", 1],
    ["SCI_BUILD_S1_W01_P1", ["science"], "Science", "BUILD", 1, "How Fossils Form and a Collector's Fieldwork", "Science/Build/W14-W20_2026-27/SCI_B_W15A_Fossil_Formation_Story_Explore.html", false, "Describe how fossils can form inside ancient sedimentary rock layers and link coastal cliff erosion to the collector's fieldwork.", 1],
    ["SCI_BUILD_S1_W01_P2", ["science"], "Science", "BUILD", 2, "Types of Fossils and a Collector's Scientific Records", "Science/Build/W14-W20_2026-27/SCI_B_W15B_Fossil_Formation_Evidence_Do.html", false, "Distinguish body and trace fossils from mould and cast preservation forms accurately, and use field evidence to explain the collector's scientific work.", 1],
    ["SCI_GROW_S1_W01_P1", ["science"], "Science", "GROW", 1, "Compare materials: hardness and conductivity", "Science/Grow/W15-W20_2026-27/SCI_G_W15A_Materials_Properties_Explore.html", false, "To test and compare scratch hardness and electrical or thermal conductivity fairly, then group materials in a two-property table.", 1],
    ["SCI_GROW_S1_W01_P2", ["science"], "Science", "GROW", 2, "Group materials: solubility and three-property specs", "Science/Grow/W15-W20_2026-27/SCI_G_W15B_Materials_Properties_Evidence_Do.html", false, "To test solubility fairly in water and combine hardness, conductivity and solubility evidence to group materials and judge which option meets a job brief.", 1],
    ["SCI_LAUNCH_S1_W01_L1", ["science"], "Science", "LAUNCH", 1, "Variation and natural selection", "Science/Launch/W15-W20_2026-27/SCI_L_W15L1_Variation_and_Natural_Selection_Introduce.html", false, "To explain how inherited traits can spread across a population over many generations using a five-link chain, source clues, and model limits.", 1],
    ["SCI_LAUNCH_S1_W01_L2", ["science"], "Science", "LAUNCH", 2, "Natural selection evidence", "Science/Launch/W15-W20_2026-27/SCI_L_W15L2_Natural_Selection_Evidence_Explore.html", false, "To read a population frequency trend accurately, keep observations separate from explanations, compare two sources using exact locators, and state limits and checks.", 1],
    ["SCI_LAUNCH_S1_W01_L3", ["science"], "Science", "LAUNCH", 3, "Natural selection explanation", "Science/Launch/W15-W20_2026-27/SCI_L_W15L3_Natural_Selection_Explanation_Do.html", false, "To build a connected five-link natural selection explanation backed by exact source locators, audit and repair common myths, and state an explicit uncertainty.", 1],
    ["VOC_BUILD_S1_W01", ["lifeskills"], "Vocational", "BUILD", 1, "My choice and my reason", null, false, "To compare a folder with a flap and a low open tray for keeping, sliding and finding two plain sheets, make a real choice with a practical reason, trial it, and review honestly.", 1],
    ["ART_BUILD_S1_W02_P1", ["art-studio"], "Art", "BUILD", 1, "Give a paper figure a mood", null, false, "I can use a shape or posture to suggest a fictional emotion.", 2],
    ["ART_BUILD_S1_W02_P2", ["art-studio"], "Art", "BUILD", 2, "Make a feeling turn", null, false, "I can make and review a two-part emotion scene.", 2],
    ["ART_GROW_S1_W02_P1", ["art-studio"], "Art", "GROW", 1, "Control the graphite edge", null, false, "I can practise mark control and record how I made a repeatable effect.", 2],
    ["ART_GROW_S1_W02_P2", ["art-studio"], "Art", "GROW", 2, "A skill score another maker can read", null, false, "I can develop control of a repeated rhythm and log a usable performance cue.", 2],
    ["BUILD_RE_S1_W02", ["humanities-re"], "RE", "BUILD", 1, "How can we choose a fair act?", null, false, "To be able to… talk about right and wrong acts.", 2],
    ["CAREERS_BUILD_S1_W02", ["x-careers"], "Careers", "BUILD", 1, "Get to work on time", null, false, "I can work back from a shift to find when to leave.", 2],
    ["CAREERS_LAUNCH_S1_W02", ["x-careers"], "Careers", "LAUNCH", 1, "Health & Safety at Work", null, false, "Identify workplace hazards, read the safety sign categories in the guide accurately, apply safe trainee controls without touching live faults, and report to a supervisor.", 2],
    ["CHALLENGE_ALL_S1_W02", ["lifeskills"], "Challenge", "ALL", 1, "Solve a 20 cm Card-Bridge Load Challenge & Map the Plan", null, false, "Solve a practical 20 cm card-bridge load problem within strict classroom kit limits, improve after Test 1, and map a 4-step community project plan.", 2],
    ["COMMUNITY_GROW_S1_W02_L1", ["x-community-projects"], "Community Projects", "GROW", 1, "Choose a goal that fits", null, false, "Choose a useful draft goal that fits a need and the conditions we can check today.", 2],
    ["COMMUNITY_GROW_S1_W02_L2", ["x-community-projects"], "Community Projects", "GROW", 2, "Make our goal clear", null, false, "Refine my first goal with a partner so the action, scope, role and review are clear.", 2],
    ["DT_LAUNCH_S1_W02", ["x-dt", "lifeskills"], "Design and technology", "LAUNCH", 1, "Fold a safe cold wrap", null, false, "I can prepare a cold wrap in three steps and explain a safety check.", 2],
    ["GROW_RE_S1_W02", ["humanities-re"], "RE", "GROW", 1, "How does one faith account link hardship and hope?", null, false, "To be able to explain how one faith account links hardship and hope.", 2],
    ["HOSP_LAUNCH_S1_W02_L1", ["lifeskills"], "Hospitality", "LAUNCH", 1, "Spot the route from risk to food", null, false, "I can mark presentation and hygiene risks in a scene and pair each fix with its reason.", 2],
    ["HOSP_LAUNCH_S1_W02_L2", ["lifeskills"], "Hospitality", "LAUNCH", 2, "Make the camera prove it", null, false, "I can make and label contrasting images that show a hygiene change and a presentation change.", 2],
    ["HUM_BUILD_S1_W02", ["humanities-re"], "Humanities", "BUILD", 1, "Two phones, one job", null, false, "I can compare an older and a newer object using one thing I can see on each.", 2],
    ["HUM_GROW_S1_W02", ["humanities-re"], "Humanities", "GROW", 1, "Investigating Campaigns Through Sources", null, false, "Use primary and secondary sources to investigate a campaign for rights and change, checking provenance, viewpoint, and usefulness.", 2],
    ["HUM_LAUNCH_S1_W02", ["humanities-re"], "Humanities", "LAUNCH", 1, "Studying the Holocaust Sensitively", null, false, "Study the history of the Holocaust accurately and sensitively, explaining key 1933–1945 stages and why 27 January is marked.", 2],
    ["ICT_LAUNCH_S1_W02", ["x-ict"], "ICT", "LAUNCH", 1, "Make the totals visible", null, false, "I can use cell references to calculate totals and make a chart the desk reader can check.", 2],
    ["PSHE_GROW_S1_W02", ["lifeskills"], "PSHE", "GROW", 1, "Building Personal Resilience & a Growth Mindset", null, false, "Reframe fixed-mindset setback statements in fictional cases and select specific practice strategies that build resilience.", 2],
    ["RSE_LAUNCH_S1_W02", ["x-rse"], "RSE", "LAUNCH", 1, "Managing Stress, Timetables & Transition Change", null, false, "Total real travel, study and routine commitments during post-16 change, expose zero-margin pinch points, and redesign schedules with calm buffers, rest breaks and early advisor check-ins.", 2],
    ["RSHE_BUILD_S1_W02", ["x-rshe"], "RSHE", "BUILD", 1, "Safe and Unsafe Touch Rules", null, false, "Identify safe and unsafe touch using four clear taught rules and state the calm 3-step trusted-adult safety action.", 2],
    ["SCI_BUILD_S1_W02", ["science"], "Science", "BUILD", 1, "Fossil clues and evidence", null, false, "Use fossil records to separate a visible clue from an idea and an unknown.", 2],
    ["SCI_BUILD_S1_W02_P2", ["science"], "Science", "BUILD", 2, "Reading Fossil Evidence and Its Limits", null, false, "Draw disciplined, evidence-backed inferences from fossil features and rock layers while stating clear limitations and what extra evidence would strengthen a claim.", 2],
    ["SCI_GROW_S1_W02_P1", ["science"], "Science", "GROW", 1, "Dissolving and getting a solid back", null, false, "Classify three mixture records, control the test and plan safe recovery.", 2],
    ["SCI_GROW_S1_W02_P2", ["science"], "Science", "GROW", 2, "Getting the solid back", null, false, "Predict and investigate solid recovery from solution using gram mass records, conservation reasoning, and experimental limits.", 2],
    ["SCI_LAUNCH_S1_W02_L1", ["science"], "Science", "LAUNCH", 1, "Reading evolution evidence", null, false, "To read evolution trait graphs using exact values and percentage-point units, separate trends from unproven causes, and state sampling and mechanism limits.", 2],
    ["SCI_LAUNCH_S1_W02_L2", ["science"], "Science", "LAUNCH", 2, "Compare counts and shares", null, false, "Calculate changes in sample counts and shares and qualify a claim about evolution.", 2],
    ["SCI_LAUNCH_S1_W02_L3", ["science"], "Science", "LAUNCH", 3, "An evidence-based evolution account", null, false, "Write a bounded evolution account citing exact source locators and units, separating trend from cause, and stating open verification checks.", 2],
    ["VOC_BUILD_S1_W02", ["lifeskills"], "Vocational", "BUILD", 1, "One task with a partner", null, false, "To plan agreed accessible parts with a partner, use polite requests and replies, and jointly check one shared work tray (2 sheets, 2 pencils, 1 help card).", 2]
  ].map(([code, routes, subject, pathway, sequence, title, previous, reserve, words, wk]) => ({
    code, routes, subject, pathway, sequence, title, previous, reserve, week: weekLabel(wk), wk,
    href: '/spring-1/' + code + '/index.html', halfTerm: 'Spring 1',
    keywords: [weekLabel(wk), 'Week ' + wk, 'Lesson ' + sequence, words, reserve ? 'Reserve' : '']
  }));
  const landed = Math.max(...boards.map(b => b.wk));
  const today = Math.floor((Date.now() - Date.UTC(2027, 0, 4)) / 604800000) + 1;
  const current = weekLabel(Math.min(Math.max(today, 1), landed));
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
    title.textContent = board.title;
    for (const a of [open, prior, title]) {
      if (a.closest('.acc-body[hidden]')) a.tabIndex = -1;
    }
  }

  // The catalogue re-creates these controls when a filter or a tab changes.
  // Use its own week action for subjects without a previous Week 1 edition.
  function weekButton(weeks, selected) {
    const bar = document.getElementById('sci-weeks');
    if (!bar) return;
    for (const extra of bar.querySelectorAll('[data-board-week]')) {
      if (!weeks.includes(extra.dataset.weekFilter)) extra.remove();
    }
    for (const week of weeks) {
      if (Array.from(bar.children).some(b => b.dataset.weekFilter === week)) continue;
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
      const later = Array.from(bar.children).find(t => /^(Spring 2|Summer)/.test(t.dataset.weekFilter || '') ||
        (/^Spring 1 · Week (\d+)$/.test(t.dataset.weekFilter || '') && +RegExp.$1 > +week.split(' ').pop()));
      bar.insertBefore(b, later || null);
    }
    if (weeks.length) bar.hidden = false;
  }

  function render() {
    const active = tabs.querySelector('[data-pathway][aria-selected="true"]');
    if (!active) { panel.hidden = true; return; }
    const pathway = active.dataset.pathway;
    const p = new URLSearchParams(location.search);
    const slug = hub.slugForQuery(p.get('subject') || '');
    const pool = boards.filter(b => b.routes.includes(slug) && (b.pathway === pathway || b.pathway === 'ALL'));
    const selected = p.get('week');
    weekButton(Array.from(new Set(pool.map(b => b.week))), selected);
    const week = selected || current;
    const allowed = !p.get('format') || p.get('format') === 'html';
    const eligible = allowed ? pool.filter(b => b.week === week).filter(b => {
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
