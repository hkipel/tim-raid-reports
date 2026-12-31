// Draws the five images onto canvases. Sizes match the originals, so they stay sharp in Discord.
import { LABEL, listed } from "./report.js";
import { BRINGS, raidOf } from "./raids.js";

const INK = "#f4f4f4", INK2 = "#b6b6b6", GOLD = "#ffcf4d", BG = "#121212", BLUE = "#338ced", WARN = "#fbb315";
const CLASS = { Shaman: "#3f94ff", Warlock: "#9d9ef5", Priest: "#f0f0f0", Druid: "#ff8b26", Rogue: "#fff468", Paladin: "#f79ac4", Warrior: "#c69b6d", Hunter: "#aad372", Mage: "#3fc7eb" };
const cls = (c) => CLASS[c] ?? INK;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => `rgb(${rgb(a).map((x, i) => Math.round(x + (rgb(b)[i] - x) * t)).join(",")})`;
const fade = (h, a) => `rgba(${rgb(h).join(",")},${a})`;

const art = new Map();
function picture(name) {
  if (!art.has(name)) art.set(name, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`Missing picture: ${name}`)); i.src = new URL(`./assets/${name}.jpg`, import.meta.url).href; }));
  return art.get(name);
}
export async function ready() { await Promise.all([document.fonts.load("500 30px Inter", "Aé"), document.fonts.load("700 30px Inter", "Aé")]); }

class Sheet {
  constructor(w, h) { this.canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }); this.c = this.canvas.getContext("2d"); this.w = w; this.h = h; this.c.fillStyle = BG; this.c.fillRect(0, 0, w, h); }
  width(s, size, bold) { this.c.font = `${bold ? 700 : 500} ${size}px Inter, sans-serif`; return this.c.measureText(s).width; }
  text(x, y, s, size, { color = INK, bold = false, align = "left", max = 0, halo = false } = {}) {
    s = String(s); let w = this.width(s, size, bold);
    if (max && w > max) { size = Math.max(size * .62, size * max / w); w = this.width(s, size, bold); while (w > max && s.length > 2) { s = s.replace(/.…?$/u, "…"); w = this.width(s, size, bold); } }
    if (align === "center") x -= w / 2; else if (align === "right") x -= w;
    if (halo) { this.c.strokeStyle = "rgba(0,0,0,.75)"; this.c.lineWidth = 7; this.c.lineJoin = "round"; this.c.strokeText(s, x, y); }
    this.c.fillStyle = color; this.c.fillText(s, x, y); return w;
  }
  round(x, y, w, h, r, fill) { this.c.beginPath(); this.c.roundRect(x, y, w, h, r); if (fill) { this.c.fillStyle = fill; this.c.fill(); } }
  bar(x, y, w, h, fill) { this.round(x, y, Math.max(w, 6), h, [0, 6, 6, 0], fill); }
  rule(x1, y1, x2, y2, a = .16) { this.c.strokeStyle = `rgba(255,255,255,${a})`; this.c.lineWidth = 2; this.c.beginPath(); this.c.moveTo(x1, y1); this.c.lineTo(x2, y2); this.c.stroke(); }
  card(x, y, w, h, color) {
    const g = this.c.createLinearGradient(0, y, 0, y + Math.min(300, h)); g.addColorStop(0, mix("#191919", color, .14)); g.addColorStop(1, "#191919");
    this.round(x, y, w, h, 24, g); this.c.strokeStyle = fade(color, .6); this.c.lineWidth = 3; this.c.stroke();
  }
  /** Text over as many lines as it needs. Returns the y after the last one. */
  wrap(x, y, s, size, max, line, opt = {}) {
    let row = "";
    for (const word of s.split(" ")) { const next = row ? `${row} ${word}` : word; if (row && this.width(next, size, opt.bold) > max) { this.text(x, y, row, size, opt); y += line; row = word; } else row = next; }
    if (row) { this.text(x, y, row, size, opt); y += line; }
    return y;
  }
}
const measure = new Map();
function lines(s, size, max) { const t = measure.get("x") ?? measure.set("x", new Sheet(4, 4)).get("x"); let n = 1, row = ""; for (const w of s.split(" ")) { const next = row ? `${row} ${w}` : w; if (row && t.width(next, size) > max) { n++; row = w; } else row = next; } return n; }
const thousand = (v) => (v < 50 ? "0" : `${(v / 1000).toFixed(1)}K`), whole = (v) => `${Math.round(v / 1000)}K`;
const killsText = (m) => { const R = raidOf(m); return m.kills === R.total ? `All ${R.total} ${R.name} boss kills` : `${m.kills} ${R.name} boss kill${m.kills === 1 ? "" : "s"}`; };
const fromWipes = (n) => (n ? `, over ${n} wipe${n === 1 ? "" : "s"}` : "");

