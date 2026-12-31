// Reads a log and turns it into the numbers behind the five images.
import * as H from "./raids.js";
import { gql, WclError, limitReached, pointsLeft } from "./wcl.js";
import { clutchHeals } from "./clutch.js";
import { KEEP_FULL_NAME, OPTIONAL_ENCHANTS } from "./config.js";

const q = JSON.stringify;                                  // also makes a valid GraphQL string
const names = (field, list) => `${field} IN (${list.map(q).join(", ")})`;
const ids = (list) => `[${list.join(", ")}]`;
const sum = (list, f = (x) => x) => list.reduce((t, x) => t + f(x), 0);
export const NEEDED = 60;                                  // points to have in hand before starting

// ---------------------------------------------------------------- reading the log

/** Several pieces of one report in one request. parts: { alias: "field(args) selection" } */
async function pieces(code, parts, run = gql) {
  const d = await run(`reportData { report(code: $code) { ${Object.entries(parts).map(([k, v]) => `${k}: ${v}`).join(" ")} } }`, { code }, "($code: String)");
  if (!d.reportData?.report) throw new WclError("Warcraft Logs has no report at that link, or it is private.", "report");
  return d.reportData.report;
}
/** Event lists, side by side, following pages until each is finished. lists: { alias: { fights, args } } */
async function events(code, lists, run = gql) {
  const open = Object.entries(lists).filter(([, l]) => l.fights.length).map(([k, l]) => ({ k, ...l, next: Math.min(...l.fights.map((f) => f.startTime)), end: Math.max(...l.fights.map((f) => f.endTime)) + 1 }));
  const out = Object.fromEntries(Object.keys(lists).map((k) => [k, []]));
  for (let round = 0; ; round++) {
    const now = open.filter((l) => l.next !== null);
    if (!now.length) return out;
    if (round > 60) throw new WclError("This log is too long to read in one go.");
    const d = await pieces(code, Object.fromEntries(now.map((l) => [l.k, `events(fightIDs: ${ids(l.fights.map((f) => f.id))}, startTime: ${l.next}, endTime: ${l.end}, limit: 10000, ${l.args}) { data nextPageTimestamp }`])), run);
    for (const l of now) {
      for (const e of d[l.k].data ?? []) out[l.k].push(e);
      l.next = d[l.k].nextPageTimestamp > l.next ? d[l.k].nextPageTimestamp : null;
    }
  }
}
const table = (x) => x?.data?.entries ?? x?.data?.auras ?? [];
const totals = (g) => (g?.data?.series ?? []).filter((s) => s.id !== "Total").map((s) => ({ id: s.id, total: s.total }));

