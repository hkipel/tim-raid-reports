import * as wcl from "./wcl.js";
import { readLog, build, roster } from "./report.js";
import { IMAGES, ready } from "./draw.js";
import { raidOf } from "./raids.js";

const $ = (id) => document.getElementById(id);
const show = (id, on = true) => { $(id).hidden = !on; };
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const keep = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
let raw = null, model = null, busy = false, clock = 0, urls = [], steps = [];

// ------------------------------------------------ page state
function account() {
  const left = wcl.pointsLeft(), id = wcl.clientId(), inn = wcl.signedIn();
  show("setup", !id); show("out", inn); $("go").disabled = busy || !id;
  $("go").textContent = busy ? "Working…" : inn || !id ? "Make the report" : "Sign in and make the report";
  $("quota").textContent = left === null ? (inn ? "Signed in to Warcraft Logs." : id ? "You’ll sign in with your own Warcraft Logs account." : "") : `${Math.floor(left)} of ${wcl.quota.limit} Warcraft Logs points left this hour.`;
}
function saved() {
  const all = Object.values(keep.get("reports", {})).sort((a, b) => b.day.localeCompare(a.day));
  show("recent", all.length > 0);
  $("list").replaceChildren(...all.map((m) => el("li", {},
    el("button", { type: "button", className: "text", textContent: m.date, onclick: () => { raw = null; present(m); } }), el("span", { textContent: `${m.guild || "No guild"}, ${m.kills} ${raidOf(m).name} boss kill${m.kills === 1 ? "" : "s"}` }),
    el("button", { type: "button", className: "text", textContent: "Remove", ariaLabel: `Remove ${m.date}`, onclick: () => { const r = keep.get("reports", {}); delete r[m.code]; keep.set("reports", r); saved(); } }))));
}
function remember(m) {
  const all = Object.values({ ...keep.get("reports", {}), [m.code]: { ...m, at: Date.now() } }).sort((a, b) => b.at - a.at).slice(0, 8);
  keep.set("reports", Object.fromEntries(all.map((x) => [x.code, x])));
  saved();
}
function step(text) {
  steps.at(-1)?.classList.add("done");
  if (text) { const li = el("li", { textContent: text }); steps.push(li); $("steps").append(li); }
}
function fail(e) {
  console.error(e); clearInterval(clock);
  const limit = e.kind === "limit";
  $("etitle").textContent = limit ? "Hourly limit reached" : e.kind === "report" ? "That log can’t be used" : e.kind === "auth" ? "Sign-in needed" : e.kind === "network" ? "Can’t reach Warcraft Logs" : "Something went wrong";
  $("etext").textContent = limit ? `${e.message} Warcraft Logs gives a set number of points each hour. Reports already on this device still open.` : e.kind ? e.message : `The report couldn’t be finished: ${e.message}`;
  show("eclock", limit);
  if (limit) {
    const tick = () => {
      if (!e.resetAt) { $("eclock").textContent = "Try again within the hour."; return; }
      const s = Math.max(0, Math.round((e.resetAt - Date.now()) / 1000));
      $("eclock").textContent = s ? `Try again in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} (at ${new Date(e.resetAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })})` : "You can try again now.";
      if (!s) { clearInterval(clock); account(); }
    };
    tick(); clock = setInterval(tick, 1000);
  }
  show("error"); $("error").scrollIntoView({ block: "nearest" });
}

// ------------------------------------------------ making a report
async function run(code, wipes = null, roles = {}, raid = null) {
  if (busy) return;
  busy = true; steps = []; clearInterval(clock); $("steps").replaceChildren(); show("error", false); show("result", false); show("progress"); account();
  try {
    raw = await readLog(code, { wipes, raid, step }); step("Drawing the images");
    const m = build(raw, roles); remember(m); await present(m); step();
  } catch (e) { fail(e); }
  busy = false; show("progress", false); account();
}
async function present(m) {
  model = m; await ready(); urls.forEach(URL.revokeObjectURL); urls = [];
  const figures = [];
  for (const im of IMAGES) {
    const canvas = await im.draw(m), blob = await new Promise((ok) => canvas.toBlob(ok, "image/png")), url = URL.createObjectURL(blob), file = `${im.id}-${m.day}.png`;
    urls.push(url); canvas.width = canvas.height = 0;
    const copy = el("button", { type: "button", className: "quiet", textContent: "Copy" });
    copy.onclick = async () => { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); copy.textContent = "Copied"; } catch { copy.textContent = "Copy isn’t allowed here"; } setTimeout(() => (copy.textContent = "Copy"), 2000); };
    figures.push(el("figure", { id: im.id, className: im.id === "wall-of-shame" ? "narrow" : "" },
      el("figcaption", {}, el("h3", { textContent: im.title }), el("div", { className: "buttons" }, copy, el("button", { type: "button", textContent: "Download", onclick: () => save(url, file) }))),
      el("img", { src: url, alt: `${im.title}, ${m.date}` })));
    figures.at(-1).dataset.file = file;
  }
  $("images").replaceChildren(...figures);
  $("jump").replaceChildren(...IMAGES.map((i) => el("a", { href: `#${i.id}`, textContent: i.title })));
  $("rtitle").textContent = m.date; $("rsub").textContent = [m.guild, `${m.kills} ${raidOf(m).name} boss kill${m.kills === 1 ? "" : "s"}`, m.wipes ? `${m.wipes} wipe${m.wipes === 1 ? "" : "s"} in the awards` : ""].filter(Boolean).join(", ");
  tuner(); show("error", false); show("result"); $("result").scrollIntoView({ block: "start" });
}
function save(url, file) { el("a", { href: url, download: file }).click(); }
$("all").onclick = async () => { for (const [i, f] of [...$("images").children].entries()) { save(urls[i], f.dataset.file); await new Promise((r) => setTimeout(r, 350)); } };