// ---------------------------------------------------------------- 1. awards
async function awards(m) {
  const CW = 880, CH = 980, G = 30, M = 30, HEAD = 240, s = new Sheet(2760, HEAD + CH * 2 + G + 118), W = s.w;
  s.text(W / 2, 104, `${raidOf(m).short} Raid Awards`, 82, { bold: true, align: "center" });
  s.text(W / 2, 170, `${m.date}  |  ${raidOf(m).name}, trash included${m.wipes ? `, plus ${m.wipes} wipe${m.wipes === 1 ? "" : "s"}` : ""}`, 36, { color: INK2, align: "center" });
  for (const [i, a] of m.awards.entries()) {
    const x = M + (i % 3) * (CW + G), y = HEAD + Math.floor(i / 3) * (CH + G), mid = x + CW / 2;
    s.c.save(); s.round(x, y, CW, CH, 24); s.c.clip(); s.c.drawImage(await picture(`award-${a.art}`), x, y, CW, CH); s.c.restore();
    s.round(x + 2, y + 2, CW - 4, CH - 4, 24); s.c.strokeStyle = fade(a.color, .85); s.c.lineWidth = 4; s.c.stroke();
    s.text(mid, y + 478, a.title.toUpperCase(), 44, { color: mix(a.color, "#ffffff", .45), bold: true, align: "center", max: CW - 80 });
    if (a.winners.length === 1) s.text(mid, y + 566, a.winners[0].name, 74, { color: cls(a.winners[0].cls), bold: true, align: "center", max: CW - 80 });
    else {
      let size = 68; const full = a.winners.map((w) => w.name).join("  &  "); while (size > 34 && s.width(full, size, true) > CW - 80) size -= 2;
      let q = mid - s.width(full, size, true) / 2;
      for (const [j, w] of a.winners.entries()) { if (j) q += s.text(q, y + 562, "  &  ", size, { color: INK2, bold: true }); q += s.text(q, y + 562, w.name, size, { color: cls(w.cls), bold: true }); }
    }
    s.text(mid, y + 692, a.number, 112, { color: GOLD, bold: true, align: "center" });
    s.text(mid, y + 744, a.unit, 35, { bold: true, align: "center", max: CW - 80 });
    s.text(mid, y + 794, a.line, 29, { color: INK2, align: "center", max: CW - 70 });
    if (a.runners.length) {
      s.rule(x + 60, y + 834, x + CW - 60, y + 834); s.text(x + 60, y + 882, "RUNNERS-UP", 22, { color: INK2, bold: true });
      const room = CW - 150, need = a.runners.reduce((t, r) => t + s.width(r, 31), 0), fit = need > room ? 31 * room / need : 31;
      s.text(x + 60, y + 930, a.runners[0], fit); if (a.runners[1]) s.text(x + CW - 60, y + 930, a.runners[1], fit, { align: "right" });
    }
  }
  const y = s.h - 118 + 44;
  s.text(M + 6, y, "Clutch heals: healed a raider between two hits when the second would have killed them. Boss fights only, no self-heals or shields. Casts stopped: interrupts recorded by Warcraft Logs.", 25, { color: INK2, max: W - 72 });
  s.text(M + 6, y + 38, `Potions: mana and healing potions, Dark Runes and Demonic Runes. ${m.infusions ? "No, You Go First counts Innervates and Power Infusions." : "No Power Infusion was cast, so No, You Go First counts Innervates."} Data: Warcraft Logs ${m.code}.`, 25, { color: INK2, max: W - 72 });
  return s.canvas;
}

