/* Open the last verified My Tools page immediately, then check for updates.
   The My Tools scope saves only My_tools.html. Links, pupil records
   and URL parameters are outside this helper. A saved update never reloads
   an open classroom page automatically. */
'use strict';
// Opt-in companion copies have one exact scope per page. No folder-wide
// handler, background sync, URL parameters, record stores or third-party data.
(() => {
  const approved = /* Previous verified digests for saved copies only. */ {
  "Award_tracker.html": "3852b151221335b992bb5a17f6d04c8bb0d385e32566a69b8650cb7d7dc2e705",
  "Catch_up_Tracker.html": "f08d3a4364333a828b9ae352613154332a1059090bcafc5652aa4906364a1f9d",
  "Class_names.html": "b06d62c7443d458ac968a90d7725d24b9ee042f8d11f2ccaffa7399f16d90689",
  "Class_record.html": "b0aa19dea23eaa71ea55899fb22c0c73b931d07e8bc4ca46d2bec36a96908e0d",
  "Coverage_map.html": "5dc75deba24237cc6f931ae9aa0c838bc53de750ac9c73919b219bc59914da06",
  "Missed_last_week.html": "addf9477509bb35cbccf220d68f4ebec0418594bd7147d8b34fcddcb19086211",
  "Practical_log.html": "c0158a029acdf23497d6ef77dae7e7339cb2c62c4295948cbf52d797cd18318b",
  "Pupil_overview.html": "43a323899ff3790f3455c5a084d0087420e4665dbeef94dbc070291bcc287563",
  "Quick_capture.html": "dee95b1839919b840ec8847be15815bbae221e9f15d52a1442ed31091527b0a2",
  "Requests.html": "efb365952faf8a1e095bf02a0ceb4b3ce5249440e9e399af7df80519db6f46ef",
  "Retrieval_builder.html": "56a22a7d0a6b285091c62e5419cb123f96fa7714dcc56961a62121d5f921c592"
};
  const current = /* Expected new page digests, checked 28 December 2026. */ {
  "Award_tracker.html": "93801988fd4bae9de58cebabb5bc1fce7b82cb9672b8a5c3b576c18be2b88725",
  "Catch_up_Tracker.html": "70560c324c81e9805409c52dd66069a52d7d0d61801903fa9d1f5ec4bf114680",
  "Class_names.html": "b06d62c7443d458ac968a90d7725d24b9ee042f8d11f2ccaffa7399f16d90689",
  "Class_record.html": "1a177cb26f569c3ae4718718ed1e5cad4570f961a1e7e46accccf2d46b906324",
  "Coverage_map.html": "02593f2a21cca71265ac57daa8fba2a48651eb000d544db44aa5373f7d174c3c",
  "Missed_last_week.html": "3cb2a5409e8759415ef5df746637522d9f1384d1b8ed52285c62aea621c912ad",
  "Practical_log.html": "cc5b36c5c13b483890a59edcf2ff712500fbf022bf0b1d4f3e263ede3ff654d3",
  "Pupil_overview.html": "c00c35d3351e5897077c198e865ac607af3980ab9fdfac882dc3abb220e957c7",
  "Quick_capture.html": "f90aa1058d1d9f6e59a3ad7c23f002833e54cf9bd0ac66a44a8f04ff51323bde",
  "Requests.html": "17c4459bd02a6f8a6aaf1652b0db1c57580a415d31fb44a2f361a894d111c149",
  "Retrieval_builder.html": "caeb0771af9339b512217b4b07df32ec21a500c4e76b55d0f4f72c2df6e297c0"
};
  // Existing verified copies stay usable offline. Only current bytes can be newly saved.
  const previous = {
    "Missed_last_week.html": "ac2e28476e9a02c519b2983c728ff70fbe776af70da56b3dc9bd9d47eea010b3",
    "Quick_capture.html": "4765c6797da90efd23759a9ee51b4e7e3850dd5f06eeb3ada4d7fa9249fcbc86",
    "Award_tracker.html": "7b107a9b79a869285d85c9cb167ff53f7b27d61186f1e157fe9058298ff53696",
    "Catch_up_Tracker.html": "057d1e3078ab9915e9f313199d9c13761740cfbbc24297b224c76e838fd7fa00",
    "Requests.html": "166a5a40c3131168a18a79f0f25528e5a54ee8a7079b3005ff4ab27b7372d0aa"
  };
  const url = self.registration.scope;
  const name = Object.keys(approved).find(file => new URL(file, self.location.href).href === url);
  if (!name) return;
  const cacheName = 'mbm-offline-tool-v1:' + new URL(url).pathname;
  async function valid(response, savedCopy = false) {
    if (!response || response.url !== url || response.status !== 200 || response.type !== 'basic' ||
        response.redirected || !/^text\/html(?:\s*;|$)/i.test(response.headers.get('Content-Type') || '')) return false;
    const hash = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
    const hex = Array.from(new Uint8Array(hash), b=>b.toString(16).padStart(2,'0')).join('');
    return hex === current[name] || (savedCopy && (hex === approved[name] || hex === previous[name]));
  }
  async function saved() {
    const response = await caches.match(url,{cacheName});
    return await valid(response, true) ? response : null;
  }
  async function handle(type) {
    if (type === 'remove-tool') {
      await caches.delete(cacheName);
      return true;
    }
    if (type === 'save-tool') {
      const response = await fetch(url, {cache:'no-store', credentials:'omit', redirect:'error'});
      if (!await valid(response)) return false;
      const cache = await caches.open(cacheName);
      await cache.put(url,response);
    }
    return !!await saved();
  }
  self.addEventListener('install', event=>event.waitUntil(self.skipWaiting()));
  self.addEventListener('message',event=>{
    const port = event.ports[0];
    const type = event.data?.type;
    if (!port || !['save-tool','check-tool','remove-tool'].includes(type)) return;
    event.waitUntil(handle(type).then(ok=>port.postMessage({ok}),()=>port.postMessage({ok:false})));
  });
  self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET' || req.mode !== 'navigate') return;
    const dest = new URL(req.url);
    dest.search = dest.hash = '';
    if (dest.href !== url) return;
    // Always prefer the current page when online. Fall back on connection
    // failure only. Never turn an explicit withdrawal into a successful page.
    event.respondWith(fetch(req).catch(async error => {
      const response = await saved();
      if (!response) throw error;
      return response;
    }));
  });
})();