// ------------------------------------------------ adjusting roles and wipes
function tuner() {
  show("tune", !!raw); show("tuner", false); $("tune").setAttribute("aria-expanded", "false"); if (!raw) return;
  const on = new Set(raw.counted.map((f) => f.id)), died = new Set(raw.diedOn), len = (f) => { const s = Math.round((f.endTime - f.startTime) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  $("wipes").replaceChildren(...(raw.pulls.length ? [el("h3", { textContent: "Wipes to count in the awards" }), el("p", { textContent: "Pulls where nobody died are treated as resets and left out." }),
    ...raw.pulls.map((f) => el("label", {}, el("input", { type: "checkbox", value: f.id, checked: on.has(f.id) }), `${f.name}, ${len(f)}${died.has(f.id) ? "" : ", nobody died"}`))] : []));
  $("raids").replaceChildren(...(raw.raids.length > 1 ? [el("h3", { textContent: "Raid" }), ...raw.raids.map((r) => el("label", {}, el("input", { type: "radio", name: "raid", value: r.key, checked: r.key === raw.raid.key }), `${r.name}, ${r.kills} boss kill${r.kills === 1 ? "" : "s"}`))] : []));
  const roles = raw.chosen ?? {};
  $("roles").replaceChildren(...roster(raw).map((p) => { const s = el("select", { id: `role-${p.id}` }, ...[["dps", "Damage"], ["tank", "Tank"], ["healer", "Healer"]].map(([v, t]) => el("option", { value: v, textContent: t }))); s.value = roles[p.id] ?? p.role; s.dataset.was = p.role; s.dataset.id = p.id; return el("label", { htmlFor: s.id }, p.name, s); }));
}
$("tune").onclick = () => { const on = $("tuner").hidden; show("tuner", on); $("tune").setAttribute("aria-expanded", String(on)); };
$("tuner").onsubmit = async (e) => {
  e.preventDefault();
  const roles = Object.fromEntries([...$("roles").querySelectorAll("select")].filter((s) => s.value !== s.dataset.was).map((s) => [s.dataset.id, s.value]));
  const wipes = [...$("wipes").querySelectorAll("input:checked")].map((i) => Number(i.value)), had = raw.counted.map((f) => f.id);
  const raid = $("raids").querySelector("input:checked")?.value ?? raw.raid.key;
  if (raid !== raw.raid.key) return run(raw.code, null, {}, raid);
  if (wipes.length !== had.length || wipes.some((w) => !had.includes(w))) { await run(raw.code, wipes, roles, raid); if (raw) { raw.chosen = roles; tuner(); } return; }
  raw.chosen = roles;
  try { const m = build(raw, roles); remember(m); await present(m); } catch (x) { fail(x); }
};

// ------------------------------------------------ controls
$("form").onsubmit = async (e) => {
  e.preventDefault();
  const code = wcl.reportCode($("link").value);
  $("hint").textContent = code ? "" : $("link").value.trim() ? "That doesn’t look like a Warcraft Logs report link." : "Paste a report link first.";
  if (!code) return $("link").focus();
  if (!wcl.signedIn()) { try { sessionStorage.setItem("wanted", $("link").value); } catch { /* they can paste it again */ } return wcl.signIn(); }
  run(code);
};
$("link").oninput = () => { $("hint").textContent = ""; };
$("out").onclick = () => { wcl.signOut(); account(); };
$("example").onclick = async () => { try { raw = null; await present(await (await fetch("sample.json")).json()); } catch (e) { fail(e); } };
$("redirect").textContent = wcl.redirectUri();
$("copyredirect").onclick = async () => { try { await navigator.clipboard.writeText(wcl.redirectUri()); $("copyredirect").textContent = "Copied"; } catch { getSelection().selectAllChildren($("redirect")); } };
$("tryform").onsubmit = (e) => { e.preventDefault(); wcl.setClientId($("tryid").value); account(); };
setInterval(() => { if (!busy) account(); }, 30000);

saved(); account();
try {
  const back = await wcl.finishSignIn();
  account();
  let wanted = ""; try { wanted = sessionStorage.getItem("wanted") ?? ""; sessionStorage.removeItem("wanted"); } catch { /* nothing kept */ }
  if (wanted) { $("link").value = wanted; if (back && wcl.reportCode(wanted)) run(wcl.reportCode(wanted)); }
} catch (e) { fail(e); }
