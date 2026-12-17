import { NextResponse } from "next/server";

/**
 * Public — the "Submit your project" section at the bottom of the home page posts here.
 *
 * Nothing is stored on this site. The submission is forwarded, server to server, to STMY OS
 * (`POST {STMY_OS_URL}/api/public/leads`, `Authorization: Bearer STMY_OS_LEADS_SECRET`), where it waits in
 * New leads until the team approves or denies it. STMY OS does the real validation and answers with
 * per-field messages; this route only screens out junk, bots and floods before they get that far.
 */

const MAX_BODY = 16_000;
const TIMEOUT_MS = 10_000;

// Only these keys are forwarded; anything else the browser sends is dropped.
const CONTACT_KEYS = ["full_name", "email", "telegram_handle", "x_handle", "linkedin_url"] as const;
const BUILDING_KEYS = [
  "project_name",
  "one_liner",
  "description",
  "traction",
  "team_line",
  "project_x_handle",
  "website",
  "deck_url",
] as const;
const EXPLORING_KEYS = ["persona", "note", "website"] as const;

// A small per-IP limiter (per server instance). STMY OS also limits per email and overall.
const WINDOW_MS = 10 * 60 * 1000;
const PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= PER_WINDOW) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5_000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  }
  return false;
}

/** The proxy's view of the client: x-real-ip, else the last x-forwarded-for hop (the first ones can be faked). */
function clientIp(request: Request): string {
  const real = request.headers.get("x-real-ip");
  if (real) return real.trim();
  const hops = (request.headers.get("x-forwarded-for") ?? "").split(",").map((h) => h.trim()).filter(Boolean);
  return hops.at(-1) ?? "unknown";
}

const fail = (status: number, error: string, fields?: Record<string, string>) =>
  NextResponse.json({ error, ...(fields ? { fields } : {}) }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  const base = (process.env.STMY_OS_URL ?? "").replace(/\/+$/, "");
  const secret = process.env.STMY_OS_LEADS_SECRET ?? "";
  if (!base || !secret) {
    console.error("[submit-project] STMY_OS_URL or STMY_OS_LEADS_SECRET is not set");
    return fail(503, "Submissions aren't open right now. Please try again later.");
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY) return fail(413, "That's too long. Please shorten your answers.");
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return fail(400, "Invalid request");
  }

  // Honeypot: a field people never see. Bots that fill it get a quiet "thanks" and nothing is sent.
  if (typeof body.company_site === "string" && body.company_site.trim() !== "") {
    return NextResponse.json({ success: true });
  }

  if (limited(clientIp(request))) {
    return fail(429, "Too many submissions. Please try again in a few minutes.");
  }

  const kind = body.kind === "building" || body.kind === "exploring" ? body.kind : null;
  if (!kind) return fail(400, "Tell us whether you're building something.", { kind: "Pick one." });

  const keys = [...CONTACT_KEYS, ...(kind === "building" ? BUILDING_KEYS : EXPLORING_KEYS)];
  const payload: Record<string, unknown> = {
    kind,
    contact_consent: body.contact_consent === true,
    origin: "superteam_my_site",
  };
  for (const k of keys) {
    const v = body[k];
    payload[k] = typeof v === "string" ? v.slice(0, 4000) : "";
  }

  let res: Response;
  try {
    res = await fetch(`${base}/api/public/leads`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (e) {
    console.error("[submit-project] STMY OS unreachable:", e instanceof Error ? e.message : e);
    return fail(502, "Couldn't send that right now. Please try again in a minute.");
  }

  let data: { ok?: boolean; error?: string; fields?: Record<string, string> } = {};
  try {
    data = await res.json();
  } catch {
    // fall through with an empty body
  }

  if (res.ok) return NextResponse.json({ success: true });
  if (res.status === 400) return fail(400, data.error || "Check the highlighted fields.", data.fields);
  if (res.status === 413) return fail(413, data.error || "That's too long. Please shorten your answers.");
  if (res.status === 429) return fail(429, data.error || "Too many submissions. Please try again later.");
  // 401 / 503 from STMY OS are setup problems on our side, not the visitor's.
  console.error("[submit-project] STMY OS answered", res.status, data.error);
  return fail(502, "Couldn't send that right now. Please try again in a minute.");
}