// ---------------------------------------------------------------- 2. avoidable damage
async function avoidable(m) {
  const a = m.avoid, n = Math.max(a.players.length, 1), W = 2400, X = 30, Y = 210, CW = 1290, RX = 1350, RW = W - 30 - RX, CH = 1590, s = new Sheet(W, 1900);
  s.text(W / 2, 104, "Avoidable Damage Report", 82, { bold: true, align: "center" });
  s.text(W / 2, 166, `${m.date}  |  ${killsText(m)}`, 36, { color: INK2, align: "center" });
  s.card(X, Y, CW, CH, "#f58a1f"); s.text(X + 44, Y + 66, "Who stood in it", 44, { bold: true }); s.text(X + 44, Y + 108, "Avoidable damage taken per player, tanks left out", 27, { color: INK2 });
  const rh = Math.min(118, (CH - 168) / n), big = Math.min(60, rh * .64), bx = X + 500, bw = CW - 650, max = a.players[0]?.v || 1;
  for (const [i, p] of a.players.entries()) {
    const y = Y + 146 + i * rh, mid = y + rh / 2, t = Math.min(36, rh * .42);
    s.text(X + 84, mid + t * .36, i + 1, t * .92, { color: INK2, align: "right" }); s.text(X + 106, mid + t * .36, p.name, t, { bold: !i, max: 382 });
    const w = bw * p.v / max; s.bar(bx, mid - big / 2, w, big, cls(p.cls)); s.text(bx + Math.max(w, 6) + 16, mid + t * .36, thousand(p.v), t, { color: i ? INK : GOLD, bold: true });
  }
  s.rule(bx, Y + 146, bx, Y + 146 + n * rh, .3);
  s.card(RX, Y, RW, 214, "#e8604c");
  for (const [cx, big2, label] of [[.27, whole(a.total), "avoidable damage taken"], [.73, a.deaths ? `${a.bad} of ${a.deaths}` : "0", a.deaths ? "boss deaths were avoidable" : "deaths on boss kills"]]) { s.text(RX + RW * cx, Y + 118, big2, 92, { color: GOLD, bold: true, align: "center" }); s.text(RX + RW * cx, Y + 168, label, 30, { align: "center" }); }
  const y0 = Y + 244; s.card(RX, y0, RW, 800, "#3a8cf0"); s.text(RX + 44, y0 + 66, "What hit us hardest", 44, { bold: true });
  for (const [i, p] of a.spells.entries()) {
    const y = y0 + 100 + i * 113; let w = s.text(RX + 44, y + 30, p.name, 33, { bold: true });
    w += 16 + s.text(RX + 60 + w, y + 30, p.boss, 27, { color: INK2 }); s.text(RX + RW - 44, y + 30, p.tip, 27, { color: INK2, align: "right", max: RW - 110 - w });
    const b = (RW - 218) * p.v / a.spells[0].v; s.bar(RX + 44, y + 46, b, 36, "#3a8cf0"); s.text(RX + 58 + Math.max(b, 6), y + 76, whole(p.v), 32, { bold: true });
  }
  if (!a.spells.length) s.text(RX + 44, y0 + 140, "Nothing. Not one avoidable hit.", 33);
  const y1 = y0 + 830, h3 = Y + CH - y1; s.card(RX, y1, RW, h3, "#e8604c");
  s.text(RX + 44, y1 + 66, !a.deaths ? "Nobody died" : a.bad ? `The ${a.bad === 1 ? "" : `${a.bad} `}avoidable death${a.bad === 1 ? "" : "s"}` : `The ${a.deaths === 1 ? "one death, not" : `${a.deaths} deaths, none`} avoidable`, 44, { bold: true });
  for (const [i, r] of a.rows.entries()) { const y = y1 + 96 + i * 97; s.text(RX + 76, y + 54, r.n, 58, { color: GOLD, bold: true, align: "center" }); s.text(RX + 130, y + 32, r.what, 31, { bold: true, max: RW - 174 }); s.text(RX + 130, y + 70, r.who, 29, { color: INK2, max: RW - 174 }); }
  if (a.deaths) { const y = y1 + 391; s.rule(RX + 44, y, RX + RW - 44, y); s.text(RX + 44, y + 40, `Judged by the killing blow${a.more ? `. ${a.more} more not shown` : ""}.`, 29); if (a.bad && a.deaths > a.bad) s.text(RX + 44, y + 78, `The other ${a.deaths - a.bad === 1 ? "death was" : `${a.deaths - a.bad} deaths were`} not avoidable.`, 29, { color: INK2 }); }
  s.text(36, 1844, `Avoidable = ground effects, frontals and chasers that boss guides say to move out of. Trash, wipes and most spread-out mechanics are not counted. The ${whole(a.total)} total includes tanks.`, 25, { color: INK2, max: W - 72 });
  s.text(36, 1880, `${raidOf(m).avoidNote} Bars on the left use class colors. Data: Warcraft Logs ${m.code}.`, 25, { color: INK2, max: W - 72 });
  return s.canvas;
}

