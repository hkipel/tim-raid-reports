// Sign-in with Warcraft Logs (OAuth with PKCE, so no secret is needed) and the GraphQL client.
import { CLIENT_ID } from "./config.js";

const LOGIN = "https://forever.warcraftlogs.com";
// Forever's API is served from the classic address. Its own address stays as a fallback in case that changes.
const APIS = ["https://classic.warcraftlogs.com", "https://forever.warcraftlogs.com", "https://www.warcraftlogs.com"];
const RATE = "rateLimitData { limitPerHour pointsSpentThisHour pointsResetIn }";

export class WclError extends Error { constructor(message, kind = "other") { super(message); this.kind = kind; } }
export class LimitError extends WclError {
  constructor(resetAt, detail) { super(detail, "limit"); this.resetAt = resetAt; }
}

const store = {
  get(area, k) { try { return area.getItem(k); } catch { return null; } },
  set(area, k, v) { try { v === null ? area.removeItem(k) : area.setItem(k, v); } catch { /* private window */ } },
};
export const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, "");
export const clientId = () => CLIENT_ID.trim() || (store.get(localStorage, "wcl_client") ?? "");
export const setClientId = (id) => store.set(localStorage, "wcl_client", id.trim() || null);

const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export async function signIn() {
  const verifier = b64(crypto.getRandomValues(new Uint8Array(48)));
  const state = b64(crypto.getRandomValues(new Uint8Array(18)));
  store.set(sessionStorage, "wcl_login", JSON.stringify({ verifier, state }));
  const challenge = b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  location.href = `${LOGIN}/oauth/authorize?` + new URLSearchParams({ client_id: clientId(), code_challenge: challenge,
    code_challenge_method: "S256", state, redirect_uri: redirectUri(), response_type: "code" });
}

/** Finish a sign-in if Warcraft Logs just sent us back here. Returns true if it did. */
export async function finishSignIn() {
  const q = new URLSearchParams(location.search);
  if (!q.has("code") && !q.has("error")) return false;
  history.replaceState(null, "", redirectUri());
  const saved = JSON.parse(store.get(sessionStorage, "wcl_login") ?? "null");
  store.set(sessionStorage, "wcl_login", null);
  if (q.has("error")) throw new WclError("Warcraft Logs sign-in was cancelled. Sign in again to make a report.", "auth");
  if (!saved || saved.state !== q.get("state")) throw new WclError("That sign-in expired. Please sign in again.", "auth");
  let res;
  try {
    res = await fetch(`${LOGIN}/oauth/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId(), code_verifier: saved.verifier, redirect_uri: redirectUri(), grant_type: "authorization_code", code: q.get("code") }) });
  } catch { throw new WclError("Couldn't reach Warcraft Logs to finish signing in. Check your connection and try again.", "network"); }
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    throw new WclError(body.error === "invalid_client"
      ? "Warcraft Logs didn't recognise this site's client ID. Check it in config.js, and that the client was created as a public client."
      : `Warcraft Logs refused the sign-in (${body.error ?? res.status}). Please try again.`, "auth");
  }
  store.set(localStorage, "wcl_token", JSON.stringify({ token: body.access_token, until: Date.now() + ((body.expires_in ?? 3600) - 60) * 1000 }));
  return true;
}
const token = () => {
  const t = JSON.parse(store.get(localStorage, "wcl_token") ?? "null");
  return t && t.until > Date.now() ? t.token : null;
};
export const signedIn = () => !!token();
export const signOut = () => store.set(localStorage, "wcl_token", null);

let api = 0;
export const quota = { limit: null, spent: null, resetAt: null };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const pointsLeft = () => (quota.limit === null ? null : quota.resetAt < Date.now() ? quota.limit : Math.max(0, quota.limit - quota.spent));

export function limitReached(detail = "The Warcraft Logs hourly limit has been reached.") {
  return new LimitError(quota.resetAt && quota.resetAt > Date.now() ? quota.resetAt : null, detail);
}

/** Run one GraphQL query. The hourly quota rides along with every query. */
export async function gql(inner, variables = {}, args = "") {
  const query = `query${args} { ${RATE} ${inner} }`;
  let tries = 0, moved = 0;
  for (;;) {
    const t = token();
    if (!t) throw new WclError("Your Warcraft Logs sign-in has expired. Sign in again.", "auth");
    let res;
    try {
      res = await fetch(`${APIS[api]}/api/v2/user`, { method: "POST", headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query, variables }) });
    } catch {
      if (tries++ < 1) { await sleep(800); continue; }
      throw new WclError("Couldn't reach Warcraft Logs. Check your connection and try again.", "network");
    }
    if (res.status === 429) {
      const wait = Number(res.headers.get("retry-after"));
      if (wait > 0) quota.resetAt = Date.now() + wait * 1000;
      throw limitReached();
    }
    if (res.status === 401) { signOut(); throw new WclError("Your Warcraft Logs sign-in has expired. Sign in again.", "auth"); }
    if (res.status === 404 && moved++ < APIS.length - 1) { api = (api + 1) % APIS.length; continue; }
    if (res.status >= 500 && tries++ < 2) { await sleep(1000 * tries); continue; }
    const json = await res.json().catch(() => null);
    const said = json?.errors?.map((e) => e.message).join("; ") ?? json?.error ?? json?.message;
    if (/rate limit|too many requests|exceeded.*(limit|points)/i.test(said ?? "")) throw limitReached();
    if (json?.data?.rateLimitData) {
      const r = json.data.rateLimitData;
      Object.assign(quota, { limit: r.limitPerHour, spent: r.pointsSpentThisHour, resetAt: Date.now() + r.pointsResetIn * 1000 });
    }
    if (/permission|private/i.test(said ?? "")) throw new WclError("That log is private. Ask whoever uploaded it to make it public or unlisted.", "report");
    if (/does not exist|not found|no such/i.test(said ?? "")) throw new WclError("Warcraft Logs has no report at that link. Check it and paste it again.", "report");
    if (!res.ok || said || !json?.data) throw new WclError(`Warcraft Logs returned an error${said ? `: ${said}` : ` (HTTP ${res.status})`}.`);
    return json.data;
  }
}

/** The code in a log link, or null. Takes a full link or the bare code. */
export function reportCode(text) {
  const s = text.trim();
  const m = s.match(/^(?:https?:\/\/)?(?:[a-z]+\.)?warcraftlogs\.com\/reports\/((?:a:)?[A-Za-z0-9]{16})(?![A-Za-z0-9])/i) ?? s.match(/^((?:a:)?[A-Za-z0-9]{16})$/);
  return m ? m[1] : null;
}
