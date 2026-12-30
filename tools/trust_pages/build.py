#!/usr/bin/env python3
"""Write the four plain-English trust pages of the education site.

    stored/         What is stored on this computer (with a live meter)
    accessibility/  Accessibility statement (dated)
    it-facts/       Facts for school IT staff
    support/        Work with me and support (adults)

Usage: build.py            write the pages
       build.py --check    fail if a page on disk differs from what this writes

Every number on the pages comes from facts.json (written by measure.py from a
finished build) or from accessibility.json (the dated test record). Nothing
is typed into the prose by hand, so a re-measure cannot leave a stale figure.
Each page is one self-contained file: no shared script, no outside host.
"""
import html
import json
import re
import sys
from pathlib import Path

from groups import GROUPS, OTHER

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
FACTS = json.loads((HERE / 'facts.json').read_text(encoding='utf-8'))
A11Y = json.loads((HERE / 'accessibility.json').read_text(encoding='utf-8'))
CONTACT = 'contactmadebymatt@gmail.com'
MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September',
          'October', 'November', 'December']


def long_date(iso):
    year, month, day = (int(part) for part in iso.split('-'))
    return f'{day} {MONTHS[month - 1]} {year}'


def number(value):
    return f'{value:,}'


CSS = '''
:root{--bg:#F6F1E4;--card:#FFFDF6;--ink:#1B2140;--soft:#3F4664;--line:#D9CFB6;--head:#161D3D;--headink:#F6F1E4;
--link:#7A4A12;--accent:#F2A24A;--good:#0F5132;--bar:#1F6F5B;--warn:#8A2B0E;font:17px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
[data-theme=pink]{--bg:#FDF2F4;--card:#FFFFFF;--line:#E7C6CE}
[data-theme=blue]{--bg:#EEF4FB;--card:#FFFFFF;--line:#C5D5E8}
[data-theme=light]{--bg:#FAFAF8;--card:#FFFFFF;--line:#D8D8D2}
[data-theme=highlumen]{--bg:#FFFFFF;--card:#FFFFFF;--ink:#000000;--soft:#1F1F1F;--line:#4A4A4A;--link:#5A3600;--head:#0B1020}
[data-theme=dark]{--bg:#121834;--card:#1B234A;--ink:#F1EDE2;--soft:#D3D8E8;--line:#3C476F;--link:#FFC57A;--good:#9FE0BE;--bar:#7FD1B9;--warn:#FFB59E}
*{box-sizing:border-box}
html{background:var(--bg);color:var(--ink)}
body{margin:0}
a{color:var(--link);font-weight:650;text-underline-offset:.16em}
a:hover{text-decoration-thickness:.14em}
:focus-visible{outline:4px solid #CE5F08;outline-offset:3px;border-radius:4px}
[data-theme=dark] :focus-visible{outline-color:#FFC57A}
.skip{position:absolute;left:-999px;top:0;background:#FFFFFF;color:#161D3D;padding:.8rem 1rem;z-index:5}
.skip:focus{left:.5rem;top:.5rem}
header{background:var(--head);color:var(--headink)}
.bar{max-width:60rem;margin:auto;padding:.7rem 1rem;display:flex;flex-wrap:wrap;gap:.4rem 1.2rem;align-items:center;justify-content:space-between}
.brand{color:var(--headink);font-weight:800;letter-spacing:.06em;text-decoration:none;font-size:1.05rem;padding:.6rem 0;min-height:44px;display:inline-flex;align-items:center}
header nav ul{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:.2rem .4rem}
header nav a{color:var(--headink);text-decoration:none;display:inline-flex;align-items:center;min-height:44px;padding:.3rem .7rem;border-radius:10px}
header nav a:hover{text-decoration:underline}
main{max-width:46rem;margin:auto;padding:1.6rem 1rem 3rem}
h1{font-size:clamp(1.7rem,5vw,2.4rem);line-height:1.15;margin:.2rem 0 .6rem;letter-spacing:-.01em}
h2{font-size:1.35rem;line-height:1.25;margin:2.2rem 0 .5rem}
h3{font-size:1.08rem;margin:1.4rem 0 .3rem}
p,li,td,th,dd,dt{color:var(--soft)}
p{margin:.6rem 0}
ul,ol{padding-left:1.3rem}
li{margin:.35rem 0}
.kicker{font-size:.8rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--soft);margin:0}
.lead{font-size:1.12rem;color:var(--ink)}
.dated{font-size:.95rem}
.card{background:var(--card);border:1.5px solid var(--line);border-radius:16px;padding:1rem 1.2rem;margin:1.1rem 0}
.card h2,.card h3{margin-top:.2rem}
.note{border-left:6px solid var(--accent)}
.wide{overflow-x:auto}
table{border-collapse:collapse;width:100%;margin:.6rem 0;font-size:.95rem}
caption{text-align:left;font-weight:700;color:var(--ink);padding:.3rem 0}
th,td{text-align:left;vertical-align:top;padding:.6rem .6rem;border-bottom:1px solid var(--line)}
th{color:var(--ink)}
td.num,th.num{text-align:right;white-space:nowrap}
.meter{height:1.4rem;border:2px solid var(--ink);border-radius:999px;overflow:hidden;background:var(--card);margin:.6rem 0}
.meter span{display:block;height:100%;background:var(--bar);width:0}
.big{font-size:1.5rem;font-weight:800;color:var(--ink);margin:.2rem 0}
.ok{color:var(--good);font-weight:700}
.bad{color:var(--warn);font-weight:700}
button{font:inherit;font-weight:700;min-height:44px;padding:.5rem 1rem;border-radius:12px;border:2px solid var(--ink);background:var(--card);color:var(--ink);cursor:pointer}
button:hover{background:var(--ink);color:var(--bg)}
.actions{display:flex;flex-wrap:wrap;gap:.6rem;margin:.8rem 0}
.actions a{display:inline-flex;align-items:center;min-height:44px;padding:.5rem 1rem;border-radius:12px;border:2px solid var(--ink);background:var(--card);color:var(--ink);text-decoration:none}
.actions a:hover{background:var(--ink);color:var(--bg)}
dl{margin:.4rem 0}
dt{font-weight:750;color:var(--ink);margin-top:.9rem}
dd{margin:.15rem 0 0}
code{font-family:ui-monospace,Consolas,monospace;font-size:.92em;background:var(--card);border:1px solid var(--line);border-radius:6px;padding:.05em .35em;overflow-wrap:anywhere}
footer{border-top:1.5px solid var(--line);max-width:46rem;margin:auto;padding:1.2rem 1rem 2.4rem}
footer ul{list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:.1rem .3rem}
footer a{display:inline-flex;align-items:center;min-height:44px;padding:.2rem .6rem}
footer p{font-size:.92rem}
[hidden]{display:none!important}
@media print{header nav,footer ul,.skip,.actions,button{display:none!important}html{background:#FFFFFF;color:#000000}.card{break-inside:avoid}a{color:#000000}}
'''.strip().replace('\n', '')

