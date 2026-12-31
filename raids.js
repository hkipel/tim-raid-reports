// What the site knows about each raid, plus the debuffs, potions and attacks that are the same everywhere.
// To add a raid, add an entry to RAIDS and a picture named assets/boss-<key>.jpg for each boss.

const HYJAL = {
  key: "hyjal", name: "Hyjal Summit", short: "Hyjal", zone: 2981, total: 13,
  // encounter ID -> art key, accent color, name, game IDs of the bosses in it.
  // adds: other targets that pull the raid off the boss. That time is left out of debuff coverage.
  // follow: coverage follows whichever boss the raid is on. main: coverage shows only the boss that took the most damage.
  bosses: {
    3337: { key: "bandalar", color: "#5f8fc9", name: "Bandalar, Summit Guardian", ids: [249790] },
    3338: { key: "gloom", color: "#8fbf3f", name: "Old Gloomlurker", ids: [250070] },
    3345: { key: "ghar", color: "#8a4fe0", name: "Gharalis the Abyssal", ids: [250075], adds: [254472] },
    3346: { key: "kath", color: "#5fc4c0", name: "Kathris the Haunted", ids: [250077] },
    3344: { key: "decay", color: "#9a9a3a", name: "Ancient of Decay", ids: [250076] },
    3339: { key: "time", color: "#cf9f4a", name: "Time-Lost Battalion", ids: [250081, 250080, 261790], follow: true },
    3340: { key: "sylv", color: "#5b7cf0", name: "Sylvestris Dusksong", ids: [257638, 250071], follow: true },
    3341: { key: "anara", color: "#6fc3ee", name: "Anara Chillwind", ids: [249787] },
    3342: { key: "mind", color: "#3fae6a", name: "Elder Minderel", ids: [253861], adds: [254161, 254160] },
    3343: { key: "track", color: "#c98a5a", name: "Tracker Stillwind", ids: [250074] },
    3347: { key: "council", color: "#b8456a", name: "Council of Thorns", ids: [250082, 250085, 250084, 250083], main: true },
    3348: { key: "nythus", color: "#9a6fe8", name: "Nythus the Dreambound", ids: [250078] },
    3349: { key: "wild", color: "#5fb04a", name: "The Wild King", ids: [250079] },
  },
  alsoBoss: [254472],                                      // Gharalis' Kathris: damage to it counts as boss damage
  gear: 3343,                                              // the kill whose gear goes on the wall of shame
  leftOut: { mind: "Minderel's opening guards", ghar: "Gharalis' add phase" }, follows: { time: "Time-Lost", sylv: "Sylvestris" },
  avoidable: {
    1289130: "Walk out of it right away", 1289433: "Leave the puddle when souls appear", 1294444: "Move off the trap spot", 1294353: "Move off the trap spot",
    1289053: "Step out of the cone", 1313148: "Stay off the fire patches", 1272606: "Get out of the arrows", 1306811: "Move away from it", 1306794: "Move away from it",
    1300821: "Step out of the beam", 1291088: "Move off the landing spot", 1294914: "Move out of it", 1263738: "Step out of it", 1315458: "Stay away from the spores",
    1269508: "Run when a spirit chases you", 1294728: "Move out of it", 1291152: "Move out of it", 1271414: "Move away from the stars",
    1294269: "Melee stay behind him", 1269557: "Marked players 8+ yards apart",
  },
  fromOthers: [1269557], notTanks: [1294269], overAmount: {},
  avoidNote: "Burning Blade excludes tanks. Fractured Soul counts only hits from teammates standing too close.",
  // Damage to something the raid has to kill.
  target: { boss: 3348, ids: [257210], title: "Damage to brambles", sub: "Crushing Brambles on Nythus the Dreambound", none: "No bramble damage", missing: "No Nythus kill in this log" },
  // Attacks aimed at a boss while a buff makes them a waste.
  waste: { boss: 3347, buff: 1289128, title: "Attacking into Barkskin (shame)", sub: "aimed at a target with Barkskin up, Council of Thorns", missing: "No Council of Thorns kill in this log",
    notes: ["The first 2 seconds of each Barkskin are not counted.", "Barkskin cuts damage by about 75%."], foot: "Barkskin" },
};

