// "Clutch heals": who healed a raider between two hits, when the second hit would have killed them without it.

/**
 * @param hits   damage taken with resources, oldest first: { timestamp, fight, targetID, abilityGameID, amount, overkill, hitPoints, maxHitPoints }
 * @param heals  effective heals, oldest first: { timestamp, fight, sourceID, targetID, abilityGameID, amount }
 * @param owner  maps a source ID to the player behind it (totems and pets count for their owner)
 */
export function clutchHeals(hits, heals, { players, owner = (id) => id, spell = (id) => id } = {}) {
  const key = (e) => `${e.fight}:${e.targetID}`;
  const healsBy = new Map();
  for (const h of heals) {
    if (h.type !== "heal" || !(h.amount > 0)) continue;
    if (!healsBy.has(key(h))) healsBy.set(key(h), []);
    healsBy.get(key(h)).push(h);
  }
  const last = new Map();
  const saves = [];
  let noHealSeen = 0;
  for (const hit of hits) {
    if (hit.type !== "damage" || !(hit.amount > 0) || !(hit.maxHitPoints > 0) || (players && !players.has(hit.targetID))) continue;
    // resourceActor 1 means the health reading is the attacker's, not the target's.
    if (hit.resourceActor === 1 && hit.sourceID !== hit.targetID) continue;
    const k = key(hit);
    const prev = last.get(k);
    last.set(k, hit);
    // prev.hitPoints is health left after that hit. Zero means they died, so a later hit is after a resurrection.
    if (!prev || prev.hitPoints <= 0 || prev.overkill > 0 || hit.overkill > 0 || hit.hitPoints <= 0) continue;
    // Hits in the same millisecond can share one health reading, so they can't be compared.
    if (hit.timestamp <= prev.timestamp) continue;
    if (hit.amount / hit.maxHitPoints <= prev.hitPoints / prev.maxHitPoints) continue;
    const between = (healsBy.get(k) ?? []).filter((h) => h.timestamp >= prev.timestamp && h.timestamp <= hit.timestamp);
    if (!between.length) { noHealSeen++; continue; }
    const healers = new Map();
    for (const h of between) {
      const id = owner(h.sourceID);
      const x = healers.get(id) ?? { id, amount: 0, abilities: new Set() };
      x.amount += h.amount;
      x.abilities.add(spell(h.abilityGameID)); // by name, so ranks of one spell count together
      healers.set(id, x);
    }
    saves.push({ fight: hit.fight, targetID: hit.targetID, timestamp: hit.timestamp, gapMs: hit.timestamp - prev.timestamp,
      healthLeft: prev.hitPoints, hit: hit.amount, hitAbility: hit.abilityGameID, healers: [...healers.values()] });
  }
  const score = new Map();
  for (const s of saves) {
    for (const h of s.healers) {
      const r = score.get(h.id) ?? { id: h.id, points: 0, onOthers: 0, onSelf: 0, abilities: new Map() };
      r.points++;
      r[h.id === s.targetID ? "onSelf" : "onOthers"]++;
      for (const a of h.abilities) r.abilities.set(a, (r.abilities.get(a) ?? 0) + 1);
      score.set(h.id, r);
    }
  }
  return { saves, noHealSeen, ranking: [...score.values()].sort((a, b) => b.points - a.points || b.onOthers - a.onOthers) };
}