THEME = ("try{var t=localStorage.getItem('mbm_reading_theme');"
         "if(/^(pink|blue|light|dark|highlumen)$/.test(t||''))document.documentElement.setAttribute('data-theme',t)}catch(e){}")

PAGES = [('stored', 'What is stored'), ('accessibility', 'Accessibility'), ('it-facts', 'Facts for IT staff'),
         ('support', 'Work with me and support')]


def shell(slug, title, description, body, script='', adult=False):
    foot = ''.join(
        '<li><a href="/' + s + '/"' + (' aria-current="page"' if s == slug else '') + '>' + html.escape(label) + '</a></li>'
        for s, label in PAGES)
    # The support page takes the site's adult support footer and its stylesheet from the publisher.
    style_src = "'unsafe-inline' 'self'" if adult else "'unsafe-inline'"
    return ('<!doctype html>\n<html lang="en-GB">\n<head>\n<meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
            '<meta name="robots" content="index, follow">\n'
            '<meta name="description" content="' + html.escape(description, quote=True) + '">\n'
            '<link rel="canonical" href="https://madebymatt.uk/' + slug + '/">\n'
            '<meta name="referrer" content="no-referrer">\n'
            '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; '
            'style-src ' + style_src + '; img-src \'self\' data:; base-uri \'none\'; form-action \'none\'; connect-src \'none\'">\n'
            '<meta name="theme-color" content="#161D3D">\n<link rel="icon" href="/favicon.svg">\n'
            '<title>' + html.escape(title) + ' · Made by Matt</title>\n'
            '<style>' + CSS + '</style>\n<script>' + THEME + '</script>\n</head>\n'
            + ('<body>' if adult else '<body data-mbm-adult-features="off">') + '\n<a class="skip" href="#main">Skip to content</a>\n'
            '<header><div class="bar"><a class="brand" href="/">MADE BY MATT</a>'
            '<nav aria-label="Main"><ul><li><a href="/Lessons/">Lessons</a></li><li><a href="/resources/">Resources</a></li>'
            '<li><a href="/tools/">Tools</a></li></ul></nav></div></header>\n'
            '<main id="main" tabindex="-1">\n' + body + '\n</main>\n'
            '<footer><nav aria-label="About this site"><ul>' + foot
            + '<li><a href="/privacy/">Privacy</a></li></ul></nav>'
            '<p>Made by Matt. Lessons, resources and classroom tools made by a teacher.</p></footer>\n'
            + ('<script>' + script + '</script>\n' if script else '') + '</body>\n</html>\n')


