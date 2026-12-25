// backend/api.mjs — the site's own Worker API (backend contract 0001).
//
// The free on-device lanes (detect, clean, file clean) never call the Worker.
// These routes serve exactly what the contract names: Google sign-in, Stripe
// payments, the metered cloud deep rewrite, and the contact form. Data lives
// in D1 bound as DB (migrations/0001_create_tables.sql). A visitor who opens
// one of these addresses in a browser gets a small human page, never raw JSON.

import { handleShipsiteAuth } from "../lib/shipsite-auth.mjs";
import { recordTrialTask } from "./trial-task.mjs";

const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;
const PRO_ALLOWANCE = 380;
const PACK_CREDITS = 95;
const PLAN_IDS = ["pro", "pro-annual", "pack"];
const RETENTION_MS = 7 * DAY;

const encoder = new TextEncoder();

const BRAND = "Claude GPT Watermark Detector Remover";

function baseHeaders(env) {
  return {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    ...(String(env?.SHIPSITE_ENVIRONMENT) === "preview" ? { "X-Robots-Tag": "noindex, nofollow" } : {}),
  };
}

function json(body, status = 200, env, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...baseHeaders(env), ...extra },
  });
}

function wantsHtml(request) {
  return request.method === "GET" && (request.headers.get("accept") ?? "").includes("text/html");
}

