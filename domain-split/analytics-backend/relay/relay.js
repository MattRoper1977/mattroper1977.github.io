// Cloudflare Worker for madebymatt.uk/usage/*. The browser talks only to this
// website. Counts wait in a small table and a timer sends them on, so no request
// to the counting service is ever made while answering a visitor: it carries no
// address, browser name or connection signature. Nothing about the visitor, and
// no time, is stored here. It writes no log of its own.
// Needs: a D1 database bound as DB, and a Cron Trigger every five minutes.
const SERVICE = "https://fhulisooqhbyldphmnca.supabase.co/functions/v1/";
const SITE = "https://madebymatt.uk";
const SITES = new Set([SITE, "https://www.madebymatt.uk"]);
const FIELDS = "event_nonce,event_type,resource_id,source";
const ID = /^[0-9a-f]{64}$/;
const NONCE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const EVENTS = new Set(["lesson_open", "download_request"]);
const MAX_BODY = 512, MAX_WAITING = 5000, PER_RUN = 40, MAX_TRIES = 12;

function reply(status, body) {
  return new Response(JSON.stringify(body), { status, headers: {
    "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"
  } });
}
async function prepare(db) {
  await db.batch([
    db.prepare("create table if not exists waiting (nonce text primary key, resource_id text not null, event_type text not null, tries integer not null default 0)"),
    db.prepare("create table if not exists totals (id integer primary key check (id = 1), body text not null)")
  ]);
}
async function accept(request, env) {
  if (!SITES.has(request.headers.get("origin"))) return reply(403, { ok: false, error: "origin_not_allowed" });
  if (request.headers.get("sec-gpc") === "1" || request.headers.get("dnt") === "1") return reply(403, { ok: false, error: "privacy_signal" });
  if (Number(request.headers.get("content-length") || 0) > MAX_BODY) return reply(413, { ok: false, error: "request_too_large" });
  let event;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return reply(413, { ok: false, error: "request_too_large" });
    event = JSON.parse(text);
  } catch { return reply(400, { ok: false, error: "invalid_request" }); }
  if (!event || typeof event !== "object" || Object.keys(event).sort().join(",") !== FIELDS || event.source !== "education"
      || !ID.test(event.resource_id) || !NONCE.test(event.event_nonce) || !EVENTS.has(event.event_type)) {
    return reply(400, { ok: false, error: "invalid_event" });
  }
  const stored = await env.DB.prepare("select body from totals where id = 1").first();
  if (!stored || JSON.parse(stored.body).enabled !== true) return reply(503, { ok: false, error: "collection_disabled" });
  await env.DB.prepare("insert or ignore into waiting (nonce, resource_id, event_type) select ?1, ?2, ?3 where (select count(*) from waiting) < ?4")
    .bind(event.event_nonce, event.resource_id, event.event_type, MAX_WAITING).run();
  return reply(202, { ok: true });
}
async function totals(env) {
  const stored = await env.DB.prepare("select body from totals where id = 1").first();
  return stored ? reply(200, JSON.parse(stored.body)) : reply(503, { ok: false, error: "service_unavailable" });
}
function call(name, init) {
  return fetch(SERVICE + name, { ...init, redirect: "manual", signal: AbortSignal.timeout(5000) });
}
async function send(env) {
  const { results } = await env.DB.prepare("select nonce, resource_id, event_type, tries from waiting order by tries, nonce limit ?1").bind(PER_RUN).all();
  for (const row of results) {
    let status = 0;
    try {
      const answer = await call("usage-ingest", { method: "POST", headers: { "Content-Type": "application/json", Origin: SITE },
        body: JSON.stringify({ source: "education", resource_id: row.resource_id, event_type: row.event_type, event_nonce: row.nonce }) });
      status = answer.status;
      if (status === 503 && (await answer.json()).error === "collection_disabled") {
        // Switched off: whatever is waiting is dropped, never held for later.
        await env.DB.prepare("delete from waiting").run();
        return;
      }
    } catch { /* Counted below as a failed try. */ }
    const done = status >= 200 && status < 300 || [400, 409, 413, 415].includes(status) || row.tries + 1 >= MAX_TRIES;
    // The retry code makes a repeat harmless, so a lost answer can safely be sent again.
    await env.DB.prepare(done ? "delete from waiting where nonce = ?1" : "update waiting set tries = tries + 1 where nonce = ?1").bind(row.nonce).run();
    if (!done) return;
  }
}
async function refresh(env) {
  try {
    const answer = await call("usage-public?source=education", { method: "GET", headers: { Origin: SITE } });
    const body = await answer.json();
    if (answer.status !== 200 || body.schema !== 1 || body.source !== "education") return;
    await env.DB.prepare("insert into totals (id, body) values (1, ?1) on conflict (id) do update set body = excluded.body").bind(JSON.stringify(body)).run();
  } catch { /* Keep the last totals; the next run tries again. */ }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!SITES.has(url.origin)) return reply(404, { ok: false, error: "not_found" });
    try {
      if (url.pathname === "/usage/usage-public" && request.method === "GET") return await totals(env);
      if (url.pathname === "/usage/usage-ingest" && request.method === "POST") return await accept(request, env);
    } catch { return reply(503, { ok: false, error: "service_unavailable" }); }
    return reply(404, { ok: false, error: "not_found" });
  },
  async scheduled(_controller, env) {
    await prepare(env.DB);
    await send(env);
    await refresh(env);
  }
};