# ---------------------------------------------------------------- stored

METER_JS = r'''
(function(){
  var GROUPS=__GROUPS__, OTHER=__OTHER__, ROOM=5*1024*1024;
  var el=function(id){return document.getElementById(id)};
  function size(n){return n<1024?n+' bytes':n<1048576?(n/1024).toFixed(n<10240?1:0)+' KB':(n/1048576).toFixed(2)+' MB'}
  function group(key){
    for(var i=0;i<GROUPS.length;i++){for(var j=0;j<GROUPS[i].p.length;j++){if(GROUPS[i].p[j].test(key))return i}}
    return GROUPS.length;
  }
  function read(store){
    var rows=[],i,key,value;
    for(i=0;i<store.length;i++){key=store.key(i);value=store.getItem(key)||'';rows.push([key,(key.length+value.length)*2])}
    return rows;
  }
  function canSave(){
    try{localStorage.setItem('mbm.save.probe','1');localStorage.removeItem('mbm.save.probe');return true}catch(e){return false}
  }
  function measure(){
    var out=el('meterOut'),rows,tab;
    try{rows=read(localStorage);tab=read(sessionStorage)}
    catch(e){
      out.innerHTML='';var p=document.createElement('p');p.className='bad';
      p.textContent='This browser is not letting this page look at its storage. Lessons and tools will not be able to keep anything here either.';
      out.appendChild(p);return;
    }
    var totals=[],counts=[],sum=0,i,g;
    for(i=0;i<=GROUPS.length;i++){totals.push(0);counts.push(0)}
    for(i=0;i<rows.length;i++){g=group(rows[i][0]);totals[g]+=rows[i][1];counts[g]++;sum+=rows[i][1]}
    var tabSum=0;for(i=0;i<tab.length;i++)tabSum+=tab[i][1];
    var pct=Math.min(100,sum/ROOM*100);
    el('meterBig').textContent=size(sum)+' used of about 5 MB';
    el('meterBar').style.width=(sum?Math.max(1.5,pct):0)+'%';
    el('meterWrap').setAttribute('aria-label','Storage used: '+Math.round(pct)+' percent of about 5 megabytes');
    var state=el('meterState');
    if(!canSave()){state.className='bad';state.textContent=sum>ROOM*0.9?'The space is full. Saving will fail in every lesson and tool until something is removed.':'This browser is not letting pages keep anything. Work will be lost when a page closes.'}
    else if(pct>=80){state.className='bad';state.textContent='Nearly full. Download a copy of anything you need, then remove what you do not.'}
    else{state.className='ok';state.textContent=rows.length?'There is room, and saving works in this browser.':'Nothing from this site is stored in this browser, and saving works.'}
    var body=el('meterRows');body.innerHTML='';
    for(i=0;i<=GROUPS.length;i++){
      if(!counts[i])continue;
      var tr=document.createElement('tr'),name=i<GROUPS.length?GROUPS[i].n:OTHER;
      [name,String(counts[i]),size(totals[i])].forEach(function(text,c){var td=document.createElement(c?'td':'th');if(!c)td.scope='row';else td.className='num';td.textContent=text;tr.appendChild(td)});
      body.appendChild(tr);
    }
    el('meterTable').hidden=!rows.length;
    el('meterTab').textContent=tab.length?'This tab is also holding '+tab.length+(tab.length===1?' short-lived item (':' short-lived items (')+size(tabSum)+'). They go when the tab closes.':'';
    el('meterWhen').textContent='Measured at '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})+'. Sizes are close estimates.';
  }
  el('meter').hidden=false;el('meterAgain').onclick=function(){measure();el('meterWhen').focus()};measure();
})();
'''.strip()


