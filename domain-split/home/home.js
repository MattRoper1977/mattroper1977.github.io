/* Made by Matt — J93 Education Homepage pathway switch (home.js)
 * Progressive enhancement: reveals the flagship pathway switch and filters
 * the three pathway cards without animation, storage or key chords. The optional picker reads the public Spring hub.
 */
(function () {
  'use strict';

  // This is a board picker. The site-wide search and pack index stay in Resources.
  // Read the public Spring hub once. Never send a search term, name or credential.
  async function lessonPicker() {
    const mast = document.querySelector('.home-masthead');
    if (!mast || document.getElementById('board-picker') || !window.fetch) return;
    const reply = await fetch('/spring-1/', {credentials:'omit', redirect:'error', referrerPolicy:'no-referrer'});
    if (!reply.ok) return;
    const doc = new DOMParser().parseFromString(await reply.text(), 'text/html');
    const fold = s => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const seen = new Set(), boards = [];
    for (const a of doc.querySelectorAll('a.tile[data-code]')) {
      const {code, subject, week, lane} = a.dataset;
      const title = a.querySelector('strong')?.textContent.trim();
      if (!/^[A-Z_]+_S1_W0[1-6](?:_[LP][1-3])?$/.test(code) || seen.has(code) ||
          !title || !subject || !['BASE','TRACK','SUMMIT','ALL'].includes(lane) ||
          !/^[1-6]$/.test(week) || !code.includes('_W0'+week) ||
          a.getAttribute('href') !== './'+code+'/index.html') continue; // Leave out one bad tile, not the whole finder.
      seen.add(code);
      const words = [title, subject, lane, code, 'week '+week, 'w'+week,
        subject==='Design and technology'?'dt':'', a.querySelector('span')?.textContent].join(' ');
      boards.push({code, subject, week, lane, title, text:' '+fold(words)+' '});
    }
    // The build already holds the hub, the board table and the folders to one list, so any count is fine here.
    if (!boards.length) return;
    const subjects = [...new Set(boards.map(b=>b.subject))].sort();
    const weeks = [...new Set(boards.map(b=>b.week))].sort();
    const box = document.createElement('section');
    box.className = 'home-wrap find-board';
    box.id = 'board-picker';
    box.setAttribute('aria-labelledby','pick-board-title');
    // Only static artwork and controls are parsed as markup. All lesson text is plain text.
    box.innerHTML = `
      <div class="fb-banner">
        <div class="fb-label">Spring 1 <span aria-hidden="true">·</span> Lesson boards</div>
        <h2 id="pick-board-title">Find your <span>next lesson.</span></h2>
        <svg class="fb-art" viewBox="0 0 490 344" aria-hidden="true">
<defs><pattern id="fb-lines" x="0" y="0" width="17" height="17" patternUnits="userSpaceOnUse"><path stroke="#83acdc" stroke-width="1" fill="none" d="M17 0H0V17"/></pattern></defs>
<g fill="none" stroke="#172342" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
<path fill="#a4dfba" stroke="none" d="M131 86Q237-2 338 40T455 198Q453 327 247 310T64 193Q65 140 131 86Z"/>
<path d="M28 167Q-2 231 134 198T444 91Q506 49 406 47" stroke="#4d957c" stroke-width="2.8" stroke-dasharray="7 10"/>
<g transform="translate(111 65) rotate(-11 127 102)"><rect x="7" y="8" width="255" height="214" fill="#172342" rx="17"/><rect width="255" height="214" fill="#ffbd46" rx="17"/><path fill="#fffdf6" d="M20 14h210q11 0 11 11v166q0 8-11 8H20Z"/><path fill="url(#fb-lines)" stroke="none" d="M35 25H236V194H35z"/><path stroke="#e97057" stroke-width="3" d="M50 16v180"/>
<path d="M-6 37h27M-6 70h27M-6 103h27M-6 136h27M-6 169h27" stroke-width="10"/>
<path stroke="#11664c" stroke-width="7" d="M78 48h87M78 65h59"/><path stroke="#3766b5" stroke-width="4" d="m70 111 9 9 13-20m-22 53 9 9 13-20m11-24h54m-54 42h33"/>
<path d="m209 44 6 14 17 2-13 10 4 17-14-9-14 9 4-17-13-10 17-2Z" fill="#ffcc40"/></g>
<g transform="translate(325 15) rotate(33 10 100)"><path fill="#ff7455" d="M0 11q0-9 10-9h14q10 0 10 9v161l-17 43-17-43Z"/><path fill="#ffcc40" d="M0 38h34v133l-9 6-9-6-9 6-7-6Z"/><path d="M0 23h34v15H0Z" fill="#acc7eb"/><path fill="#ffebc7" d="m0 171 8 5 8-5 9 5 9-5-17 44Z"/><path stroke-width="3" d="M10 44v119" stroke="#fff2a6"/><path fill="#172342" d="m12 203 5 12 5-12Z"/></g>
<g transform="translate(284 137) rotate(9 80 70)"><path fill="#172342" d="M52 16h52v47l46 80q7 24-16 24H27q-22 0-16-24l45-80Z"/><path fill="#f5ffff" d="M45 14h52v45l45 77q9 23-16 23H19q-22 0-16-23l46-77V14Z"/><path fill="#659de8" d="M24 101q24-10 53 0t43-2l23 38q7 22-17 22H20q-24 0-17-23Z"/><rect x="36" width="71" height="17" rx="8" fill="#badcfa"/><path d="M52 46h17M51 65h11M31 130l8-14" stroke-width="4"/><g fill="#d2eeff" stroke-width="3"><circle cx="62" cy="134" r="7"/><circle cx="83" cy="115" r="5"/><circle cx="77" cy="79" r="8"/><circle cx="102" cy="137" r="4"/></g></g>
<path d="M58 64q1 24 22 25-21 2-22 26-2-24-23-26 21-1 23-25Z" fill="#ffca42"/><path d="M387 59l16-24m-2 40 32-13M68 261l-24 13m40 2-11 22" stroke-width="7"/><circle cx="432" cy="168" r="10" fill="#fa7b4e"/><circle cx="204" cy="33" r="6" fill="#fff"/></g></svg>
        <label class="fb-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
          <input type="search" id="board-query" aria-label="Search Spring 1 lessons" placeholder="Try science or fossils" autocomplete="off" maxlength="100">
        </label>
        <div class="fb-shortcuts">
          <a href="/spring-2/">Spring 2 boards</a>
          <a href="/Lessons/">All terms</a>
          <a href="/resources/#rxSearch">Print packs</a>
        </div>
      </div>
      <div class="fb-controls">
        <div class="fb-filters">
          <select aria-label="Subject"><option value="">Subject</option></select>
          <select aria-label="Week"><option value="">Week</option></select>
          <select aria-label="Pathway"><option value="">Pathway</option></select>
        </div>
        <div class="fb-view" role="group" aria-label="Open lesson at">
          <button type="button" aria-pressed="true">First minute</button>
          <button type="button" aria-pressed="false">Full board</button>
        </div>
      </div>
      <div class="fb-line"><span role="status"></span><button class="fb-clear" type="button" hidden>Clear filters</button></div>
      <div class="fb-cards"></div>
      <div class="fb-end"><button class="fb-more" type="button">More lessons</button>
        <a href="/spring-1/">All Spring 1 boards →</a></div>`;
    const find = s => box.querySelector(s);
    const search = find('#board-query'), list = find('.fb-cards');
    const [subject,week,lane] = box.querySelectorAll('select');
    const view = box.querySelectorAll('.fb-view button');
    const clear = find('.fb-clear'), more = find('.fb-more');
    for (const s of subjects) subject.add(new Option(s,s));
    for (const w of weeks) week.add(new Option('Week '+w,w));
    for (const l of ['BASE','TRACK','SUMMIT']) lane.add(new Option(l[0]+l.slice(1).toLowerCase(),l));
    // Follow the existing home Science feature without changing the teacher's timetable.
    const featured = document.querySelector('#pathways[data-feature="spring-1"] .home-start-btn');
    // Ruling 21 Dec (evening (1)): Week 2 BASE is SCI_BUILD_S1_W02 with no suffix, so the week
    // number may end at an underscore, a slash or the end of the path.
    const current = featured?.pathname.match(/_S1_W0([1-6])(?:_|\/|$)/)?.[1] || '1';
    const sample = ['SCI_GROW_S1_W0'+current+'_P1','ART_BUILD_S1_W0'+current+'_P1','SCI_LAUNCH_S1_W0'+current+'_L1'];
    const rank = b => sample.includes(b.code) ? sample.indexOf(b.code) : 3;
    boards.sort((a,b)=>rank(a)-rank(b) || Number(a.week)-Number(b.week));
    let first = true, matches = [];
    function addText(el, tag, value) {
      const child = document.createElement(tag);
      child.textContent = value;
      el.append(child);
      return child;
    }
    function append(n) {
      const start = list.childElementCount;
      for (const b of matches.slice(start, start+n)) {
        const card = document.createElement('a');
        card.href = '/spring-1/'+b.code+'/index.html'+(first?'#first-minute':'');
        const top = document.createElement('div');
        addText(top,'strong',b.subject);
        addText(top,'span',b.lane==='ALL'?'All paths':b.lane).className = 'fb-'+b.lane;
        const foot = document.createElement('div');
        addText(foot,'span','Week '+b.week);
        addText(foot,'b',first?'First minute →':'Open board →');
        card.append(top);
        addText(card,'h3',b.title);
        card.append(foot);
        list.append(card);
      }
      more.hidden = list.childElementCount >= matches.length;
      if (start) list.children[start]?.focus();
    }
    function filter() {
      const typed = fold(search.value);
      // "week 3", "wk 3" and "w3" mean that teaching week, not any lesson with a 3 in its details.
      const asked = typed.match(/(?:^| )(?:week|wk|w) ?0*(\d{1,2})(?= |$)/);
      const q = asked ? typed.replace(asked[0],' ').replace(/ +/g,' ').trim() : typed;
      const words = q.split(' ').filter(Boolean);
      const exact = subjects.find(s=>fold(s)===q);
      matches = boards.filter(b=>(!week.value || b.week===week.value) &&
        (!asked || b.week===asked[1]) &&
        (!subject.value || b.subject===subject.value) &&
        (!lane.value || b.lane===lane.value || b.lane==='ALL') &&
        (exact ? b.subject===exact : words.every(w=>b.text.includes(' '+w+(w.length<3?' ':'')))));
      clear.hidden = !(search.value || week.value || subject.value || lane.value);
      find('[role=status]').textContent = matches.length ?
        matches.length+(matches.length===1?' lesson':' lessons') : 'No matches. Try another subject or week.';
      list.replaceChildren();
      append(clear.hidden ? 3 : 6);
    }
    clear.onclick = () => {search.value = week.value = subject.value = lane.value = ''; filter(); search.focus();};
    more.onclick = () => append(9);
    view.forEach((btn,i)=>btn.onclick=()=>{
      first = i===0;
      view.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
      for (const card of list.children) {
        card.setAttribute('href',card.pathname+(first?'#first-minute':''));
        card.querySelector('b').textContent = first?'First minute →':'Open board →';
      }
    });
    search.oninput = filter;
    subject.onchange = week.onchange = lane.onchange = filter;
    filter();
    const anchor = location.hash && document.getElementById(location.hash.slice(1));
    const anchored = anchor && Math.abs(anchor.getBoundingClientRect().top) < 180;
    mast.before(box);
    if (anchored) anchor.scrollIntoView({block:'start'});
  }

  // Ruling 21 Dec (evening (2)): mark the half-term that has started most recently on each
  // subject card. The first days come from the calendar spine (data-term-start, set by the
  // build); with no script the static mark is Spring 1. Dates are compared in UK time.
  function markCurrentTerm() {
    var today;
    try {
      today = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
    } catch (e) {
      today = new Date().toISOString().slice(0, 10);
    }
    var strips = document.querySelectorAll('ul.home-halfterm-strip');
    for (var s = 0; s < strips.length; s++) {
      var items = strips[s].querySelectorAll('li[data-term-start]');
      var pick = null;
      for (var i = 0; i < items.length; i++) {
        if (items[i].getAttribute('data-term-start') <= today) pick = items[i];
      }
      if (!pick) pick = items[0];
      for (var j = 0; j < items.length; j++) {
        if (items[j] === pick) {
          items[j].setAttribute('data-current-term', 'true');
          items[j].setAttribute('aria-current', 'step');
        } else {
          items[j].removeAttribute('data-current-term');
          items[j].removeAttribute('aria-current');
        }
      }
    }
  }

  function init() {
    markCurrentTerm();
    lessonPicker().catch(()=>{}); // The original Resources and Spring links also work without the picker.
    // Keep search in Resources and point to the same control as the header.
    var actions = document.querySelector('.home-masthead-actions');
    if (actions && !document.getElementById('home-lesson-search')) {
      var choices = document.createElement('div');
      choices.className = 'home-lesson-lookup';
      var search = document.createElement('a');
      search.id = 'home-lesson-search';
      search.href = '/resources/#rxSearch';
      search.textContent = 'Find a lesson or pack';
      var spring = document.createElement('a');
      spring.href = '/spring-1/';
      spring.textContent = 'Spring 1 boards';
      var springTwo = document.createElement('a');
      springTwo.href = '/spring-2/';
      springTwo.textContent = 'Spring 2 boards';
      choices.append(search, spring, springTwo);
      actions.before(choices);
    }

    var sw = document.querySelector('[data-pathway-switch]');
    if (!sw) return;

    var btns = sw.querySelectorAll('[data-pathway-btn]');
    var cards = document.querySelectorAll('[data-pathway-card]');
    if (!btns.length || !cards.length) return;

    function apply(mode) {
      var i, btn, card, match;
      for (i = 0; i < btns.length; i++) {
        btn = btns[i];
        btn.setAttribute(
          'aria-pressed',
          btn.getAttribute('data-pathway-btn') === mode ? 'true' : 'false'
        );
      }
      for (i = 0; i < cards.length; i++) {
        card = cards[i];
        match = mode === 'ALL' || card.getAttribute('data-pathway-card') === mode;
        if (match) {
          card.removeAttribute('hidden');
        } else {
          card.setAttribute('hidden', '');
        }
      }
    }

    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          apply(btn.getAttribute('data-pathway-btn') || 'ALL');
        });
      })(btns[i]);
    }

    apply('ALL');
    sw.removeAttribute('hidden');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
