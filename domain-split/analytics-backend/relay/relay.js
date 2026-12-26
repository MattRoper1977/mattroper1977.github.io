// Cloudflare Worker for madebymatt.uk/usage/*. The browser talks only to this
// website; the relay makes a new request to the counting service carrying none of
// the visitor's headers or connection details. It writes no log of its own.
const SERVICE = "https://fhulisooqhbyldphmnca.supabase.co/functions/v1/";
const SITES = new Set(["https://madebymatt.uk", "https://www.madebymatt.uk"]);
const FIELDS = "event_nonce,event_type,resource_id,source";
const MAX_BODY = 512;

function reply(status, body) {
  return new Response(JSON.stringify(body), { status, headers: {
    "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"
  } });
}
// Pass back the status and JSON body only, never the service's headers or cookies.
async function relay(url, init) {
  try {
    const answer = await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(5000) });
    return reply(answer.status, await answer.json());
  } catch { return reply(503, { ok: false, error: "service_unavailable" }); }
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (!SITES.has(url.origin)) return reply(404, { ok: false, error: "not_found" });

    if (url.pathname === "/usage/usage-public" && request.method === "GET") {
      const out = new URL(SERVICE + "usage-public");
      out.searchParams.set("source", "education");
      const ids = url.searchParams.get("ids");
      if (ids !== null) {
        if (!/^[0-9a-f]{64}(,[0-9a-f]{64}){0,49}$/.test(ids)) return reply(400, { ok: false, error: "invalid_query" });
        out.searchParams.set("ids", ids);
      }
      return relay(out.href, { method: "GET", headers: { Origin: url.origin } });
    }

    if (url.pathname === "/usage/usage-ingest" && request.method === "POST") {
      if (!SITES.has(request.headers.get("origin"))) return reply(403, { ok: false, error: "origin_not_allowed" });
      if (request.headers.get("sec-gpc") === "1" || request.headers.get("dnt") === "1") return reply(403, { ok: false, error: "privacy_signal" });
      if (Number(request.headers.get("content-length") || 0) > MAX_BODY) return reply(413, { ok: false, error: "request_too_large" });
      let event;
      try {
        const text = await request.text();
        if (text.length > MAX_BODY) return reply(413, { ok: false, error: "request_too_large" });
        event = JSON.parse(text);
      } catch { return reply(400, { ok: false, error: "invalid_request" }); }
      if (!event || typeof event !== "object" || Object.keys(event).sort().join(",") !== FIELDS || event.source !== "education") {
        return reply(400, { ok: false, error: "invalid_event" });
      }
      return relay(SERVICE + "usage-ingest", { method: "POST",
        headers: { "Content-Type": "application/json", Origin: url.origin }, body: JSON.stringify(event) });
    }
    return reply(404, { ok: false, error: "not_found" });
  }
};