def stored():
    s = FACTS['storage']
    groups = s['groups']
    total_pages = sum(FACTS['pages'].values())
    rows = ''.join(
        '<tr><th scope="row">' + html.escape(name) + '</th><td>' + html.escape(what) + '</td><td>' + html.escape(personal)
        + '</td><td class="num">' + number(groups[key]['items']) + '</td></tr>'
        for key, name, what, personal, _ in GROUPS if groups[key]['items'])
    if groups['other']['items']:
        rows += ('<tr><th scope="row">' + OTHER[1] + '</th><td>' + OTHER[2] + '</td><td>' + OTHER[3]
                 + '</td><td class="num">' + number(groups['other']['items']) + '</td></tr>')
    body = f'''<p class="kicker">Your data on this computer</p>
<h1>What is stored on this computer</h1>
<p class="lead">Lessons and tools on this site keep some things in your web browser, so they are still there next time. This page says what is kept, where it is, and how to remove it.</p>
<p class="dated">Counted from the published pages on {long_date(FACTS['measured'])}.</p>

<div class="card note">
<h2>The short version</h2>
<ul>
<li><strong>Nothing you type into a lesson or a tool is sent to Made by Matt.</strong> It stays in this browser, on this computer.</li>
<li><strong>It belongs to this browser only.</strong> Another browser, another computer or a private window will not have it.</li>
<li><strong>Everything shares one small space,</strong> about 5 MB for the whole site. If it fills up, saving stops in every lesson and tool at once.</li>
<li><strong>Clearing your browsing data removes it.</strong> Some school computers do that every time you sign out, so work saved yesterday can be gone today.</li>
<li><strong>A copy is the only backup.</strong> Use “Download a copy” where a tool has it, or print.</li>
<li><strong>Names and initials are personal data.</strong> Keep class lists to a staff sign-in.</li>
</ul>
</div>

<h2 id="now">This browser, right now</h2>
<div class="card" id="meter" hidden>
<p class="big" id="meterBig">Measuring…</p>
<div class="meter" id="meterWrap" role="img" aria-label="Storage used"><span id="meterBar"></span></div>
<div id="meterOut" aria-live="polite">
<p id="meterState"></p>
<div class="wide" role="region" tabindex="0" aria-label="What this site is keeping in this browser, table"><table id="meterTable" hidden><caption>What this site is keeping in this browser</caption>
<thead><tr><th scope="col">Kind of thing</th><th scope="col" class="num">Items</th><th scope="col" class="num">Size</th></tr></thead>
<tbody id="meterRows"></tbody></table></div>
<p id="meterTab"></p>
<p id="meterWhen" class="dated" tabindex="-1"></p>
</div>
<div class="actions"><button type="button" id="meterAgain">Measure again</button></div>
<p class="dated">The meter runs inside this page. It reads sizes and item names only, never what the items say, and it sends nothing anywhere.</p>
</div>
<noscript><div class="card"><p>The meter needs JavaScript. The rest of this page works without it.</p></div></noscript>

<h2 id="kinds">The kinds of things that are kept</h2>
<p>{number(s['pagesThatSave'])} of the {number(total_pages)} published pages keep something in the browser. Between them they use {number(s['items'])} named items. In plain words:</p>
<div class="wide" role="region" tabindex="0" aria-label="What lessons and tools keep in the browser, table"><table>
<caption>What lessons and tools keep in the browser</caption>
<thead><tr><th scope="col">Kind of thing</th><th scope="col">What it is</th><th scope="col">Personal data?</th><th scope="col" class="num">Named items</th></tr></thead>
<tbody>{rows}</tbody></table></div>
<p>{number(s['indexedDbPages'])} pages can also keep larger things, such as pictures added to a piece of work, in a second store in the same browser. The same rules apply: it stays on this computer and clearing browsing data removes it. It is not counted in the 5 MB.</p>
<p>No page on the site sets a cookie with its own code.</p>

<h2 id="saving">What the tools tell you when they save</h2>
<dl>
<dt>“Saved in this browser only”</dt><dd>The save worked. The work is in this browser and nowhere else.</dd>
<dt>“Not saved. There is not enough room left in this browser’s storage for this site.”</dt><dd>The shared space is full. Keep the page open, then copy or print what you need before you close it.</dd>
<dt>“This browser is not letting this page keep anything.”</dt><dd>The browser is set to keep nothing, or it is a private window. Work will be lost when the page closes.</dd>
<dt>“Keep a copy of your work”</dt><dd>“Download a copy” saves a file you can put anywhere. “Open a copy” brings it back, on this computer or another. Names stay out of the file unless you tick the box.</dd>
</dl>

<h2 id="remove">How to remove it</h2>
<ol>
<li><strong>One tool or lesson:</strong> use its own Clear or Reset button where it has one.</li>
<li><strong>Everything from this site:</strong> in your browser’s settings, open privacy or site settings, find <code>madebymatt.uk</code> and choose to clear its data.</li>
<li><strong>A shared or classroom computer:</strong> clear the site’s data before you sign out, or ask your IT team to do it at sign-out.</li>
</ol>
<p>Download a copy first if you want to keep the work. Removing it cannot be undone.</p>

<h2 id="leaves">What does leave this computer</h2>
<ul>
<li><strong>An optional adult account.</strong> If an adult chooses to make one, their email address and saved shortcuts are held by the sign-in service. Pupils never need an account.</li>
<li><strong>Teacher updates by email.</strong> Only if an adult asks to join the list.</li>
<li><strong>Visit counting, only if you press “Allow optional statistics”.</strong> Then opening a lesson or asking for a download sends which page it was, which of the two it was, the site name and a one-use code. Nothing about you is sent with it. Until someone presses Allow, no count is sent. Your choice is kept in this browser, and you can turn it off on the <a href="/privacy/#shared-usage">privacy page</a>.</li>
<li><strong>Staff-only tools</strong> that are not listed on the public pages can connect to a teacher’s own cloud storage, and only after that teacher sets it up.</li>
<li><strong>Some older lesson pages</strong> load a font, a video or a science model from another website. The <a href="/it-facts/">facts for IT staff</a> list every one.</li>
</ul>
<p>The <a href="/privacy/">data and privacy page</a> has the detail on each of these.</p>

<h2 id="how">How these figures were counted</h2>
<p>A script read every published page and counted the named items each one saves. It could name {number(s['items'])} of them. A further {number(s['unresolvedCallSites'])} places in the code build an item’s name as the page runs, so they are not in the count. The meter above sorts those under “{OTHER[1]}” if it does not know them.</p>
<p>Something here wrong or unclear? <a href="/support/">Tell me</a>.</p>'''
    patterns = '[' + ','.join(
        '{n:' + json.dumps(name) + ',p:[' + ','.join('/' + p.replace('/', r'\/') + '/' for p in pats) + ']}'
        for _, name, _, _, pats in GROUPS) + ']'
    script = METER_JS.replace('__GROUPS__', patterns).replace('__OTHER__', json.dumps(OTHER[1]))
    return shell('stored', 'What is stored on this computer',
                 'What lessons and tools on Made by Matt keep in your browser, a live meter of the space used, and how to remove it.',
                 body, script)