// ---------------------------------------------------------------- 3. debuffs
async function debuffs(m) {
  const CW = 880, CH = 732, G = 30, M = 30, HEAD = 230, WIDE = 520, W = 2760, n = m.cover.length, spare = n % 3, full = Math.floor(n / 3);
  const notes = [...m.coverNotes, `Original artwork. Data: Warcraft Logs ${m.code}.`], H = HEAD + full * (CH + G) + (spare ? WIDE + G : 0) + 30 + notes.length * 38;
  const accent = Object.fromEntries(Object.values(raidOf(m).bosses).map((x) => [x.key, x.color])), absent = m.absent ?? [], s = new Sheet(W, H), damage = ["S5", "FF", "CoE", "JoC", "JoW", "HM", "GoA"], survival = ["JoL", "TC", "Demo", "IS"];
  s.text(M + 4, 92, `${raidOf(m).name}: boss debuff coverage`, 68, { bold: true });
  s.text(M + 4, 146, `Share of the time each boss could be fought that the debuff was on it. ${m.date}.`, 32, { color: INK2 });
  let lx = M + 4; for (const [c, t] of [[BLUE, "81% or higher"], [WARN, "80% or lower"]]) { s.round(lx, 177, 30, 26, 5, c); lx += 42; lx += s.text(lx, 200, t, 28) + 44; }
  const block = (x, y, title, keys, b, bw) => {
    s.text(x + 32, y + 140, title, 21, { color: mix(accent[b.key], "#ffffff", .45), bold: true, halo: true });
    keys.forEach((k, i) => {
      const by = y + 152 + i * 48, gone = absent.includes(k), p = b.cov[k] ?? 0, r = p >= 99.95 ? 100 : p >= 99 ? 99 : Math.round(p), bx = x + 272, low = r <= 80;
      s.text(bx - 18, by + 26, LABEL[k], 25, { align: "right", halo: true }); s.round(bx, by, bw, 31, 5, "rgba(10,10,13,.62)");
      if (gone) return s.text(bx + 14, by + 24, `No ${BRINGS[k].join(" or ")} in the raid`, 21, { color: "#8e8e8e" });
      if (r > 0) s.round(bx, by, Math.max(bw * p / 100, 10), 31, 5, low ? WARN : BLUE);
      s.round(bx + bw + 7, by - 3, 90, 37, 7, "rgba(8,8,10,.66)"); s.text(bx + bw + 16, by + 27, `${r}%`, 28, { color: low ? WARN : INK, bold: true, halo: true });
    });
  };
  for (const [i, b] of m.cover.entries()) {
    const wide = i >= full * 3, w = wide ? (W - 2 * M - G * (spare - 1)) / spare : CW, h = wide ? WIDE : CH, x = wide ? M + (i - full * 3) * (w + G) : M + (i % 3) * (CW + G), y = HEAD + Math.floor(i / 3) * (CH + G), im = await picture(`boss-${b.key}`);
    s.c.save(); s.round(x, y, w, h, 18); s.c.clip();
    if (w > CW) s.c.drawImage(im, 0, 0, 2, h, x, y, w - CW + 1, h);          // carry the dark edge of the art across
    s.c.drawImage(im, 0, 0, CW, h, x + w - CW, y, CW, h); s.c.restore();
    s.round(x + 1, y + 1, w - 2, h - 2, 18); s.c.strokeStyle = fade(accent[b.key], .7); s.c.lineWidth = 2.5; s.c.stroke();
    s.text(x + 32, y + 62, b.name, 41, { bold: true, halo: true }); s.text(x + 32, y + 100, `${Math.floor(b.seconds / 60)}:${String(b.seconds % 60).padStart(2, "0")} fought`, 24, { color: INK2, halo: true });
    if (wide) { const half = spare === 1 ? 1130 : w / 2 - 12, bw = half - 272 - 118; block(x, y, "DAMAGE", damage, b, bw); block(x + half + (spare === 1 ? 60 : 0), y, "SURVIVAL", survival, b, spare === 1 ? 620 : bw - 20); }
    else { block(x, y, "DAMAGE", damage, b, 470); block(x, y + 372, "SURVIVAL", survival, b, 470); }
  }
  notes.forEach((t, i) => s.text(M + 4, H - notes.length * 38 + 12 + i * 38, t, 25, { color: INK2, max: W - 68 }));
  return s.canvas;
}