/** Everything the reports need. wipes: which non-kill pulls to count in the awards (null = every one where somebody died). */
export async function readLog(code, { wipes = null, raid: want = null, step = () => {}, run = gql } = {}) {
  step("Opening the log");
  const m = await pieces(code, {
    title: "title", startTime: "startTime", guild: "guild { name }",
    fights: "fights { id name encounterID kill startTime endTime gameZone { id } }",
    masterData: "masterData { players: actors(type: \"Player\") { id name subType } npcs: actors(type: \"NPC\") { id name gameID } pets: actors(type: \"Pet\") { id petOwner } abilities { gameID name } }",
  }, run);
  // Which raid each fight belongs to. Some logs leave the zone off trash, so that goes with the next boss.
  const fights = (m.fights ?? []).filter((f) => f.endTime > f.startTime), zone = (f, i) => {
    const mine = (x) => H.RAIDS.find((r) => r.bosses[x?.encounterID]);
    if (f.encounterID) return mine(f);
    if (f.gameZone?.id) return H.RAIDS.find((r) => r.zone === f.gameZone.id);
    return mine(fights.slice(i).find((x) => x.encounterID) ?? fights.slice(0, i).findLast((x) => x.encounterID));
  };
  const at = new Map(fights.map((f, i) => [f, zone(f, i)]));
  const raids = H.RAIDS.map((r) => ({ key: r.key, name: r.name, kills: new Set(fights.filter((f) => f.kill && r.bosses[f.encounterID]).map((f) => f.encounterID)).size })).filter((r) => r.kills).sort((x, y) => y.kills - x.kills);
  if (!raids.length) throw new WclError(`There are no ${listed(H.RAIDS.map((r) => r.name)).replace(" and ", " or ")} boss kills in that log, so there is nothing to report on.`, "report");
  const raid = H.RAIDS.find((r) => r.key === (raids.find((x) => x.key === want) ?? raids[0]).key), here = fights.filter((f) => at.get(f) === raid);
  const last = new Map();
  for (const f of here) if (f.encounterID && f.kill) last.set(f.encounterID, f);
  const kills = [...last.values()].sort((a, b) => a.startTime - b.startTime);
  const pulls = here.filter((f) => f.encounterID && !f.kill), trash = here.filter((f) => !f.encounterID);
  if (pointsLeft() !== null && pointsLeft() < NEEDED) throw limitReached(`A report needs about ${NEEDED} Warcraft Logs points and only ${Math.floor(pointsLeft())} are left this hour.`);

  const by = (enc) => kills.find((f) => f.encounterID === enc);
  const dressed = by(raid.gear) ?? kills.at(-1), K = ids(kills.map((f) => f.id));

  step("Reading deaths, roles and gear");
  const a = await pieces(code, {
    deaths: `table(fightIDs: ${K}, dataType: Deaths)`, roles: `playerDetails(fightIDs: ${K})`,
    ...Object.fromEntries((raid.tanksPerFight ?? []).map(by).filter(Boolean).map((f) => [`t${f.id}`, `playerDetails(fightIDs: [${f.id}])`])),
  }, run);
  const b = await events(code, { gear: { fights: [dressed], args: "dataType: CombatantInfo" }, wipeDeaths: { fights: pulls, args: "dataType: Deaths" } }, run);
  const diedOn = new Set(b.wipeDeaths.map((e) => e.fight));
  // A pull where nobody died was reset or bugged, so it is left out unless asked for.
  const counted = pulls.filter((f) => (wipes ? wipes.includes(f.id) : diedOn.has(f.id)));
  const bosses = [...kills, ...counted].sort((x, y) => x.startTime - y.startTime), all = [...bosses, ...trash].sort((x, y) => x.startTime - y.startTime);

  // The two boss-specific sections use the kill, or every counted wipe when the boss is still alive.
  const tries = (enc) => (by(enc) ? [by(enc)] : counted.filter((f) => f.encounterID === enc)), onTarget = tries(raid.target.boss), onWaste = tries(raid.waste.boss);

  step("Counting potions, explosives and interrupts");
  const items = m.masterData.abilities.filter((x) => H.isUsed(x.name ?? "")).map((x) => x.gameID);
  const c = await events(code, {
    used: { fights: items.length ? all : [], args: `dataType: Casts, filterExpression: ${q(`type = "cast" AND ability.id IN (${items.join(", ")})`)}` },
    kicks: { fights: all, args: "dataType: Interrupts" },
    dispels: { fights: kills, args: "dataType: Dispels" },
    avoid: { fights: kills, args: `dataType: DamageTaken, filterExpression: ${q(`ability.id IN (${Object.keys(raid.avoidable).join(", ")})`)}` },
  }, run);

  step("Adding up damage");
  const buff = raid.waste.buff, inBark = `IN RANGE FROM type = "applybuff" AND ability.id = ${buff} TO type = "removebuff" AND ability.id = ${buff} GROUP BY target ON target END`;
  const d = await pieces(code, {
    ...(trash.length && { trashDamage: `graph(fightIDs: ${ids(trash.map((f) => f.id))}, dataType: DamageDone, viewBy: Source)` }),
    allDamage: `graph(fightIDs: ${K}, dataType: DamageDone, viewBy: Source)`,
    bossDamage: `graph(fightIDs: ${K}, dataType: DamageDone, viewBy: Source, filterExpression: ${q(`target.id IN (${H.bossIds(raid).join(", ")})`)})`,
    ...(onTarget.length && { brambles: `graph(fightIDs: ${ids(onTarget.map((f) => f.id))}, dataType: DamageDone, viewBy: Source, filterExpression: ${q(`target.id IN (${raid.target.ids.join(", ")})`)})` }),
    ...(onWaste.length && { wasteRoles: `playerDetails(fightIDs: ${ids(onWaste.map((f) => f.id))})` }),
  }, run);
  const e = onWaste.length ? await events(code, {
    bark: { fights: onWaste, args: `dataType: Buffs, hostilityType: Enemies, abilityID: ${buff}` },
    casts: { fights: onWaste, args: `dataType: Casts, filterExpression: ${q(`type = "cast" AND ${names("ability.name", H.AIMED)} AND ${inBark}`)}` },
    swings: { fights: onWaste, args: `dataType: DamageDone, filterExpression: ${q(`ability.id IN (1, 75) AND ${inBark}`)}` },
  }, run) : { bark: [], casts: [], swings: [] };

  step("Measuring debuffs");
  const debuffs = await pieces(code, Object.fromEntries(Object.entries(H.DEBUFFS).flatMap(([k, list]) =>
    list.map((id, i) => [`${k}_${i}`, `table(fightIDs: ${K}, dataType: Debuffs, hostilityType: Enemies, abilityID: ${id})`]))), run);
  const s = await events(code, { sunder: { fights: kills, args: `dataType: Debuffs, hostilityType: Enemies, abilityID: ${H.SUNDER}` } }, run);
  const shared = kills.filter((f) => { const x = raid.bosses[f.encounterID]; return x.adds || x.follow || x.main; });
  const focus = shared.length ? await pieces(code, Object.fromEntries(shared.map((f) => {
    const x = raid.bosses[f.encounterID];
    return [`f${f.id}`, `graph(startTime: ${f.startTime}, endTime: ${f.endTime}, dataType: DamageDone, viewBy: Target, filterExpression: ${q(`target.id IN (${[...x.ids, ...(x.adds ?? [])].join(", ")})`)})`];
  })), run) : {};

  step("Finding clutch heals");
  const h = await events(code, {
    hits: { fights: bosses, args: `dataType: DamageTaken, includeResources: true, filterExpression: ${q('type = "damage" AND effectiveDamage > 0')}` },
    heals: { fights: bosses, args: `dataType: Healing, filterExpression: ${q('type = "heal" AND effectiveHealing > 0')}` },
  }, run);
  const pets = new Map(m.masterData.pets.filter((p) => p.petOwner).map((p) => [p.id, p.petOwner])), owner = (id) => pets.get(id) ?? id;
  const clutch = clutchHeals(h.hits, h.heals, { players: new Map(m.masterData.players.map((p) => [p.id, p.name])), owner });

  return { code, raid, raids, meta: m, kills, pulls, counted, trash, dressed, onTarget, onWaste, diedOn: [...diedOn], owner, clutch, focus, debuffs, sunder: s.sunder, ...a, ...b, ...c, ...d, ...e };
}