# ---------------------------------------------------------------- IT facts

HOST_NOTES = {
    'fonts.googleapis.com': ('Lettering styles on older lesson pages', 'The page still works and falls back to a plain font.'),
    'fonts.gstatic.com': ('The font files for those styles', 'The page still works and falls back to a plain font.'),
    'www.youtube-nocookie.com': ('Embedded video clips in lessons', 'The clip does not play. The rest of the lesson works.'),
    'phet.colorado.edu': ('An embedded science model in a few physics lessons', 'The model does not load. The lesson text still works.'),
    'cdn.tailwindcss.com': ('Styling for two older lesson pages', 'Those two pages lose their layout.'),
    'cdn.jsdelivr.net': ('A script library for the same two older pages', 'Parts of those two pages stop working.'),
    'cdnjs.cloudflare.com': ('A document library used by one staff tool', 'That one tool cannot open documents.'),
    'www.madebymatt-play.uk': ('Links from pages whose activity has moved to a separate website', 'Nothing in a lesson depends on it.'),
}


def it_facts():
    s = FACTS['storage']
    pages = FACTS['pages']
    total = sum(pages.values())
    hosts = FACTS['outsideHosts']
    unknown = sorted(set(hosts) - set(HOST_NOTES))
    if unknown:
        raise SystemExit('Describe these outside hosts in HOST_NOTES before publishing: ' + ', '.join(unknown))
    host_rows = ''.join(
        '<tr><th scope="row"><code>' + html.escape(host) + '</code></th><td>' + HOST_NOTES[host][0] + '</td><td class="num">'
        + number(count) + '</td><td>' + HOST_NOTES[host][1] + '</td></tr>'
        for host, count in sorted(hosts.items(), key=lambda item: (-item[1], item[0])))
    body = f'''<p class="kicker">For school IT staff</p>
<h1>Facts for school IT staff</h1>
<p class="lead">What this site needs from your network and your computers, and what it does not do. Short enough to read before you allow it.</p>
<p class="dated">Measured from the {number(total)} published pages on {long_date(FACTS['measured'])}. Live response headers checked the same day.</p>

<div class="card note">
<h2>In one minute</h2>
<ul>
<li>Allow <code>madebymatt.uk</code> over HTTPS. That is the whole site: lessons, resources and tools.</li>
<li>Nothing to install. No plug-ins, no extensions, no desktop software.</li>
<li>Pupils never sign in and are never asked for an email address.</li>
<li>No advertising and no advertising trackers.</li>
<li>Work is kept in the browser on the computer, not on a server.</li>
</ul>
</div>

<h2 id="network">Network</h2>
<dl>
<dt>Address</dt><dd><code>https://madebymatt.uk</code>. Lessons are under <code>/Lessons/</code> and tools under <code>/Matt-s-Apps-/</code>, all on the same address.</dd>
<dt>How it is served</dt><dd>Plain files (pages, pictures, PDF and office documents) from a static host behind a content delivery network. There is no database behind the lessons.</dd>
<dt>Response headers</dt><dd>HTTPS only, with <code>Strict-Transport-Security</code> (30 days), <code>X-Content-Type-Options: nosniff</code> and <code>Referrer-Policy: strict-origin-when-cross-origin</code>.</dd>
<dt>A separate website</dt><dd>Recreational activities were moved to a different address so that this one stays a learning site. You do not need to allow that address for any lesson.</dd>
</dl>

<h2 id="hosts">Other websites that pages load from</h2>
<p>Most pages load nothing from anywhere else. These are the exceptions, with how many of the {number(total)} pages use each and what happens if you block it.</p>
<div class="wide" role="region" tabindex="0" aria-label="Outside hosts used by published pages, table"><table>
<caption>Outside hosts used by published pages</caption>
<thead><tr><th scope="col">Host</th><th scope="col">What for</th><th scope="col" class="num">Pages</th><th scope="col">If blocked</th></tr></thead>
<tbody>{host_rows}</tbody></table></div>
<p>The optional adult account and the teacher updates form talk to a sign-in service at <code>*.supabase.co</code>. Lessons and tools do not. Optional visit counting goes to <code>/usage/</code> on this website’s own address, so it needs nothing extra allowed. Blocking it changes nothing else.</p>

<h2 id="storage">Storage on the computer</h2>
<dl>
<dt>Where work is kept</dt><dd>The browser’s local storage for <code>madebymatt.uk</code>: one shared space of about 5 MB. {number(s['pagesThatSave'])} pages keep something there, using {number(s['items'])} named items. {number(s['indexedDbPages'])} pages can also use the browser’s larger store for pictures and files.</dd>
<dt>Cookies</dt><dd>No page sets a cookie with its own code.</dd>
<dt>Profiles that reset at sign-out</dt><dd>If your computers clear browser data at sign-out, saved work goes with it. That is safe for class lists, and it means pupils and staff should use “Download a copy” for anything they need tomorrow.</dd>
<dt>Private windows and locked-down browsers</dt><dd>If storage is blocked, the tools say so on screen and still work until the page closes.</dd>
<dt>Clearing it</dt><dd>Clear site data for <code>madebymatt.uk</code>. The <a href="/stored/">storage page</a> shows a live meter and a plain list of what is kept.</dd>
</dl>

<h2 id="data">Data and safeguarding</h2>
<dl>
<dt>Pupil data sent to the site</dt><dd>None. Lessons and tools send nothing a pupil types.</dd>
<dt>Class lists</dt><dd>A teacher can type first names or initials into a name picker or a staff tool. They stay in that browser. Treat them as personal data: staff sign-ins only.</dd>
<dt>Visit counting</dt><dd>Off in each browser until someone there presses “Allow optional statistics”. It then counts lesson opens and download requests, not people. A Do Not Track or Global Privacy Control signal keeps it off. The <a href="/privacy/#shared-usage">privacy page</a> says what is sent.</dd>
<dt>Adult accounts</dt><dd>Optional, for adults only. The <a href="/privacy/">privacy page</a> says what an account holds.</dd>
</dl>

<h2 id="devices">Browsers and devices</h2>
<dl>
<dt>Checked on</dt><dd>{html.escape(A11Y['testedOn'])}</dd>
<dt>Not checked</dt><dd>{html.escape(A11Y['notTestedOn'])}</dd>
<dt>Printing</dt><dd>Lesson cards and staff sheets are PDF files or print straight from the page on A4.</dd>
<dt>Offline</dt><dd>A page that is already open keeps working if the connection drops. Pages are not kept for offline use unless you download them.</dd>
</dl>

<h2 id="contact">Questions</h2>
<p>Email <a href="mailto:{CONTACT}?subject=IT%20question">{CONTACT}</a> with “IT question” as the subject. Say which page and which browser, and I will answer what I can.</p>
<p>See also the <a href="/accessibility/">accessibility statement</a>.</p>'''
    return shell('it-facts', 'Facts for school IT staff',
                 'What Made by Matt needs from a school network: one address, nothing to install, no pupil sign-in, and where work is kept.',
                 body)