// ---------------------------------------------------------------- 4. raid leader's report
async function leader(m) {
  const R = raidOf(m), L = m.leader, W = 2400, X1 = 30, X2 = 1215, CW = 1155, Y = 214, nd = Math.max(L.dispels.rows.length, 1);
  const H1 = Math.max(140 + L.damage.length * 58 + 60, 140 + nd * 58 + 240), br = L.brambles, ba = L.bark, barkRows = ba ? Math.max(ba.rows.length, 1) : 0;
  const noneLines = br ? lines(br.none.join(", ") || "None", 30, 760) : 1, H3 = Math.max(ba ? 128 + barkRows * 92 + 250 : 260, br ? 128 + Math.max(br.rows.length, 1) * 58 + 70 + noneLines * 42 : 260);
  const rhB = br ? Math.min(70, (H3 - 198 - noneLines * 42) / Math.max(br.rows.length, 1)) : 58, slow = L.slow.slice(0, 14), H5 = 190 + Math.max(slow.length, 1) * 60 + 80;
  const H = Y + H1 + 30 + H3 + 30 + H5 + 110, s = new Sheet(W, H);
  s.text(W / 2, 112, "Raid Leader’s Report", 92, { bold: true, align: "center" }); s.text(W / 2, 174, `${m.date}  |  ${killsText(m)}`, 36, { color: INK2, align: "center" });
  const section = (x, y, h, c, t, sub, w = CW) => { s.card(x, y, w, h, c); s.text(x + 40, y + 66, t, 44, { bold: true }); s.text(x + 40, y + 106, sub, 26, { color: INK2, max: w - 80 }); };
  const row = (x, y, r, max, color, label, first, pad = 130, right = "") => {
    s.round(x + 40, y + 12, 9, 32, 4, cls(r.cls)); s.text(x + 62, y + 39, r.name, 30, { bold: first, max: 200 });
    const w = Math.max((CW - 310 - pad) * r.v / (max || 1), 8); s.bar(x + 270, y + 9, w, 38, color); s.text(x + 284 + w, y + 39, label, 29, { color: first ? GOLD : INK, bold: true }); if (right) s.text(x + CW - 40, y + 39, right, 27, { color: INK2, align: "right" });
  };
  section(X1, Y, H1, "#3a8cf0", "Boss damage only", "Damage to anything that is not a boss is filtered out. Healers left out."); s.text(X1 + CW - 40, Y + 134, "cut as adds", 24, { color: INK2, align: "right" });
  L.damage.forEach((r, i) => row(X1, Y + 140 + i * 58, r, L.damage[0].v, "#3a8cf0", `${(r.v / 1e6).toFixed(2)}M`, !i, 290, `${r.cut}%`));
  const D = L.dispels, off = D.total - D.raid; section(X2, Y, H1, "#35b57c", "Dispels", `${D.total} in total: ${D.raid} off the raid, ${off} off enemies`);
  D.rows.forEach((r, i) => row(X2, Y + 140 + i * 58, r, D.rows[0].v, "#35b57c", r.v, !i)); if (!D.rows.length) s.text(X2 + 40, Y + 180, "Nobody dispelled anything.", 30, { color: INK2 });
  let y = Y + 140 + nd * 58 + 44; s.rule(X2 + 40, y, X2 + CW - 40, y);
  [["Zero dispels from a healer", D.zero.join(", ") || "None"], ["Busiest fight", D.busiest || "None"], ["Most removed", D.most || "None"]].forEach(([k, v], i) => { const w = s.text(X2 + 40, y + 58 + i * 56, k, 30, { color: INK2 }); s.text(X2 + CW - 40, y + 58 + i * 56, v, 30, { bold: true, align: "right", max: CW - 110 - w }); });
  const Y3 = Y + H1 + 30;
  section(X1, Y3, H3, "#f58a1f", R.target.title, br ? `${R.target.sub}, ${whole(br.total)} in total${fromWipes(br.pulls)}` : R.target.missing);
  if (br) {
    br.rows.forEach((r, i) => row(X1, Y3 + 128 + i * rhB, r, br.rows[0].v, "#f58a1f", thousand(r.v), !i));
    const ny = Y3 + H3 - 30 - (noneLines - 1) * 42; s.text(X1 + 40, ny, R.target.none, 30, { color: INK2 }); s.wrap(X1 + CW - 40, ny, br.none.join(", ") || "None", 30, 760, 42, { bold: true, align: "right" });
  }
  section(X2, Y3, H3, "#e8503c", R.waste.title, ba ? `${ba.total} attack${ba.total === 1 ? "" : "s"} ${R.waste.sub}${fromWipes(ba.pulls)}` : R.waste.missing);
  if (ba) {
    ba.rows.forEach((r, i) => { row(X2, Y3 + 128 + i * 92, r, ba.rows[0].v, "#e8503c", r.v, !i); s.text(X2 + 62, Y3 + 202 + i * 92, r.detail, 25, { color: INK2, max: CW - 110 }); });
    if (!ba.rows.length) s.text(X2 + 40, Y3 + 180, "Not a single one. Well played.", 33);
    y = Y3 + 128 + barkRows * 92 + 18; s.rule(X2 + 40, y, X2 + CW - 40, y);
    const w = s.text(X2 + 40, y + 50, "No aimed attacks", 30, { color: INK2 }); s.text(X2 + CW - 40, y + 50, ba.none.join(", ") || "None", 30, { bold: true, align: "right", max: CW - 110 - w });
    [...R.waste.notes, `Tanks left out${ba.extra.length ? `, including ${listed(ba.extra)}, who tanked here` : ""}.`].forEach((t, i) => s.text(X2 + 40, y + 100 + i * 44, t, 28, { color: INK2 }));
  }
  const Y5 = Y3 + H3 + 30; section(X1, Y5, H5, "#9d6fe8", "Slow deaths with no healing potion or healthstone", !L.slowTotal ? "Hit for 3 seconds or more before dying. There were none on boss kills." : `Hit for 3 seconds or more before dying. ${L.slow.length} of ${L.slowTotal} slow death${L.slowTotal === 1 ? "" : "s"} used neither.`, W - 60);
  const xs = [62, 330, 680, 890, 1760].map((x) => x + X1);
  if (slow.length) ["Player", "Boss", "Died over", "What did it", "Healing potion"].forEach((t, i) => s.text(xs[i], Y5 + 158, t, 25, { color: INK2 }));
  slow.forEach((d, i) => {
    y = Y5 + 174 + i * 60; if (i % 2 === 0) s.round(X1 + 24, y, W - 108, 58, 8, "rgba(255,255,255,.035)"); s.round(X1 + 40, y + 12, 9, 32, 4, cls(d.cls));
    s.text(xs[0], y + 39, d.name, 30, { bold: true, max: 250 }); s.text(xs[1], y + 39, d.boss, 30, { color: INK2, max: 330 }); s.text(xs[2], y + 39, `${d.secs}s`, 30, { color: GOLD, bold: true }); s.text(xs[3], y + 39, d.what, 30, { max: 840 }); s.text(xs[4], y + 39, d.potion, 30, { color: d.open ? INK : INK2, max: 560 });
  });
  const tail = [L.slow.length > slow.length && `${L.slow.length - slow.length} more not shown.`, L.tried.length && `Used one and still died: ${listed([...new Set(L.tried)])}.`, `${L.deaths === 0 ? "Nobody died" : L.deaths === 1 ? "Only 1 person died" : `There were ${L.deaths} deaths`} across ${m.kills === R.total ? `all ${m.kills}` : m.kills} boss kill${m.kills === 1 ? "" : "s"}.`].filter(Boolean).join(" ");
  s.text(X1 + 40, Y5 + H5 - 32, tail, 28, { color: INK2, max: W - 140 });
  [`Boss kills only${br?.pulls || ba?.pulls ? ", except where it says wipes" : ""}. ${R.waste.foot} counts single-target attacks that deal damage: no Multi-Shot, cleaves, Sunder, procs, totems, pets or dispels.`, `“On cooldown” means another potion was used in the 2 minutes before. The log cannot show who was carrying a healthstone. Data: Warcraft Logs ${m.code}.`].forEach((t, i) => s.text(36, Y5 + H5 + 44 + i * 38, t, 25, { color: INK2, max: W - 72 }));
  return s.canvas;
}