function humanPage(status, heading, message, env) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${heading} – ${BRAND}</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #E9EEF2; color: #14222B;
         font: 16px/1.6 "Public Sans", system-ui, sans-serif; }
  main { max-width: 34rem; padding: 3rem 1.5rem; }
  h1 { font-size: 1.5rem; margin: 0 0 0.75rem; }
  p { margin: 0 0 1rem; }
  a { color: #C81D6B; }
</style>
</head>
<body>
<main>
<h1>${heading}</h1>
<p>${message}</p>
<p><a href="/">Back to ${BRAND}</a></p>
</main>
</body>
</html>`;
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", ...baseHeaders(env) },
  });
}

const HUMAN_WORDS = {
  400: ["That request was malformed", "The request this page made was not valid. Nothing was changed."],
  401: ["Sign in first", "This endpoint needs a signed-in account. Sign in from the site, then try again."],
  402: ["Allowance used up", "Your plan's allowance for this is used up. The free on-device tools still work."],
  403: ["Not on this plan", "This endpoint is not available on the current plan."],
  404: ["Not found", "There is nothing at this address."],
  405: ["Nothing to open here", "This address is one of the site's private tool endpoints. There is nothing to open in a browser."],
  429: ["Too many requests", "Too many requests came from here in a short time. Wait a little and try again."],
  503: ["Not connected yet", "This service is not connected yet. The free on-device tools still work, right in your browser."],
};

function apiError(request, status, code, detail, env) {
  if (wantsHtml(request)) {
    const [heading, message] = HUMAN_WORDS[status] ?? HUMAN_WORDS[404];
    return humanPage(status, heading, message, env);
  }
  return json(detail ? { error: code, detail } : { error: code }, status, env);
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function parseCookies(header) {
  const out = {};
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

// ---------------------------------------------------------------- sessions

async function readSession(env, request) {
  if (!env.DB) return null;
  const token = parseCookies(request.headers.get("cookie"))["wm_session"];
  if (token) {
    try {
      const hash = await sha256Hex(token);
      const row = await env.DB
        .prepare("SELECT email FROM sessions WHERE id = ? AND expires_at > ?")
        .bind(hash, Date.now())
        .first();
      if (row?.email) return { email: String(row.email) };
    } catch (error) {
      console.error("session-read-failed", error?.message);
    }
  }
  // Sessions the mounted auth kit wrote (platform-managed Google sign-in).
  const kitToken = parseCookies(request.headers.get("cookie"))["shipsite_session"];
  if (kitToken) {
    try {
      const hash = await sha256Hex(kitToken);
      const row = await env.DB
        .prepare("SELECT user_email FROM shipsite_sessions WHERE token_hash = ? AND expires_at > ?")
        .bind(hash, new Date().toISOString())
        .first();
      if (row?.user_email) return { email: String(row.user_email) };
    } catch {
      /* the kit's table exists once the bridge is bound */
    }
  }
  return null;
}

// ------------------------------------------------------------ entitlements

async function entitlement(env, email) {
  const now = Date.now();
  const orders = await env.DB
    .prepare("SELECT plan, status, stripe_customer_id FROM orders WHERE session_email = ? AND status = 'active'")
    .bind(email)
    .all();
  let tier = "free";
  let customerId = null;
  for (const order of orders.results ?? []) {
    if (order.plan === "pro" || order.plan === "pro-annual") tier = order.plan;
    else if (order.plan === "pack" && tier === "free") tier = "pack";
    customerId = customerId ?? order.stripe_customer_id;
  }
  const period = new Date(now).toISOString().slice(0, 7);
  let allowance = 0;
  let used = 0;
  let remaining = 0;
  if (tier === "pro" || tier === "pro-annual") {
    allowance = PRO_ALLOWANCE;
    const row = await env.DB
      .prepare("SELECT used FROM usage_counters WHERE account_email = ? AND visitor_id = ? AND period = ?")
      .bind(email, email, period)
      .first();
    used = row?.used ?? 0;
    remaining = Math.max(0, allowance - used);
  } else if (tier === "pack") {
    allowance = PACK_CREDITS;
    const row = await env.DB
      .prepare("SELECT COALESCE(SUM(used), 0) AS used FROM usage_counters WHERE account_email = ? AND period = 'pack'")
      .bind(email)
      .first();
    used = row?.used ?? 0;
    remaining = Math.max(0, allowance - used);
  }
  return { tier, allowance, used, remaining, period, customerId };
}

async function bumpUsage(env, email, visitorId, period) {
  await env.DB
    .prepare(
      `INSERT INTO usage_counters (visitor_id, account_email, period, used) VALUES (?, ?, ?, 1)
       ON CONFLICT (visitor_id, account_email, period) DO UPDATE SET used = used + 1`
    )
    .bind(visitorId, email, period)
    .run();
}

async function rateLimited(env, email) {
  const period = `rate:${Math.floor(Date.now() / MINUTE)}`;
  const row = await env.DB
    .prepare("SELECT used FROM usage_counters WHERE account_email = ? AND visitor_id = ? AND period = ?")
    .bind(email, email, period)
    .first();
  if ((row?.used ?? 0) >= 30) return true;
  await bumpUsage(env, email, email, period);
  return false;
}

// ------------------------------------------------------- artifact scanning

const MECHANICAL_NAMES = new Map([
  [0x200b, "U+200B"], [0x200c, "U+200C"], [0x200d, "U+200D"], [0x2060, "U+2060"],
  [0xfeff, "U+FEFF"], [0x200e, "U+200E"], [0x200f, "U+200F"],
  [0x202a, "U+202A"], [0x202b, "U+202B"], [0x202c, "U+202C"], [0x202d, "U+202D"], [0x202e, "U+202E"],
  [0x2066, "U+2066"], [0x2067, "U+2067"], [0x2068, "U+2068"], [0x2069, "U+2069"], [0x00ad, "U+00AD"],
]);

function mechanicalName(cp) {
  return MECHANICAL_NAMES.get(cp) ?? (cp >= 0xfe00 && cp <= 0xfe0f ? `U+${cp.toString(16).toUpperCase().padStart(4, "0")}` : null);
}

function codepointFindings(text) {
  const counts = new Map();
  for (const ch of text) {
    const name = mechanicalName(ch.codePointAt(0));
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([codepoint, count]) => ({ codepoint, count }));
}

function stripMechanical(text) {
  let out = "";
  for (const ch of text) if (!mechanicalName(ch.codePointAt(0))) out += ch;
  return out;
}

// ------------------------------------------------------------- cloud rewrite

const REWRITE_SYSTEM = [
  "You rewrite AI-generated text so it reads as naturally human-written.",
  "Remove leftover template markup and invisible artifacts.",
  "Replace formulaic AI phrasing (\"delve into\", \"it is important to note\", \"a testament to\") with plain, direct phrasing.",
  "Keep the meaning, the facts, the language and the original structure (headings, lists, paragraph breaks).",
  "Never add commentary, notes or explanations. Return ONLY the rewritten text.",
].join(" ");

async function callRewriteModel(env, text) {
  const base = (env.LLM_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/openai").replace(/\/+$/, "");
  const response = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.LLM_API_KEY}` },
    body: JSON.stringify({
      model: env.LLM_MODEL || "gemini-2.0-flash",
      messages: [
        { role: "system", content: REWRITE_SYSTEM },
        { role: "user", content: text },
      ],
      temperature: 0.7,
      max_tokens: 8192,
    }),
  });
  if (!response.ok) throw new Error(`rewrite-upstream-${response.status}`);
  const body = await response.json();
  const content = body?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) throw new Error("rewrite-upstream-empty");
  return content.trim();
}