const BARROW = {
  key: "barrow", name: "Barrow Deeps", short: "Barrow Deeps", zone: 3052, total: 9,
  bosses: {
    3491: { key: "chill", color: "#7cc4f0", name: "Chillhowl", ids: [259867] },
    3486: { key: "tangle", color: "#e08a3c", name: "Elder Tangleclaw", ids: [259904], adds: [267484, 267489, 267488, 267487, 267629, 268428] },
    3489: { key: "khal", color: "#7fb83f", name: "Khalith the Dreadspinner", ids: [259902, 271308], follow: true },
    3483: { key: "well", color: "#3fb8a8", name: "Well of Sorrow", ids: [259866], adds: [264891] },
    3484: { key: "ame", color: "#b06fe8", name: "Amethrax", ids: [259907], adds: [273463] },
    3487: { key: "del", color: "#6f8cf5", name: "Del'lynar Songwood", ids: [259911] },
    3485: { key: "ravus", color: "#e0558f", name: "Ravus and Darlissa", ids: [259905, 259906], follow: true },
    3490: { key: "sonya", color: "#8a7be0", name: "Sonya Darkhallow", ids: [259912], adds: [261108, 264530] },
    3488: { key: "umbri", color: "#a4d32f", name: "Umbrinoth", ids: [259913], adds: [265803, 265927, 265929, 265930, 265793, 266100, 266079] },
  },
  alsoBoss: [261108],                                      // the Avatar of Vengeance has to die before Sonya can
  leftOut: { tangle: "Tangleclaw's totem time", well: "the Corrupted Tears", sonya: "Sonya's Avatar phase", umbri: "Umbrinoth's demons" }, follows: { khal: "Khalith/Arrax", ravus: "Ravus/Darlissa" },
  avoidable: {
    1304936: "Be 20+ yards away when it lands", 1302846: "Move once the throw is locked in", 1305338: "Step out of the snow", 1305105: "Stay 5+ yards apart",
    1293537: "Stay 8+ yards from teammates", 1322304: "Only the tank stands in front", 1306262: "Dodge the crystals",
    1297905: "Get out of the pool", 1295641: "Stay 8+ yards from the images", 1297898: "Run to the opposite wall", 1295764: "Never soak two orbs in a row",
    1305053: "Move when she lands on you", 1305343: "Step out of the pool", 1310753: "Break line of sight",
    1296425: "Get 10+ yards from the imp", 1295875: "Stay 10+ yards from Infernals", 1295809: "Stay out of the fire trail",
  },
  fromOthers: [1293537], notTanks: [1322304], overAmount: { 1295764: 2500 },   // an orb only hits this hard on someone already marked by one
  avoidNote: "Crystal Breaker excludes tanks. Power Overwhelming counts only hits from teammates. Arcane Orb counts only a second soak while Vulnerable.",
  tanksPerFight: [3484],                                   // people who swap to tanking for a boss are not blamed for what tanks have to take
  target: { boss: 3486, ids: [267484, 267489, 267488, 267487, 268428], title: "Damage to totems", sub: "Totems and water bubbles on Elder Tangleclaw", none: "No totem damage", missing: "No Elder Tangleclaw pull in this log" },
  waste: { boss: 3490, buff: 1292836, title: "Hitting shielded Sonya (shame)", sub: "aimed at Sonya while the Avatar of Vengeance was up", missing: "No Sonya Darkhallow pull in this log",
    notes: ["The first 2 seconds of each Avatar are not counted.", "Sonya takes about 99% less damage until it dies."], foot: "Hitting shielded Sonya" },
};
export const RAIDS = [HYJAL, BARROW];
export const raidOf = (model) => RAIDS.find((r) => r.key === (model.raid ?? "hyjal"));
export const bossIds = (raid) => [...new Set([...Object.values(raid.bosses).flatMap((b) => b.ids), ...(raid.alsoBoss ?? [])])];

export const DEBUFFS = { FF: [9907], CoE: [1311680], JoC: [20303], JoW: [20355], HM: [14325], GoA: [11374], JoL: [20346], TC: [11581], Demo: [11556, 9898], IS: [24977] };
export const SUNDER = 11597;
// Who can put each debuff up. Gift of Arthas comes from an elixir, so anyone can.
export const BRINGS = { S5: ["Warrior"], FF: ["Druid"], CoE: ["Warlock"], JoC: ["Paladin"], JoW: ["Paladin"], HM: ["Hunter"], JoL: ["Paladin"], TC: ["Warrior"], Demo: ["Warrior", "Druid"], IS: ["Druid"] };