// ---------------------------------------------------------------- 5. wall of shame
const SLOT = ["Head", "Neck", "Chest", "Legs", "Feet", "Wrist", "Hands", "Back", "Main", "Off"];
async function shame(m) {
  const z = 2, S = m.shame, rows = S.rows, okText = S.ok.join(", ") || "Nobody", okLines = lines(okText, 29, 1075), h = 184 + Math.max(rows.length, 1) * 58 + 90 + okLines * 40, H = 210 + h + 140;
  const s = new Sheet(1215 * z, H * z), X = 30, Y = 210, CW = 1155, gx = X + 392, st = 66, optional = [...new Set(m.optional ?? ["Head", "Legs"])]; s.c.scale(z, z);
  s.text(607, 108, "The Wall of Shame", 84, { bold: true, align: "center" }); s.text(607, 168, `${m.date}  |  ${raidOf(m).name}`, 34, { color: INK2, align: "center" });
  s.card(X, Y, CW, h, "#3a8cf0"); s.text(X + 40, Y + 68, "Missing enchants", 46, { bold: true }); s.text(X + 40, Y + 108, `Gear worn on ${S.on}`, 27, { color: INK2 });
  s.text(X + CW - 40, Y + 68, S.total, 58, { color: GOLD, bold: true, align: "right" }); s.text(X + CW - 40, Y + 108, `of ${S.slots} slots with no enchant`, 27, { color: INK2, align: "right" });
  SLOT.forEach((n, j) => s.text(gx + j * st + st / 2, Y + 168, n, 22, { color: optional.includes(n) ? "#7a7a7a" : INK2, align: "center" }));
  rows.forEach((r, i) => {
    const y = Y + 184 + i * 58; s.round(X + 40, y + 13, 10, 32, 4, cls(r.cls)); s.text(X + 64, y + 39, r.name, 30, { bold: !i, max: 320 });
    r.cells.forEach((c, j) => {
      const mid = gx + j * st + st / 2; if (c === "-") return s.text(mid, y + 38, "-", 28, { color: "#6a6a6a", align: "center" });
      s.round(mid - 25, y + 8, 50, 42, 8, c === "x" ? "#e8503c" : c === "o" ? null : "#2b2b2b");
      if (c === "o") { s.c.strokeStyle = "#5c5c5c"; s.c.lineWidth = 2.5; s.c.stroke(); s.text(mid, y + 35, "opt", 19, { color: "#8c8c8c", align: "center" }); }
      if (c === "x") { s.c.strokeStyle = "#fff"; s.c.lineWidth = 5; s.c.lineCap = "round"; s.c.beginPath(); for (const a of [1, -1]) { s.c.moveTo(mid - 9, y + 29 - 9 * a); s.c.lineTo(mid + 9, y + 29 + 9 * a); } s.c.stroke(); }
    });
    s.text(X + CW - 40, y + 40, r.n, 34, { color: i ? INK : GOLD, bold: true, align: "right" });
  });
  if (!rows.length) s.text(X + 40, Y + 226, "Nobody. Every slot that counts is enchanted.", 32);
  const y = Y + h - okLines * 40 - 24; s.text(X + 40, y, "Fully enchanted", 30, { color: "#6fcf7c", bold: true }); s.wrap(X + 40, y + 40, okText, 29, 1075, 40);
  ["Red X = no enchant, grey = enchanted, dash = no off-hand used. Off = shield, weapon or held item.", `${optional.length ? `${listed(optional.map((t, i) => (i ? t.toLowerCase() : t)))} ${optional.length > 1 ? "are" : "is"} optional and not counted: opt = no enchant. ` : ""}Shoulders and scopes are left out.`, `Data: Warcraft Logs ${m.code}.`].forEach((t, i) => s.text(36, H - 108 + i * 38, t, 24, { color: INK2, max: 1143 }));
  return s.canvas;
}

export const IMAGES = [
  { id: "raid-awards", title: "Raid Awards", draw: awards }, { id: "avoidable-damage", title: "Avoidable Damage Report", draw: avoidable },
  { id: "boss-debuffs", title: "Boss Debuff Coverage", draw: debuffs }, { id: "raid-leaders-report", title: "Raid Leader’s Report", draw: leader }, { id: "wall-of-shame", title: "The Wall of Shame", draw: shame },
];