if (self.registration.scope === new URL('My_tools.html', self.location.href).href) {
const PAGE = new URL('My_tools.html', self.location.href).href;
const inScope = self.registration.scope === PAGE;
// Distinct from the old prefix so an older worker cannot delete this copy.
const CACHE = 'mbm-tools-offline-v2:' + new URL(PAGE).pathname;
const LEGACY = 'mbm-my-tools-page-v1';

function isPage(address) {
  try {
    const u = new URL(address);
    u.search = u.hash = '';
    return inScope && u.href === PAGE;
  } catch (_) { return false; }
}

function isPageResponse(res) {
  return !!res && res.status === 200 && res.type === 'basic' && !res.redirected &&
    res.url === PAGE && /^text\/html\s*(?:;|$)/i.test(res.headers.get('Content-Type') || '');
}

// A server can answer 200 with a sign-in page, maintenance page or a
// truncated download. Check markers from both ends of the actual app.
function isComplete(bytes) {
  const text = new TextDecoder().decode(bytes);
  return /<title>[^<]*\bMy tools\s*<\/title>/i.test(text.slice(0, 8192)) &&
    text.includes('id="offlineReadyPill"') &&
    text.includes('<script id="myToolsQuickOpen">') &&
    /<\/body>\s*<\/html>\s*$/i.test(text);
}

// Only the v2 cache is trusted on the fast path. Validate older copies in
// full before migrating. Leave the shared legacy cache and other apps alone.
async function savedPage() {
  if (!inScope) return null;
  try {
    const saved = await caches.match(PAGE, { cacheName: CACHE });
    if (isPageResponse(saved)) return saved;
    const old = await caches.match(PAGE, { cacheName: LEGACY });
    if (!isPageResponse(old) || !isComplete(await old.clone().arrayBuffer())) return null;
    try {
      const cache = await caches.open(CACHE);
      if (!await cache.match(PAGE)) await cache.put(PAGE, old.clone());
    } catch (_) { /* a verified legacy copy is still usable at quota */ }
    return old;
  } catch (_) { return null; }
}

function sameVersion(prev, next) {
  const etag = next.headers.get('ETag');
  // Weak validators and dates alone cannot guarantee byte identity.
  return !!etag && /^"[^"]*"$/.test(etag) && etag === prev.headers.get('ETag');
}