// Consumables are recognised by name, because each rank and version has its own ID.
const EXPLOSIVES = ["Goblin Sapper Charge", "Thorium Grenade", "Iron Grenade", "Dark Iron Bomb", "Hi-Explosive Bomb", "The Big One", "Big Iron Bomb", "Big Bronze Bomb", "Heavy Copper Bomb", "Small Bronze Bomb",
  "Large Copper Bomb", "Rough Copper Bomb", "Mithril Frag Bomb", "Arcane Bomb", "Goblin Land Mine", "Goblin Mortar", "Flash Bomb"];
const COMBAT_POTIONS = ["Spellblasting", "Demon Slaying", "Stoneshield", "Greater Stoneshield", "Free Action", "Living Free Action", "Limited Invulnerability",
  "Rage", "Great Rage", "Mighty Rage", "Swiftness", "Restoration", "Fire Protection", "Nature Protection", "Frost Protection", "Arcane Protection", "Holy Protection"];
const has = (list) => { const s = new Set(list.map((x) => x.toLowerCase())); return (n) => s.has(n.toLowerCase()); };
export const isRune = has(["Demonic Rune", "Dark Rune"]), isStone = (n) => /(^| )Healthstone$/i.test(n) && !/create/i.test(n), isGift = has(["Innervate", "Power Infusion"]);
export const isHealing = (n) => /(Healing|Rejuvenation) Potion$/i.test(n), isMana = (n) => /^Restore Mana$|Mana Potion$/i.test(n);
export const isPopped = (n) => isRune(n) || isHealing(n) || isMana(n);
const combat = has(COMBAT_POTIONS);
export const isPotion = (n) => isHealing(n) || isMana(n) || combat(n) || /Potion$|^Potion of /i.test(n);
const boom = has(EXPLOSIVES);
export const isExplosive = (n) => boom(n) || /Dynamite( II)?$/i.test(n);
export const isUsed = (n) => isPopped(n) || isPotion(n) || isStone(n) || isExplosive(n) || isGift(n);

// Attacks a player has to aim at one target. Cleaves, area spells, procs and things that do no damage are left out.
export const AIMED = ["Shadow Word: Pain", "Mind Flay", "Mind Blast", "Shadow Word: Death", "Devouring Plague", "Vampiric Touch", "Mind Spike", "Smite", "Holy Fire", "Penance",
  "Curse of Agony", "Bane of Agony", "Curse of Doom", "Bane of Doom", "Corruption", "Siphon Life", "Immolate", "Unstable Affliction", "Haunt", "Shadow Bolt", "Searing Pain", "Soul Fire", "Shadowburn", "Conflagrate",
  "Incinerate", "Chaos Bolt", "Drain Life", "Drain Soul", "Death Coil", "Wrack", "Fireball", "Frostbolt", "Frostfire Bolt", "Scorch", "Fire Blast", "Pyroblast", "Arcane Missiles", "Arcane Blast", "Arcane Surge",
  "Arcane Barrage", "Ice Lance", "Spellfrost Bolt", "Balefire Bolt", "Moonfire", "Sunfire", "Insect Swarm", "Wrath", "Starfire", "Starsurge", "Shred", "Rake", "Rip", "Ferocious Bite", "Claw", "Mangle", "Lacerate", "Maul",
  "Ravage", "Pounce", "Sinister Strike", "Eviscerate", "Backstab", "Hemorrhage", "Mutilate", "Rupture", "Ambush", "Garrote", "Envenom", "Ghostly Strike", "Gouge", "Kick", "Bloodthirst", "Mortal Strike", "Hamstring",
  "Execute", "Overpower", "Slam", "Spearing Strike", "Primal Bite", "Shank", "Sniper Shot", "Storm Shot", "Heroic Strike", "Shield Slam", "Revenge", "Rend", "Raging Blow", "Devastate", "Pummel", "Shield Bash", "Stormstrike", "Earth Shock", "Flame Shock", "Frost Shock", "Lightning Bolt", "Lava Burst", "Lava Lash",
  "Judgement", "Holy Strike", "Crusader Strike", "Exorcism", "Hammer of Wrath", "Holy Shock", "Avenger's Shield", "Arcane Shot", "Serpent Sting", "Viper Sting", "Aimed Shot", "Raptor Strike", "Mongoose Bite", "Steady Shot", "Kill Shot",
  "Chimera Shot", "Explosive Shot", "Wyvern Sting", "Wing Clip", "Shoot", "Throw"];

export const SLOTS = [["Head", 0], ["Neck", 1], ["Chest", 4], ["Legs", 6], ["Feet", 7], ["Wrist", 8], ["Hands", 9], ["Back", 14], ["Main", 15], ["Off", 16]];