async function purgeAgedInputs(env) {
  if (!env.DB) return;
  try {
    await env.DB.prepare("DELETE FROM rewrite_inputs WHERE created_at < ?").bind(Date.now() - RETENTION_MS).run();
  } catch (error) {
    console.error("rewrite-purge-failed", error?.message);
  }
}

// One trial_task settlement per terminal cloud-rewrite job (ok or terminal
// failure), written with server facts only: no price is invented, so
// costMicros stays null while the upstream usage is unknown. Aggregate
// analytics only (a DNT/GPC browser is not counted), probe requests
// excluded, and nothing recorded outside production. jobId is stable across
// quick retries so a retried job stays one logical row.
function settleTrialTask(env, request, session, ent, source, outcome, hit) {
  const analyticsAllowed = request.headers.get("dnt") !== "1" && request.headers.get("sec-gpc") !== "1";
  const probe = (request.headers.get("x-shipsite-probe") ?? "").includes("1");
  return recordTrialTask(env.DB, {
    projectId: env.SHIPSITE_PROJECT_ID,
    jobId: `wr_${session.email}:${Math.floor(Date.now() / 600000)}:${source.length}`,
    completedAt: new Date().toISOString(),
    access: ent.tier === "free" ? "free" : "paid",
    outcome,
    costMicros: null,
    allowance: ent.allowance,
    hit,
    coveredFrom: null,
    analyticsAllowed,
    production: env.SHIPSITE_ENVIRONMENT === "production",
    realVisitor: !probe,
    probe,
    test: false,
    sample: false,
  });
}

async function handleRewrite(request, env, ctx) {
  if (!env.DB) return apiError(request, 500, "internal_error", "database not bound", env);
  const session = await readSession(env, request);
  if (!session) return apiError(request, 401, "auth_required", undefined, env);
  if (await rateLimited(env, session.email)) return apiError(request, 429, "rate_limited", undefined, env);
  let body = null;
  try {
    body = await request.json();
  } catch {
    return apiError(request, 400, "invalid_input", undefined, env);
  }
  const source = typeof body?.source === "string" ? body.source : "";
  if (!source.trim() || source.length > 50000) return apiError(request, 400, "invalid_input", undefined, env);
  if (!env.LLM_API_KEY) {
    return apiError(request, 503, "api_key_missing", "cloud rewrite is not connected yet; the free on-device lane still works", env);
  }
  const ent = await entitlement(env, session.email);
  if (ent.remaining <= 0) {
    ctx?.waitUntil?.(settleTrialTask(env, request, session, ent, source, "error", true).catch(() => undefined));
    return apiError(request, 402, "allowance_exhausted", "tier limit reached; buy Pro or a credit pack", env);
  }
  ctx?.waitUntil?.(purgeAgedInputs(env));
  let modelText;
  try {
    modelText = await callRewriteModel(env, stripMechanical(source));
  } catch (error) {
    console.error("rewrite-upstream-failed", error?.message);
    ctx?.waitUntil?.(settleTrialTask(env, request, session, ent, source, "error", false).catch(() => undefined));
    return apiError(request, 503, "rewrite_unavailable", "the cloud rewrite did not answer; try again in a moment", env);
  }
  const rewritten = stripMechanical(modelText);
  const findingsBefore = codepointFindings(source);
  const findingsAfter = codepointFindings(rewritten);
  const recheck = findingsAfter.length === 0 ? "verified_clean" : "not_yet_clean";
  const pack = ent.tier === "pack";
  const period = pack ? "pack" : ent.period;
  const visitorId = pack ? `${session.email}:pack` : session.email;
  await bumpUsage(env, session.email, visitorId, period);
  ctx?.waitUntil?.(settleTrialTask(env, request, session, ent, source, "ok", false).catch(() => undefined));
  const inputId = crypto.randomUUID();
  ctx?.waitUntil?.(
    env.DB
      .prepare("INSERT INTO rewrite_inputs (id, account_email, source, created_at) VALUES (?, ?, ?, ?)")
      .bind(inputId, session.email, source, Date.now())
      .run()
      .catch((error) => console.error("rewrite-input-store-failed", error?.message))
  );
  return json(
    {
      rewritten,
      findings_before: findingsBefore,
      findings_after: findingsAfter,
      recheck,
      remaining: Math.max(0, ent.remaining - 1),
    },
    200,
    env
  );
}