# ---------------------------------------------------------------- accessibility

def accessibility():
    def items(values):
        return ''.join('<li>' + value + '</li>' for value in values)
    known = ''.join('<tr><th scope="row">' + row['where'] + '</th><td>' + row['what'] + '</td><td>' + row['plan'] + '</td></tr>'
                    for row in A11Y['known'])
    fixed = items(A11Y['fixedThisRound'])
    body = f'''<p class="kicker">Accessibility</p>
<h1>Accessibility statement</h1>
<p class="lead">I want every pupil and adult to be able to use this site. This page says what is built in, what was tested and how, what is known not to work well yet, and how to tell me about a problem.</p>
<p class="dated">Written on {long_date(A11Y['written'])}. Next full check due by {long_date(A11Y['nextReview'])}.</p>

<h2 id="built">What is built in</h2>
<ul>{items(A11Y['builtIn'])}</ul>

<h2 id="aim">The standard I am working to</h2>
<p>The aim is the Web Content Accessibility Guidelines 2.2 at level AA. This statement does not claim that every page meets it. The site holds {number(sum(FACTS['pages'].values()))} pages made over several years, and the older ones have had less checking than the newer ones.</p>

<h2 id="tested">What was tested, and how</h2>
<ul>{items(A11Y['tested'])}</ul>
<h3>What has not been tested</h3>
<ul>{items(A11Y['notTested'])}</ul>
<p>An automatic check finds some kinds of problem and misses others. It cannot tell whether a page makes sense read aloud, or whether a task is clear. Those need a person, and I would rather say so than claim a pass.</p>

<h2 id="fixed">Fixed in this round</h2>
<ul>{fixed}</ul>

<h2 id="known">Known problems</h2>
<div class="wide" role="region" tabindex="0" aria-label="Problems found and not yet fixed, table"><table>
<caption>Problems found and not yet fixed</caption>
<thead><tr><th scope="col">Where</th><th scope="col">What is wrong</th><th scope="col">Plan</th></tr></thead>
<tbody>{known}</tbody></table></div>

<h2 id="tell">Tell me about a problem</h2>
<p>If something on the site is hard to use, or you need a lesson in another form such as large print or a plain document, email <a href="mailto:{CONTACT}?subject=Accessibility">{CONTACT}</a> with “Accessibility” as the subject.</p>
<p>It helps to say:</p>
<ul><li>the address of the page</li><li>what you were trying to do</li><li>the device, browser and any assistive technology you use</li></ul>
<p>I am one teacher, so I cannot promise a time. I read every message and fix what I can.</p>
<p>See also <a href="/stored/">what is stored on this computer</a> and the <a href="/it-facts/">facts for school IT staff</a>.</p>'''
    return shell('accessibility', 'Accessibility statement',
                 'What is built in to Made by Matt for access, what was tested and how, known problems, and how to report one.',
                 body)