async function equalBytes(previous, bytes) {
  const left = new Uint8Array(await previous.arrayBuffer());
  const right = new Uint8Array(bytes);
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i++) if (left[i] !== right[i]) return false;
  return true;
}

async function keep(res) {
  if (!inScope || !isPageResponse(res)) return false;
  try {
    const cache = await caches.open(CACHE);
    const before = await cache.match(PAGE);
    const hasCopy = isPageResponse(before);
    if (hasCopy && sameVersion(before, res)) return false;
    const bytes = await res.clone().arrayBuffer();
    if (!isComplete(bytes)) return false;
    if (hasCopy && await equalBytes(before, bytes)) return false;
    // A single replacement, never delete-then-add. A rejected put leaves
    // the saved page intact and must not trigger a refresh notification.
    await cache.put(PAGE, res.clone());
    return hasCopy;
  } catch (_) { return false; }
}

// Concurrent tabs share one fetch and cache write. The canonical request
// never sends navigation query parameters to the background update.
let pending = null;
function update() {
  if (!pending) {
    pending = fetch(PAGE, { cache: 'no-cache', credentials: 'same-origin', redirect: 'error' })
      .then(page => ({ page, changed: keep(page) }));
    const clear = () => { pending = null; };
    pending.then(v => v.changed.then(clear, clear), clear);
  }
  return pending;
}

async function saveFirstCopy() {
  if (!inScope) return false;
  try {
    if (await savedPage()) return true;
    await (await update()).changed;
    return !!(await savedPage());
  } catch (_) { return false; }
}

self.addEventListener('install', event => {
  event.waitUntil(Promise.all([self.skipWaiting(), saveFirstCopy()]));
});
self.addEventListener('message', event => {
  if (!event.data || event.data.type !== 'save-page') return;
  const port = event.ports && event.ports[0];
  event.waitUntil(saveFirstCopy().then(ok => { if (port) port.postMessage({ ok }); }));
});
self.addEventListener('activate', event => {
  if (inScope) event.waitUntil(self.clients.claim());
});

// Tell the page that just opened that a newer copy is saved (every open copy, if the browser did not say which page asked).
// The page may still be starting up, so the note is sent again a few times; the page shows it once.
async function tellPage(clientId) {
  for (const waitMs of [0, 1500, 4000, 9000]) {
    if (waitMs) await new Promise(resolve => setTimeout(resolve, waitMs));
    try {
      let targets = [];
      if (clientId) {
        const one = await self.clients.get(clientId);
        if (!one) { if (waitMs) return; continue; } // that page has gone (closed or refreshed): nothing to tell
        targets = [one];
      } else {
        targets = (await self.clients.matchAll({ type: 'window' }));
      }
      targets.filter(c => isPage(c.url)).forEach(c => c.postMessage({ type: 'page-updated' }));
    } catch (e) { /* nothing to tell */ }
  }
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode !== 'navigate' || !isPage(req.url)) return;
  const clientId = event.resultingClientId || event.clientId || '';
  const answer = savedPage().then(async saved => {
    const fresh = update();
    if (!saved) {
      // No cached page yet. Give the browser a response while validation
      // runs in the background, even when device storage is blocked.
      const result = await fresh;
      return { page: result.page.clone(), later: result.changed };
    }
    const later = fresh.then(r => r.changed)
      .then(changed => changed ? tellPage(clientId) : undefined)
      .catch(() => {}); // offline or server unavailable, keep the saved copy
    return { page: saved, later };
  });
  event.respondWith(answer.then(a => a.page));
  event.waitUntil(answer.then(a => a.later, () => {}));
});

}