// ---------------------------------------------------------------- payments

function payKey(env) {
  return String(env.SHIPSITE_ENVIRONMENT) === "production" ? env.PAYMENT_SECRET_KEY : env.PAYMENT_TEST_SECRET_KEY;
}

function sellingEnabled(env) {
  return String(env.PUBLIC_SALES_ALLOWED ?? "true").toLowerCase() === "true" && !!payKey(env);
}

const PLAN_AMOUNTS = {
  pro: { unit_amount: 500, usd: 5, recurring: "month", name: "Pro — 380 cloud generations a month" },
  "pro-annual": { unit_amount: 5000, usd: 50, recurring: "year", name: "Pro yearly — 380 cloud generations a month, billed yearly" },
  pack: { unit_amount: 299, usd: 2.99, recurring: null, name: "Credit pack — 95 cloud generations" },
};

async function stripeApi(env, path, init) {
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${payKey(env)}`, ...(init?.headers ?? {}) },
  });
  return { ok: response.ok, status: response.status, body: await response.json().catch(() => null) };
}

async function handlePayPlan(request, env) {
  if (!env.DB) return apiError(request, 500, "internal_error", "database not bound", env);
  const session = await readSession(env, request);
  if (!session) return json({ tier: "free", allowance_month: 0, used_month: 0 }, 200, env);
  const ent = await entitlement(env, session.email);
  return json(
    { tier: ent.tier, allowance_month: ent.allowance, used_month: ent.used, remaining: ent.remaining },
    200,
    env
  );
}

async function handlePayCheckout(request, env, url) {
  const plan = url.searchParams.get("plan") ?? "";
  if (!PLAN_IDS.includes(plan)) return apiError(request, 400, "unknown_plan", undefined, env);
  if (!env.DB) return apiError(request, 500, "internal_error", "database not bound", env);
  if (!sellingEnabled(env)) return apiError(request, 503, "payment_not_connected", undefined, env);
  const session = await readSession(env, request);
  const price = PLAN_AMOUNTS[plan];
  const orderId = crypto.randomUUID();
  // Persist the order before the buyer is redirected.
  await env.DB
    .prepare("INSERT INTO orders (id, session_email, plan, status, amount_usd, created_at) VALUES (?, ?, ?, 'pending', ?, ?)")
    .bind(orderId, session?.email ?? null, plan, price.usd, Date.now())
    .run();
  const params = new URLSearchParams();
  params.set("mode", price.recurring ? "subscription" : "payment");
  params.set("success_url", `${url.origin}/api/pay/return?session_id={CHECKOUT_SESSION_ID}`);
  params.set("cancel_url", `${url.origin}/pricing/`);
  params.set("client_reference_id", orderId);
  params.set("metadata[shipsite_project_id]", String(env.SHIPSITE_PROJECT_ID ?? ""));
  params.set("metadata[shipsite_tier_id]", plan);
  params.set("metadata[order_id]", orderId);
  params.set("line_items[0][quantity]", "1");
  params.set("line_items[0][price_data][currency]", "usd");
  params.set("line_items[0][price_data][unit_amount]", String(price.unit_amount));
  params.set("line_items[0][price_data][product_data][name]", price.name);
  if (price.recurring) params.set("line_items[0][price_data][recurring][interval]", price.recurring);
  if (session?.email) params.set("customer_email", session.email);
  const created = await stripeApi(env, "checkout/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
  if (!created.ok || !created.body?.id || !created.body?.url) {
    console.error("checkout-create-failed", created.status, created.body?.error?.message);
    return apiError(request, 503, "payment_not_connected", undefined, env);
  }
  await env.DB
    .prepare("UPDATE orders SET provider_session_id = ?, updated_at = ? WHERE id = ?")
    .bind(created.body.id, Date.now(), orderId)
    .run();
  return json({ redirect_url: created.body.url }, 200, env);
}

async function handlePayReturn(request, env, url) {
  const sessionId = url.searchParams.get("session_id");
  if (!sessionId) return apiError(request, 400, "missing_session", undefined, env);
  if (!env.DB) return apiError(request, 500, "internal_error", "database not bound", env);
  const order = await env.DB
    .prepare("SELECT id, status, plan FROM orders WHERE provider_session_id = ?")
    .bind(sessionId)
    .first();
  let status = order?.status === "active" ? "active" : order?.status === "refunded" ? "failed" : "pending";
  if (payKey(env) && order) {
    const checked = await stripeApi(env, `checkout/sessions/${encodeURIComponent(sessionId)}`, { method: "GET" });
    const cs = checked.body;
    if (checked.ok && cs?.metadata?.shipsite_project_id === String(env.SHIPSITE_PROJECT_ID ?? "") && cs?.metadata?.order_id === order.id) {
      if (cs.payment_status === "paid" || cs.status === "complete") {
        await env.DB
          .prepare("UPDATE orders SET status = 'active', stripe_customer_id = ?, updated_at = ? WHERE id = ? AND status = 'pending'")
          .bind(typeof cs.customer === "string" ? cs.customer : null, Date.now(), order.id)
          .run();
        status = "active";
      } else if (cs.status === "expired") {
        status = "failed";
      }
    }
  }
  if (wantsHtml(request)) {
    const words =
      status === "active"
        ? ["You're set", "Your purchase is recorded. Back to the remover to keep working."]
        : status === "failed"
          ? ["That checkout didn't finish", "The checkout session ended without a payment. Nothing was charged; you can start again from the pricing page."]
          : ["Payment still confirming", "The payment has not been confirmed yet. Reload in a moment and this page will catch up."];
    return humanPage(200, words[0], words[1], env);
  }
  return json({ status }, 200, env);
}

async function handlePayWebhook(request, env) {
  const raw = await request.text();
  let event = null;
  const signature = request.headers.get("stripe-signature");
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET;
  if (webhookSecret && signature) {
    const parts = Object.fromEntries(signature.split(",").map((p) => p.split("=")));
    const expected = await crypto.subtle.importKey("raw", encoder.encode(webhookSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const mac = await crypto.subtle.sign("HMAC", expected, encoder.encode(`${parts.t}.${raw}`));
    const digest = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
    if (digest !== parts.v1) return json({ error: "bad_signature" }, 400, env);
    event = await JSON.parse(raw).catch(() => null);
  } else if (payKey(env)) {
    // No webhook signing secret bound yet: verify the event by reading it back
    // from Stripe itself. An unsigned, unprovable body writes nothing.
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return json({ error: "bad_signature" }, 400, env);
    }
    const fetched = await stripeApi(env, `events/${encodeURIComponent(String(parsed?.id ?? ""))}`, { method: "GET" });
    if (!fetched.ok || !fetched.body?.id) return json({ error: "bad_signature" }, 400, env);
    event = fetched.body;
  } else {
    return json({ error: "bad_signature" }, 400, env);
  }
  if (!env.DB) return json({ received: true }, 200, env);
  const type = String(event?.type ?? "");
  const seen = await env.DB.prepare("SELECT id FROM orders WHERE stripe_event_id = ?").bind(String(event.id)).first();
  if (seen) return json({ received: true }, 200, env);
  const object = event?.data?.object ?? {};
  const projectOk = (object?.metadata?.shipsite_project_id ?? "") === String(env.SHIPSITE_PROJECT_ID ?? "");
  const orderId = object?.metadata?.order_id ?? object?.client_reference_id ?? null;
  if (type === "checkout.session.completed" && projectOk && orderId) {
    await env.DB
      .prepare(
        `UPDATE orders SET status = 'active', stripe_event_id = ?, stripe_customer_id = ?, updated_at = ?
         WHERE id = ? AND status = 'pending'`
      )
      .bind(
        String(event.id),
        typeof object.customer === "string" ? object.customer : null,
        Date.now(),
        String(orderId)
      )
      .run();
  } else if ((type === "charge.refunded" || type === "customer.subscription.deleted") && projectOk && orderId) {
    await env.DB
      .prepare("UPDATE orders SET status = ?, stripe_event_id = ?, updated_at = ? WHERE id = ? AND status = 'active'")
      .bind(type === "charge.refunded" ? "refunded" : "canceled", String(event.id), Date.now(), String(orderId))
      .run();
  }
  return json({ received: true }, 200, env);
}

async function handlePayPortal(request, env) {
  if (!sellingEnabled(env)) return apiError(request, 503, "payment_not_connected", undefined, env);
  if (!env.DB) return apiError(request, 500, "internal_error", "database not bound", env);
  const session = await readSession(env, request);
  const ent = session ? await entitlement(env, session.email) : null;
  if (!session || !ent?.customerId || (ent.tier !== "pro" && ent.tier !== "pro-annual")) {
    return apiError(request, 403, "no_subscription", undefined, env);
  }
  const params = new URLSearchParams();
  params.set("customer", ent.customerId);
  params.set("return_url", `${new URL(request.url).origin}/pricing/`);
  const created = await stripeApi(env, "billing_portal/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
  if (!created.ok || !created.body?.url) return apiError(request, 503, "payment_not_connected", undefined, env);
  return json({ redirect_url: created.body.url }, 200, env);
}

// Shipsite reads this on the live site to count revenue by project and products.
async function handlePayStatus(request, env) {
  const key = String(payKey(env) ?? "");
  const mode = /^s[kr]_live_/.test(key) ? "live" : key ? "test" : "setup";
  return json(
    {
      keysBound: !!key,
      mode,
      project: env.SHIPSITE_PROJECT_ID ?? null,
      products: [...PLAN_IDS],
    },
    200,
    env
  );
}

// ------------------------------------------------------------------- auth

async function handleAuthFallback(request, env, path) {
  if (path === "/api/auth/config") {
    return json({ google: false, sign_in_ready: false, email_link_ready: false }, 200, env);
  }
  if (path === "/api/auth/me") {
    const session = await readSession(env, request);
    if (!session) return json({ signed_in: false, signedIn: false, email: null, error: "auth_required" }, 401, env);
    const ent = await entitlement(env, session.email);
    const subscription = ent.tier === "pro" || ent.tier === "pro-annual";
    return json(
      {
        signed_in: true,
        signedIn: true,
        email: session.email,
        user: { email: session.email, name: null, picture: null },
        plan: ent.tier,
        subscription,
      },
      200,
      env
    );
  }
  if (path === "/api/auth/logout") {
    const clear = [
      "wm_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax",
      "shipsite_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax",
      "shipsite_session_hint=; Path=/; Max-Age=0; SameSite=Lax",
    ];
    const headers = { "Set-Cookie": clear.join(", ") };
    const isFetch = (request.headers.get("x-requested-with") ?? "").toLowerCase() === "fetch";
    if (isFetch || !wantsHtml(request)) {
      return json({ signed_out: true, signedOut: true }, 200, env, headers);
    }
    return new Response(null, { status: 303, headers: { Location: "/", ...headers } });
  }
  // /api/auth/google/start and /api/auth/google/callback: no Google client is
  // configured yet (owner adds it at launch), so the flow cannot begin.
  const detail = "Google sign-in is not connected yet";
  return apiError(request, 503, "google_auth_not_configured", detail, env);
}

// ----------------------------------------------------------------- contact

const contactRate = new Map();

async function handleContact(request, env) {
  if (!env.DB) return apiError(request, 500, "internal_error", "database not bound", env);
  let body = null;
  try {
    body = await request.json();
  } catch {
    return apiError(request, 400, "invalid_input", undefined, env);
  }
  const email = String(body?.email ?? "").trim();
  const topic = String(body?.topic ?? "").trim();
  const message = String(body?.message ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !topic || message.length < 10 || message.length > 20000) {
    return apiError(request, 400, "invalid_input", undefined, env);
  }
  // 5 per hour per visitor: first by IP in this isolate, then by address in D1.
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  const bucketKey = await sha256Hex(ip);
  const now = Date.now();
  const bucket = (contactRate.get(bucketKey) ?? []).filter((t) => now - t < HOUR);
  if (bucket.length >= 5) return apiError(request, 429, "rate_limited", undefined, env);
  const mailed = await env.DB
    .prepare("SELECT COUNT(*) AS n FROM shipsite_contact_messages WHERE json_extract(payload, '$.email') = ? AND created_at > ?")
    .bind(email, new Date(now - HOUR).toISOString())
    .first();
  if ((mailed?.n ?? 0) >= 5) return apiError(request, 429, "rate_limited", undefined, env);
  bucket.push(now);
  contactRate.set(bucketKey, bucket);
  // Contract shape the owner's inbox reads: id "msg_" + 16 hex, the page the
  // message was sent from, a payload JSON (name, email, message) and an
  // ISO-8601 created_at.
  const hex = [...crypto.getRandomValues(new Uint8Array(8))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const payload = JSON.stringify({
    name: String(body?.name ?? "").trim().slice(0, 200),
    email,
    topic: topic.slice(0, 200),
    message,
  });
  await env.DB
    .prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)")
    .bind(`msg_${hex}`, new URL(request.url).pathname.slice(0, 200), payload, new Date(now).toISOString())
    .run();
  return json({ sent: true }, 200, env);
}

// ------------------------------------------------------------------ events

// The kit's aggregate event sink. Accepts one {name, path, props, sid} object
// (an empty sid is aggregate mode) or a small {events:[…]} batch. Aggregate
// analytics never retains identifiers: sid is dropped here and attempt_id and
// checkout references are stripped from props. trial_task is server-only.
const EVENT_NAME = /^[a-z][a-z0-9_]{1,48}$/;

async function handleEvents(request, env) {
  if (!env.DB) return json({ ok: true, stored: 0 }, 200, env);
  let body = null;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false }, 400, env);
  }
  const batch = Array.isArray(body?.events) ? body.events : [body];
  let stored = 0;
  for (const raw of batch.slice(0, 20)) {
    const name = typeof raw?.name === "string" ? raw.name : "";
    if (!EVENT_NAME.test(name) || name === "trial_task") continue;
    const path = typeof raw?.path === "string" && raw.path.startsWith("/") ? raw.path.slice(0, 512) : "/";
    const incoming = raw?.props && typeof raw.props === "object" && !Array.isArray(raw.props) ? raw.props : {};
    const props = {};
    for (const [key, value] of Object.entries(incoming)) {
      if (key === "constructor" || key === "prototype" || key === "__proto__") continue;
      if (key === "attempt_id" || key === "ref") continue; // no identifiers in aggregate mode
      if (typeof value === "string") props[key] = value.slice(0, 512);
      else if (typeof value === "number" || typeof value === "boolean") props[key] = value;
    }
    if (typeof props.site_version_id === "string" && !/^[\w.-]{1,128}$/.test(props.site_version_id)) {
      delete props.site_version_id; // never keep a browser-claimed version id
    }
    await env.DB
      .prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(`evt_${crypto.randomUUID()}`, name, path, JSON.stringify(props), new Date().toISOString(), "")
      .run();
    stored++;
  }
  return json({ ok: true, stored }, 200, env);
}

// ----------------------------------------------------------------- router

const KNOWN_ROUTES = new Set([
  "POST /api/rewrite",
  "GET /api/pay/plan",
  "GET /api/pay/checkout",
  "GET /api/pay/return",
  "POST /api/pay/webhook",
  "GET /api/pay/portal",
  "GET /api/pay/status",
  "POST /api/_site/contact",
  "POST /api/_site/events",
]);
const AUTH_PATHS = new Set(["/api/auth/config", "/api/auth/me", "/api/auth/logout", "/api/auth/google/start", "/api/auth/google/callback"]);

export async function handleApi(request, env, ctx) {
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return null;
  }
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (!path.startsWith("/api/")) return null;
  try {
    if (AUTH_PATHS.has(path)) {
      // The mounted kit owns these when the platform bridge pair is bound;
      // it answers null otherwise and the site's fallback serves the request.
      const handled = await handleShipsiteAuth(request, env).catch(() => null);
      if (handled) return handled;
      return await handleAuthFallback(request, env, path);
    }
    const route = `${request.method} ${path}`;
    if (!KNOWN_ROUTES.has(route)) {
      if ([...KNOWN_ROUTES].some((known) => known.endsWith(path))) {
        return apiError(request, 405, "method_not_allowed", undefined, env);
      }
      return null; // unknown /api path → the static 404 page
    }
    if (route === "POST /api/rewrite") return await handleRewrite(request, env, ctx);
    if (route === "GET /api/pay/plan") return await handlePayPlan(request, env);
    if (route === "GET /api/pay/checkout") return await handlePayCheckout(request, env, url);
    if (route === "GET /api/pay/return") return await handlePayReturn(request, env, url);
    if (route === "POST /api/pay/webhook") return await handlePayWebhook(request, env);
    if (route === "GET /api/pay/portal") return await handlePayPortal(request, env);
    if (route === "GET /api/pay/status") return await handlePayStatus(request, env);
    if (route === "POST /api/_site/contact") return await handleContact(request, env);
    if (route === "POST /api/_site/events") return await handleEvents(request, env);
    return null;
  } catch (error) {
    console.error("api-unhandled", path, error?.message);
    return apiError(request, 500, "internal_error", undefined, env);
  }
}