# ---------------------------------------------------------------- support

def support():
    body = f'''<p class="kicker">For teachers and other adults</p>
<h1>Work with me and support</h1>
<p class="lead">I’m Matt, a teacher. I make the lessons, resources and tools on this site for real classrooms, and they are free to use. This page is how to get help, ask for something, or help the site keep going.</p>

<div class="card">
<h2 id="help">Get help with the site</h2>
<p>Something broken, confusing or missing? Email <a href="mailto:{CONTACT}?subject=Help%20with%20the%20site">{CONTACT}</a>.</p>
<p>It helps to say:</p>
<ul><li>the address of the page</li><li>what you expected and what happened</li><li>the device and browser</li></ul>
<p>Before you write, these pages may already answer it:</p>
<ul>
<li><a href="/stored/">What is stored on this computer</a>, and why saved work can disappear</li>
<li><a href="/accessibility/">Accessibility statement</a></li>
<li><a href="/it-facts/">Facts for school IT staff</a></li>
<li><a href="/privacy/">Data and privacy</a></li>
</ul>
</div>

<div class="card">
<h2 id="missing">Tell me what’s missing</h2>
<p>If you looked for a lesson, a topic or a tool and it was not here, tell me. A one-line email with “What’s missing” as the subject is enough. What teachers ask for decides what I build next.</p>
<div class="actions"><a href="mailto:{CONTACT}?subject=What%E2%80%99s%20missing">Email what’s missing</a></div>
</div>

<div class="card">
<h2 id="work">Work with me</h2>
<p>I make lessons and resources to order. Tell me the subject, the age or pathway, and what you want pupils to learn. We agree the scope, format, price and timescale before anything is paid.</p>
<div class="actions"><a href="/commission/">See how commissions work and what they cost</a></div>
<p>If you lead a school, a trust or a service and want to talk about using the site more widely, the same address reaches me.</p>
</div>

<div class="card">
<h2 id="updates">Hear when new things land</h2>
<p>Teacher updates are an occasional email about new lessons and tools. You choose to join, and you can leave at any time.</p>
<div class="actions"><a href="/mailing-list/">Teacher updates</a></div>
</div>

<div class="card">
<h2 id="support">Support the site</h2>
<p>Everything here stays free for classrooms. If it has saved you time, three things help:</p>
<ul>
<li><strong>Share it</strong> with a colleague who teaches the same pupils.</li>
<li><strong>Tell me what worked</strong> and what did not, so the next version is better.</li>
<li><strong>Donate</strong> towards hosting and making time. The donation link is at the foot of this page. It is only ever shown on pages for adults.</li>
</ul>
</div>'''
    return shell('support', 'Work with me and support',
                 'For teachers and other adults: get help with Made by Matt, say what is missing, commission a resource, or support the site.',
                 body, adult=True)


BUILDERS = {'stored': stored, 'it-facts': it_facts, 'accessibility': accessibility, 'support': support}


def main():
    check = '--check' in sys.argv
    stale = []
    for slug, builder in BUILDERS.items():
        text = builder()
        if re.search(r'\bgames?\b', re.sub(r'<[^>]+>', ' ', text), re.I):
            raise SystemExit('The education site does not use that word: ' + slug)
        path = ROOT / slug / 'index.html'
        if check:
            if not path.is_file() or path.read_text(encoding='utf-8') != text:
                stale.append(slug)
            continue
        path.parent.mkdir(exist_ok=True)
        path.write_text(text, encoding='utf-8')
        print('wrote', path.relative_to(ROOT), len(text.encode()), 'bytes')
    if stale:
        raise SystemExit('Out of date, run tools/trust_pages/build.py: ' + ', '.join(stale))


if __name__ == '__main__':
    main()
