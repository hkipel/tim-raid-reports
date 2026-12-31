// What the site knows about Hyjal Summit: bosses, avoidable abilities, debuffs and consumables.
export const ZONE = 2981;

// encounter ID -> art key, name, game IDs of the bosses in it.
// adds: other targets that pull the raid off the boss. That time is left out of debuff coverage.
// follow: coverage follows whichever boss the raid is on. main: coverage shows only the boss that took the most damage.
export const BOSSES = {
  3337: { key: "bandalar", name: "Bandalar, Summit Guardian", ids: [249790] },
  3338: { key: "gloom", name: "Old Gloomlurker", ids: [250070] },
  3345: { key: "ghar", name: "Gharalis the Abyssal", ids: [250075], adds: [254472] },
  3346: { key: "kath", name: "Kathris the Haunted", ids: [250077] },
  3344: { key: "decay", name: "Ancient of Decay", ids: [250076] },
  3339: { key: "time", name: "Time-Lost Battalion", ids: [250081, 250080, 261790], follow: true },
  3340: { key: "sylv", name: "Sylvestris Dusksong", ids: [257638, 250071], follow: true },
  3341: { key: "anara", name: "Anara Chillwind", ids: [249787] },
  3342: { key: "mind", name: "Elder Minderel", ids: [253861], adds: [254161, 254160] },
  3343: { key: "track", name: "Tracker Stillwind", ids: [250074] },
  3347: { key: "council", name: "Council of Thorns", ids: [250082, 250085, 250084, 250083], main: true },
  3348: { key: "nythus", name: "Nythus the Dreambound", ids: [250078] },
  3349: { key: "wild", name: "The Wild King", ids: [250079] },
};
export const COUNCIL = 3347, NYTHUS = 3348, TRACKER = 3343, BRAMBLE = 257210, BARKSKIN = 1289128;
// Bosses, plus Gharalis' Kathris: damage to these counts as boss damage.
export const BOSS_IDS = [...new Set(Object.values(BOSSES).flatMap((b) => b.ids)), 254472];

export const FRACTURED = 1269557, BLADE = 1294269;
export const AVOIDABLE = {
  1289130: "Walk out of it right away", 1289433: "Leave the puddle when souls appear", 1294444: "Move off the trap spot", 1294353: "Move off the trap spot",
  1289053: "Step out of the cone", 1313148: "Stay off the fire patches", 1272606: "Get out of the arrows", 1306811: "Move away from it", 1306794: "Move away from it",
  1300821: "Step out of the beam", 1291088: "Move off the landing spot", 1294914: "Move out of it", 1263738: "Step out of it", 1315458: "Stay away from the spores",
  1269508: "Run when a spirit chases you", 1294728: "Move out of it", 1291152: "Move out of it", 1271414: "Move away from the stars",
  [BLADE]: "Melee stay behind him", [FRACTURED]: "Marked players 8+ yards apart",
};

export const DEBUFFS = { FF: [9907], CoE: [1311680], JoC: [20303], JoW: [20355], HM: [14325], GoA: [11374], JoL: [20346], TC: [11581], Demo: [11556, 9898], IS: [24977] };
export const SUNDER = 11597;

export const POPPED = ["Restore Mana", "Healing Potion", "Rejuvenation Potion", "Demonic Rune", "Dark Rune"];
export const HEALING = ["Healing Potion", "Rejuvenation Potion"], STONES = ["Healthstone", "Major Healthstone"], RUNES = ["Demonic Rune", "Dark Rune"];
export const COMBAT_POTIONS = ["Spellblasting", "Demon Slaying", "Stoneshield", "Greater Stoneshield", "Free Action", "Living Free Action", "Limited Invulnerability",
  "Rage", "Great Rage", "Mighty Rage", "Swiftness", "Restoration", "Fire Protection", "Nature Protection", "Frost Protection", "Arcane Protection", "Holy Protection"];
export const EXPLOSIVES = ["Goblin Sapper Charge", "Dense Dynamite", "Solid Dynamite", "Heavy Dynamite", "Rough Dynamite", "Coarse Dynamite", "EZ-Thro Dynamite", "EZ-Thro Dynamite II",
  "Thorium Grenade", "Iron Grenade", "Dark Iron Bomb", "Hi-Explosive Bomb", "The Big One", "Big Iron Bomb", "Big Bronze Bomb", "Heavy Copper Bomb", "Small Bronze Bomb", "Large Copper Bomb",
  "Rough Copper Bomb", "Mithril Frag Bomb", "Arcane Bomb", "Arcanite Dragonling", "Goblin Land Mine", "Goblin Mortar", "Flash Bomb"].filter((n) => n !== "Arcanite Dragonling");
export const GIVEN = ["Innervate", "Power Infusion"];

// Attacks a player has to aim at one target. Cleaves, area spells, procs and things that do no damage are left out.
export const AIMED = ["Shadow Word: Pain", "Mind Flay", "Mind Blast", "Shadow Word: Death", "Devouring Plague", "Vampiric Touch", "Mind Spike", "Smite", "Holy Fire", "Penance",
  "Curse of Agony", "Bane of Agony", "Curse of Doom", "Bane of Doom", "Corruption", "Siphon Life", "Immolate", "Unstable Affliction", "Haunt", "Shadow Bolt", "Searing Pain", "Soul Fire", "Shadowburn", "Conflagrate",
  "Incinerate", "Chaos Bolt", "Drain Life", "Drain Soul", "Death Coil", "Wrack", "Fireball", "Frostbolt", "Frostfire Bolt", "Scorch", "Fire Blast", "Pyroblast", "Arcane Missiles", "Arcane Blast", "Arcane Surge",
  "Arcane Barrage", "Ice Lance", "Spellfrost Bolt", "Balefire Bolt", "Moonfire", "Sunfire", "Insect Swarm", "Wrath", "Starfire", "Starsurge", "Shred", "Rake", "Rip", "Ferocious Bite", "Claw", "Mangle", "Lacerate", "Maul",
  "Ravage", "Pounce", "Sinister Strike", "Eviscerate", "Backstab", "Hemorrhage", "Mutilate", "Rupture", "Ambush", "Garrote", "Envenom", "Ghostly Strike", "Gouge", "Kick", "Bloodthirst", "Mortal Strike", "Hamstring",
  "Execute", "Overpower", "Slam", "Heroic Strike", "Shield Slam", "Revenge", "Rend", "Raging Blow", "Devastate", "Pummel", "Shield Bash", "Stormstrike", "Earth Shock", "Flame Shock", "Frost Shock", "Lightning Bolt", "Lava Burst", "Lava Lash",
  "Judgement", "Holy Strike", "Crusader Strike", "Exorcism", "Hammer of Wrath", "Holy Shock", "Avenger's Shield", "Arcane Shot", "Serpent Sting", "Viper Sting", "Aimed Shot", "Raptor Strike", "Mongoose Bite", "Steady Shot", "Kill Shot",
  "Chimera Shot", "Explosive Shot", "Wyvern Sting", "Wing Clip", "Shoot", "Throw"];

export const SLOTS = [["Head", 0], ["Neck", 1], ["Chest", 4], ["Legs", 6], ["Feet", 7], ["Wrist", 8], ["Hands", 9], ["Back", 14], ["Main", 15], ["Off", 16]];