// ---------------------------------------------------------------- working out the numbers

const COUNT = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
export const listed = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const K = (v) => (v >= 999500 ? `${(v / 1e6).toFixed(2)}M` : `${Math.round(v / 1000)}K`);

/** Who is in the raid, and who tanked and healed most of it. */
export function roster(raw) {
  const people = new Map();
  for (const [group, list] of Object.entries(raw.roles?.data?.playerDetails ?? {})) for (const p of Array.isArray(list) ? list : []) {
    const x = people.get(p.id) ?? { id: p.id, name: p.name, cls: p.type, seen: {} };
    x.seen[group] = (x.seen[group] ?? 0) + sum(p.specs ?? [], (s) => s.count ?? 1);
    people.set(p.id, x);
  }
  for (const x of people.values()) x.role = Object.entries(x.seen).sort((a, b) => b[1] - a[1])[0][0].replace(/s$/, "").replace("dp", "dps");
  return [...people.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function build(raw, roles = {}) {
  const { raid } = raw;
  const people = roster(raw).map((p) => ({ ...p, role: roles[p.id] ?? p.role }));
  const who = new Map(people.map((p) => [p.id, p]));
  const spell = new Map(raw.meta.masterData.abilities.map((x) => [x.gameID, x.name]));
  const firsts = people.map((p) => p.name.split(" ")[0]);
  for (const p of people) { const f = p.name.split(" ")[0]; p.short = KEEP_FULL_NAME.includes(p.name) || firsts.filter((x) => x === f).length > 1 ? p.name : f; }
  const is = (id, role) => who.get(id)?.role === role;
  const player = (e) => raw.owner(e.sourceID);
  const boss = new Map(raw.kills.map((f) => [f.id, raid.bosses[f.encounterID].name.replace(/,.*| the .*/, "")]));
  const tally = (list, key, val = () => 1) => { const t = new Map(); for (const x of list) { const k = key(x); if (k != null) t.set(k, (t.get(k) ?? 0) + val(x)); } return t; };
  const ranked = (t) => [...t].filter(([id, v]) => who.has(id) && v > 0).map(([id, v]) => ({ ...who.get(id), v })).sort((a, b) => b.v - a.v || a.name.localeCompare(b.name));
  const named = (e) => spell.get(e.abilityGameID) ?? "";

  // Awards -------------------------------------------------------
  const award = (title, art, color, list, unit, line, { show = (x) => String(x.v), same = (a, b) => a.v === b.v, none } = {}) => {
    if (!list.length) return { title, art, color, winners: [{ name: "Nobody" }], number: "0", unit, line: none, runners: [] };
    const groups = [];
    for (const x of list) groups.length && same(groups.at(-1)[0], x) ? groups.at(-1).push(x) : groups.push([x]);
    const tie = groups[0].length > 1;
    const text = (g) => `${g.length > 3 ? plural(g.length, "player") : g.map((x) => (g.length > 1 ? x.short : x.name)).join(", ")}  ${show(g[0])}${g.length > 1 ? " each" : ""}`;
    const rest = groups.slice(1, groups[1]?.length > 2 ? 2 : 3);
    return { title, art, color, winners: (groups[0].length > 3 ? [{ name: `${groups[0].length}-way tie` }] : groups[0].map((x) => ({ name: tie ? x.short : x.name, cls: x.cls }))),
      number: show(groups[0][0]), unit: tie ? `${unit} each` : unit, line: line(groups[0], groups[1]?.[0]), runners: rest.map(text) };
  };
  const ways = (list, max = 2) => { const l = [...tally(list, (x) => x)].sort((a, b) => b[1] - a[1]); return listed([...l.slice(0, max).map(([n, c]) => `${c} ${n}${c > 1 && /(Charge|Bomb|Grenade|Mine|Mortar)$/.test(n) ? "s" : ""}`), ...(l.length > max ? [`${sum(l.slice(max), (x) => x[1])} more`] : [])]); };
  const usedBy = (id, list) => raw.used.filter((e) => player(e) === id && list(named(e)));

  const saves = new Map();
  for (const s of raw.clutch.saves) for (const h of s.healers) if (h.id !== s.targetID) saves.set(h.id, [...(saves.get(h.id) ?? []), s]);
  const clutch = ranked(new Map([...saves].map(([id, l]) => [id, l.length])));
  const popped = ranked(tally(raw.used.filter((e) => H.isPopped(named(e))), player));
  const booms = ranked(tally(raw.used.filter((e) => H.isExplosive(named(e))), player));
  const kicks = raw.kicks.filter((e) => e.type === "interrupt"), kicked = ranked(tally(kicks, player));
  const trash = ranked(new Map(totals(raw.trashDamage).map((x) => [x.id, x.total])));
  const gifts = raw.used.filter((e) => H.isGift(named(e)) && who.has(player(e)));
  const infusions = gifts.some((e) => named(e) === "Power Infusion");
  const given = [...tally(gifts, player)].map(([id, total]) => ({ ...who.get(id), total, v: gifts.filter((e) => player(e) === id && e.targetID !== id && who.has(e.targetID)).length })).sort((a, b) => b.v - a.v || a.total - b.total || a.name.localeCompare(b.name));
  const plain = (n) => (H.isMana(n) ? "mana potion" : /Rejuvenation Potion$/i.test(n) ? "rejuvenation potion" : H.isHealing(n) ? "healing potion" : n);
  const some = (list) => { const t = [...tally(list, (e) => plain(named(e)))].sort((a, b) => b[1] - a[1]); return listed(t.map(([n, c]) => plural(c, n))); };

  const awards = [
    award("Most Clutch Heals", "heart", "#e0455a", clutch, "saves from lethal hits", ([w]) => {
      const s = [...saves.get(w.id)].sort((a, b) => a.healthLeft - b.healthLeft)[0], sec = s.gapMs / 1000;
      return `Caught ${who.get(s.targetID)?.short ?? "a raider"} at ${s.healthLeft.toLocaleString("en-US")} HP between hits ${sec < 9.95 ? sec.toFixed(1).replace(".0", "") : Math.round(sec)} second${sec.toFixed(1) === "1.0" ? "" : "s"} apart`;
    }, { none: "Nobody needed saving" }),
    award("The Trash Compactor", "compact", "#5fae52", trash, "trash damage", ([w], n) => (n ? `Beat ${n.short} by ${K(w.v - n.v)}` : "Nobody else came close"), { show: (x) => K(x.v), none: "No trash in this log" }),
    award("Pill (Potion) Popper", "potion", "#3a8cf0", popped, "potions and runes popped", ([w, two]) => (two ? "A tie at the bar" : some(usedBy(w.id, H.isPopped))), { none: "Not one potion was used" }),
    award("No, You Go First", "gift", "#35b8b0", given.filter((x) => x.v), infusions ? "Innervates and Power Infusions given away" : "Innervates given away", (g) => {
      const to = [...tally(gifts.filter((e) => g.some((x) => x.id === player(e)) && e.targetID !== player(e)), (e) => who.get(e.targetID)?.short)].sort((a, b) => b[1] - a[1]);
      return to.length === 1 ? `${to[0][1] === 1 ? "It" : to[0][1] === 2 ? "Both" : `All ${to[0][1]}`} went to ${to[0][0]}` : `They went to ${listed(to.slice(0, 3).map((x) => x[0]))}${to.length > 3 ? " and more" : ""}`;
    }, { show: (x) => `${x.v} of ${x.total}`, same: (a, b) => a.v === b.v && a.total === b.total, none: gifts.length ? "Everyone kept theirs" : "None were cast" }),
    award("The Janitor", "janitor", "#d9b23c", kicked, "enemy casts stopped", ([w]) => {
      const t = [...tally(kicks.filter((e) => player(e) === w.id), (e) => spell.get(e.extraAbilityGameID))].sort((a, b) => b[1] - a[1])[0];
      return t ? `${t[1] === w.v ? "All" : t[1]} of them were ${t[0]}` : "";
    }, { none: "Nothing was interrupted" }),
    award("The Demolition Man", "boom", "#f58a1f", booms, "explosives used", ([w, two]) => (two ? "A tie, and a lot of smoke" : ways(usedBy(w.id, H.isExplosive).map(named))), { none: "Nobody brought any" }),
  ];
  const giftCard = awards[3], keepers = given.filter((x) => !x.v);
  if (giftCard.winners[0].name !== "Nobody" && giftCard.runners.length < 2 && keepers.length) giftCard.runners.push(`${keepers[0].name}  0 of ${keepers[0].total}`);

  // Avoidable damage ---------------------------------------------
  const lead = (d) => new Set((raw[`t${d.fight}`]?.data?.playerDetails?.tanks ?? []).map((p) => p.id));   // who tanked that one fight
  // Ground rules for a hit: some abilities only count from a teammate, some never count for tanks, some only when they hit extra hard.
  const counts = (id, target, source, amount, fight) => !(raid.fromOthers.includes(id) && source === target) && !(raid.notTanks.includes(id) && (is(target, "tank") || lead({ fight }).has(target))) && !(amount < (raid.overAmount[id] ?? 0));
  const hits = raw.avoid.map((e) => ({ ...e, took: (e.amount ?? 0) + (e.absorbed ?? 0) })).filter((e) => who.has(e.targetID) && counts(e.abilityGameID, e.targetID, e.sourceID, e.took + (e.overkill ?? 0), e.fight));
  const took = tally(hits, (e) => e.targetID, (e) => e.took), perSpell = new Map();
  for (const e of hits) {
    const n = named(e) || "Unknown", x = perSpell.get(n) ?? { name: n, v: 0, tip: raid.avoidable[e.abilityGameID], fights: new Map() };
    x.v += e.took; x.fights.set(e.fight, (x.fights.get(e.fight) ?? 0) + e.took); perSpell.set(n, x);
  }
  const deaths = (raw.deaths?.data?.entries ?? []).filter((d) => who.has(d.id) && (d.killingBlow || d.damage?.total));
  const avoided = (d) => { const k = d.killingBlow?.guid; const last = d.events?.[0]; return k in raid.avoidable && counts(k, d.id, last?.sourceID, last ? (last.amount ?? 0) + (last.absorbed ?? 0) + (last.overkill ?? 0) : Infinity, d.fight); };
  const blow = (d) => { const k = d.killingBlow?.name; const s = d.damage?.sources?.[0]?.name; return !k ? "A fall" : k === "Melee" ? `${s ?? boss.get(d.fight)} melee hits` : k; };
  const bad = deaths.filter(avoided), shown = bad.length ? bad : deaths, rows = new Map();
  for (const d of shown) { const key = `${blow(d)}, ${boss.get(d.fight)}`; rows.set(key, [...(rows.get(key) ?? []), who.get(d.id).short]); }
  const deathRows = [...rows].map(([what, l]) => ({ n: l.length, what, who: l.join(", ") })).sort((a, b) => b.n - a.n);
  const avoid = {
    players: people.filter((p) => p.role !== "tank").map((p) => ({ name: p.name, cls: p.cls, v: took.get(p.id) ?? 0 })).sort((a, b) => b.v - a.v),
    total: sum([...took.values()]),
    spells: [...perSpell.values()].sort((a, b) => b.v - a.v).slice(0, 6).map((x) => ({ name: x.name, v: x.v, tip: x.tip, boss: boss.get([...x.fights].sort((a, b) => b[1] - a[1])[0][0]) })),
    deaths: deaths.length, bad: bad.length, rows: deathRows.slice(0, 3), more: sum(deathRows.slice(3), (r) => r.n),
  };

  // Debuff coverage ----------------------------------------------
  const join = (bands) => { const o = []; for (const [a, b] of [...bands].sort((x, y) => x[0] - y[0])) o.length && a <= o.at(-1)[1] ? (o.at(-1)[1] = Math.max(o.at(-1)[1], b)) : o.push([a, b]); return o; };
  const overlap = (bands, wins) => sum(join(bands), ([a, b]) => sum(wins, ([x, y]) => Math.max(0, Math.min(b, y) - Math.max(a, x))));
  const bands = {};                                         // debuff -> boss actor -> [[from, to]]
  const add = (k, id, from, to) => (((bands[k] ??= {})[id] ??= []).push([from, to]));
  for (const [alias, t] of Object.entries(raw.debuffs)) for (const u of table(t)) for (const b of u.bands ?? []) add(alias.split("_")[0], u.id, b.startTime, b.endTime);
  const five = new Map();                                   // Sunder counts only while it has five stacks
  const pile = (e) => `${e.fight}:${e.targetID}:${e.targetInstance ?? 0}`, steps = raw.sunder.filter((e) => /^(apply|remove)debuff/.test(e.type));
  steps.forEach((e, i) => {
    const key = pile(e);
    if (e.type === "applydebuffstack" && e.stack >= 5) { if (!five.has(key)) five.set(key, e.timestamp); return; }
    // The log sometimes writes a plain "applied" while the stack is still up. It is only a restart if the count then climbs from the bottom again.
    if (e.type === "applydebuff") { const next = steps.slice(i + 1).find((x) => pile(x) === key); if (next?.type !== "applydebuffstack" || next.stack >= 5) return; }
    else if (e.type !== "removedebuff" && !(e.type === "removedebuffstack" && e.stack < 5)) return;
    if (five.has(key)) { add("S5", e.targetID, five.get(key), e.timestamp); five.delete(key); }
  });
  for (const [key, from] of five) { const [f, id] = key.split(":").map(Number); add("S5", id, from, raw.kills.find((x) => x.id === f).endTime); }
  const actor = new Map(raw.meta.masterData.npcs.map((n) => [n.id, n])), notes = [];
  const cover = raw.kills.map((f) => {
    const x = raid.bosses[f.encounterID]; let wins;            // [actor IDs, [[from, to]]]
    const series = (raw.focus[`f${f.id}`]?.data?.series ?? []).filter((s) => s.id !== "Total");
    if (series.length && x.main) {
      const top = [...series].sort((a, b) => b.total - a.total)[0];
      wins = [[[top.id], [[f.startTime, f.endTime]]]];
      const other = Object.keys(H.DEBUFFS).map((k) => { const best = series.filter((s) => s.id !== top.id).map((s) => [s.name, overlap(bands[k]?.[s.id] ?? [], wins[0][1]) / (f.endTime - f.startTime)]).sort((a, b) => b[1] - a[1])[0]; return [k, ...(best ?? ["", 0])]; })
        .filter(([k, , v]) => v >= .8 && overlap(bands[k]?.[top.id] ?? [], wins[0][1]) / (f.endTime - f.startTime) < .5);
      notes.push(`Council of Thorns shows ${top.name}, the boss that took the most damage.` + other.map(([k, n, v]) => ` ${LABEL[k]} was on ${n} instead (${Math.round(v * 100)}%).`).join(""));
    } else if (series.length) wins = watched(series, f, x);
    else wins = [[(raw.meta.masterData.npcs.filter((n) => x.ids.includes(n.gameID)).map((n) => n.id)), [[f.startTime, f.endTime]]]];
    const time = sum(wins, ([, w]) => sum(w, ([a, b]) => b - a)) || 1;
    const cov = Object.fromEntries(["S5", ...Object.keys(H.DEBUFFS)].map((k) => [k, Math.min(100, 100 * sum(wins, ([l, w]) => overlap(l.flatMap((id) => bands[k]?.[id] ?? []), w)) / time)]));
    return { key: x.key, name: x.name, seconds: Math.round(time / 1000), cov };
  });
  function watched(series, f, x) {                          // which boss the raid was on, moment by moment
    const n = series[0].data.length, at = (i) => series[0].pointStart + i * series[0].pointInterval;
    const all = Array.from({ length: n }, (_, i) => sum(series, (s) => s.data[i] ?? 0)), busy = all.filter((v) => v > Math.max(...all) * .05).sort((a, b) => a - b);
    const floor = .25 * (busy[busy.length >> 1] ?? 0), out = new Map(); let run = null;
    for (let i = 0; i <= n; i++) {
      const early = i < n && at(i) - f.startTime < 8000 && all.slice(0, Math.ceil(12000 / series[0].pointInterval)).some((v) => v >= floor);
      const top = i < n && (all[i] >= floor || early) ? series.reduce((a, b) => ((b.data[i] ?? 0) > (a.data[i] ?? 0) ? b : a)).id : null;
      if (run && run.id !== top) { const to = i < n ? at(i) : f.endTime; if (x.ids.includes(actor.get(run.id)?.gameID)) out.set(run.id, [...(out.get(run.id) ?? []), [run.from, to]]); run = null; }
      if (!run && top !== null) run = { id: top, from: at(i) };
    }
    return [...out].map(([id, w]) => [[id], w]);
  }
  const inLog = (list) => Object.entries(list).filter(([k]) => cover.some((c) => c.key === k)).map(([, v]) => v), left = inLog(raid.leftOut), moves = inLog(raid.follows), single = moves.length === 1 && !/\//.test(moves[0]);
  const coverNotes = [`Sunder counts only time at 5 stacks.${left.length ? ` Left out: ${listed(left)}.` : ""}${moves.length ? ` ${listed(moves)} follow${single ? "s" : ""} whichever boss the raid was on.` : ""}`, ...notes];

  // Raid leader's report -----------------------------------------
  const every = new Map(totals(raw.allDamage).map((x) => [x.id, x.total])), onBoss = new Map(totals(raw.bossDamage).map((x) => [x.id, x.total]));
  const damage = people.filter((p) => p.role !== "healer" && every.get(p.id)).map((p) => ({ name: p.short, cls: p.cls, v: onBoss.get(p.id) ?? 0, cut: Math.round(100 * (1 - (onBoss.get(p.id) ?? 0) / every.get(p.id))) })).sort((a, b) => b.v - a.v);
  const disp = raw.dispels.filter((e) => e.type === "dispel" && who.has(player(e))), dcount = tally(disp, player);
  const top = (t) => [...t].sort((a, b) => b[1] - a[1])[0];
  const busiest = top(tally(disp, (e) => e.fight)), most = top(tally(disp, (e) => e.extraAbilityGameID)), mostOn = most && top(tally(disp.filter((e) => e.extraAbilityGameID === most[0]), (e) => e.fight));
  const thin = (l) => l.map((x) => ({ name: x.short, cls: x.cls, v: x.v }));
  const dispels = { rows: thin(ranked(dcount)), total: disp.length, raid: disp.filter((e) => who.has(e.targetID)).length, zero: people.filter((p) => p.role === "healer" && !dcount.get(p.id)).map((p) => p.short),
    busiest: busiest ? `${boss.get(busiest[0])}, ${busiest[1]}` : "", most: most ? `${spell.get(most[0]) ?? "Unknown"} (${boss.get(mostOn[0])}), ${most[1]}` : "" };
  const bram = ranked(new Map(totals(raw.brambles).map((x) => [x.id, x.total])));
  const pulled = (l) => (l.some((f) => f.kill) ? undefined : l.length);           // set only when the numbers come from wipes
  const brambles = raw.onTarget.length ? { rows: thin(bram), total: sum(bram, (x) => x.v), none: people.filter((p) => !bram.some((x) => x.id === p.id)).map((p) => p.short), pulls: pulled(raw.onTarget) } : null;

  let bark = null;
  if (raw.onWaste.length) {
    const tanks = new Set([...people.filter((p) => p.role === "tank").map((p) => p.id), ...(raw.wasteRoles?.data?.playerDetails?.tanks ?? []).map((p) => p.id)].filter((id) => roles[id] === undefined || roles[id] === "tank"));
    const same = (a, b) => a.fight === b.fight && a.targetID === b.targetID && (a.targetInstance ?? 1) === (b.targetInstance ?? 1), flips = raw.bark.filter((e) => e.type === "applybuff" || e.type === "removebuff");
    const aimed = [...raw.casts.map((e) => ({ ...e, n: named(e) })), ...raw.swings.filter((e) => e.type === "damage").map((e) => ({ ...e, n: e.abilityGameID === 75 ? "auto shot" : "melee swing" }))]
      .filter((e) => who.has(e.sourceID) && !tanks.has(e.sourceID)).filter((e) => { const u = flips.filter((x) => same(x, e) && x.timestamp <= e.timestamp).at(-1); return u?.type === "applybuff" && e.timestamp - u.timestamp >= 2000; });
    const rowsB = ranked(tally(aimed, (e) => e.sourceID)).map((p) => {
      const t = [...tally(aimed.filter((e) => e.sourceID === p.id), (e) => e.n)].sort((a, b) => b[1] - a[1]), auto = t.filter(([n]) => /^(auto shot|melee swing)$/.test(n)), cast = t.filter(([n]) => !/^(auto shot|melee swing)$/.test(n));
      return { name: p.short, cls: p.cls, v: p.v, detail: [...auto.map(([n, c]) => plural(c, n)), ...(cast.length > 3 ? [plural(sum(cast, (x) => x[1]), "ability", "abilities") + `, mostly ${cast[0][0]}`] : cast.map(([n, c]) => `${c} ${n}`))].join(", ") };
    });
    const extra = [...tanks].filter((id) => !is(id, "tank")).map((id) => who.get(id)?.short).filter(Boolean);
    bark = { rows: rowsB, total: aimed.length, none: people.filter((p) => p.role === "dps" && !tanks.has(p.id) && !aimed.some((e) => e.sourceID === p.id)).map((p) => p.short), extra, pulls: pulled(raw.onWaste) };
  }
  const slow = deaths.filter((d) => d.deathWindow >= 3000).map((d) => {
    const mine = raw.used.filter((e) => e.sourceID === d.id && e.timestamp <= d.timestamp), saved = mine.filter((e) => e.timestamp >= d.timestamp - d.deathWindow && (H.isHealing(named(e)) || H.isStone(named(e))));
    const drank = mine.filter((e) => H.isPotion(named(e)) && e.timestamp >= d.timestamp - 120000).at(-1), before = mine.some((e) => e.fight === d.fight && H.isPotion(named(e)));
    const src = d.damage?.sources?.[0]?.name, what = (d.damage?.abilities ?? []).slice(0, 3).map((x) => (x.name === "Melee" ? `${src} melee hits` : x.name)).join(", ");
    return { name: who.get(d.id).short, cls: who.get(d.id).cls, boss: boss.get(d.fight), secs: (d.deathWindow / 1000).toFixed(1), what: what + (d.healing?.total ? "" : ", no heals"), saved: saved.length > 0,
      potion: drank ? `On cooldown: ${plain(named(drank))}` : before ? "Off cooldown" : "None used that fight", open: !drank };
  }).sort((a, b) => b.secs - a.secs);
  const leader = { damage, dispels, brambles, bark, slow: slow.filter((d) => !d.saved), slowTotal: slow.length, tried: slow.filter((d) => d.saved).map((d) => d.name), deaths: deaths.length };

  // Wall of shame ------------------------------------------------
  const worn = new Map(raw.gear.filter((e) => e.type === "combatantinfo" && who.has(e.sourceID)).map((e) => [e.sourceID, e.gear ?? []]));
  const sheet = [...worn].map(([id, gear]) => {
    const cells = H.SLOTS.map(([n, i]) => (!gear[i]?.id ? "-" : gear[i].permanentEnchant ? "" : OPTIONAL_ENCHANTS.includes(n) ? "o" : "x"));
    return { name: who.get(id).name, short: who.get(id).short, cls: who.get(id).cls, cells, n: cells.filter((c) => c === "x").length };
  }).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  const shame = { on: raid.bosses[raw.dressed.encounterID].name, rows: sheet.filter((r) => r.n), ok: sheet.filter((r) => !r.n).map((r) => r.short), total: sum(sheet, (r) => r.n),
    slots: sum(sheet, (r) => r.cells.filter((c, i) => c !== "-" && !OPTIONAL_ENCHANTS.includes(H.SLOTS[i][0])).length) };

  const when = new Date(raw.meta.startTime + raw.kills[0].startTime);
  const classes = new Set(people.map((p) => p.cls)), absent = Object.keys(H.BRINGS).filter((k) => !H.BRINGS[k].some((c) => classes.has(c)));
  return { v: 1, raid: raid.key, code: raw.code, guild: raw.meta.guild?.name ?? "", date: when.toLocaleDateString("en-US", { month: "long", day: "numeric" }), day: `${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, "0")}-${String(when.getDate()).padStart(2, "0")}`,
    kills: raw.kills.length, wipes: raw.counted.length, awards, infusions, avoid, cover, coverNotes, ...(absent.length && { absent }), leader, shame, optional: OPTIONAL_ENCHANTS };
}
export const LABEL = { S5: "Sunder x5", FF: "Faerie Fire", CoE: "Curse of Elements", JoC: "Judge. Crusader", JoW: "Judge. Wisdom", HM: "Hunter's Mark", GoA: "Gift of Arthas", JoL: "Judge. Light", TC: "Thunder Clap", Demo: "Demo Shout / Roar", IS: "Insect Swarm" };
