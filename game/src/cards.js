// Ember & Tide — the card pool. Four suits, each with its own temperament:
// Ember burns fast, Tide controls, Thorn endures, Star bends the rules.
// Every card is original: names, numbers and flavour were written for this game.

export const SUITS = {
  ember: { name: "Ember", color: "#ff7a2f", deep: "#8f2d08", glow: "rgba(255,122,47,.55)",
           blurb: "Fast, furious, fragile." },
  tide:  { name: "Tide",  color: "#2fd4c4", deep: "#075e63", glow: "rgba(47,212,196,.5)",
           blurb: "Freezes, drains, outlasts." },
  thorn: { name: "Thorn", color: "#7ed957", deep: "#2c5e14", glow: "rgba(126,217,87,.5)",
           blurb: "Guards the lanes, grows back." },
  star:  { name: "Star",  color: "#ffd34d", deep: "#8a5c07", glow: "rgba(255,211,77,.55)",
           blurb: "Draws fate, strikes from above." },
};

// Keyword glossary shown on cards and in the help overlay.
export const KEYWORDS = {
  Guard: "Enemies must attack a Guard before your face.",
  Swift: "Can attack the turn it is played.",
  Drain: "Damage it deals also heals your face.",
  Surge: "+2 Attack on the turn it is played.",
};

// type: "creature" | "spell". Spells carry an `effect` verb the combat
// module interprets: damage (targeted), heal, draw, freeze, buff, nova.
export const CARD_POOL = [
  // ---- Ember: cheap aggression, burn spells ----
  { id: "cinder-imp",     name: "Cinder Imp",     suit: "ember", cost: 1, type: "creature", atk: 2, hp: 1, keyword: "Swift",
    text: "Swift. First spark of the duel.", art: "imp" },
  { id: "ash-hound",      name: "Ash Hound",      suit: "ember", cost: 2, type: "creature", atk: 3, hp: 2, keyword: "Surge",
    text: "Surge. It bites before it thinks.", art: "hound" },
  { id: "forge-knight",   name: "Forge Knight",   suit: "ember", cost: 4, type: "creature", atk: 5, hp: 4, keyword: null,
    text: "Forged in a kiln that never cooled.", art: "knight" },
  { id: "magma-colossus", name: "Magma Colossus", suit: "ember", cost: 7, type: "creature", atk: 8, hp: 7, keyword: "Surge",
    text: "Surge. The mountain stands up.", art: "colossus" },
  { id: "kindle-bolt",    name: "Kindle Bolt",    suit: "ember", cost: 2, type: "spell", effect: "damage", amount: 3,
    text: "Deal 3 damage to a creature or face.", art: "bolt" },
  { id: "wildfire",       name: "Wildfire",       suit: "ember", cost: 5, type: "spell", effect: "nova", amount: 3,
    text: "Deal 3 damage to ALL enemy creatures.", art: "wildfire" },

  // ---- Tide: freeze, drain, steady bodies ----
  { id: "reef-sprite",    name: "Reef Sprite",    suit: "tide", cost: 1, type: "creature", atk: 1, hp: 3, keyword: "Drain",
    text: "Drain. It sips the tide back to you.", art: "sprite" },
  { id: "brine-lancer",   name: "Brine Lancer",   suit: "tide", cost: 3, type: "creature", atk: 3, hp: 4, keyword: "Swift",
    text: "Swift. Rides the first wave in.", art: "lancer" },
  { id: "drowned-oracle", name: "Drowned Oracle", suit: "tide", cost: 4, type: "creature", atk: 2, hp: 6, keyword: "Drain",
    text: "Drain. She reads charts no one drew.", art: "oracle" },
  { id: "leviathan-calf", name: "Leviathan Calf", suit: "tide", cost: 6, type: "creature", atk: 6, hp: 8, keyword: "Guard",
    text: "Guard. Small, for a leviathan.", art: "leviathan" },
  { id: "stillwater",     name: "Stillwater",     suit: "tide", cost: 2, type: "spell", effect: "freeze", amount: 1,
    text: "Freeze an enemy creature: it skips its next attack.", art: "freeze" },
  { id: "moonwell",       name: "Moonwell",       suit: "tide", cost: 3, type: "spell", effect: "heal", amount: 6,
    text: "Restore 6 life to your face.", art: "moonwell" },

  // ---- Thorn: guards, buffs, big walls ----
  { id: "briar-cub",      name: "Briar Cub",      suit: "thorn", cost: 1, type: "creature", atk: 1, hp: 2, keyword: "Guard",
    text: "Guard. All thorns, no fear.", art: "cub" },
  { id: "mossback-warden",name: "Mossback Warden",suit: "thorn", cost: 3, type: "creature", atk: 2, hp: 6, keyword: "Guard",
    text: "Guard. The forest keeps its gate.", art: "warden" },
  { id: "thorn-duelist",  name: "Thorn Duelist",  suit: "thorn", cost: 3, type: "creature", atk: 4, hp: 3, keyword: null,
    text: "A rose with a grudge and a rapier.", art: "duelist" },
  { id: "elder-treant",   name: "Elder Treant",   suit: "thorn", cost: 6, type: "creature", atk: 5, hp: 9, keyword: "Guard",
    text: "Guard. Older than the table itself.", art: "treant" },
  { id: "overgrowth",     name: "Overgrowth",     suit: "thorn", cost: 2, type: "spell", effect: "buff", amount: 2,
    text: "Give a friendly creature +2/+2.", art: "overgrowth" },
  { id: "seedburst",      name: "Seedburst",      suit: "thorn", cost: 4, type: "spell", effect: "draw", amount: 2,
    text: "Draw 2 cards. Life finds a way in.", art: "seedburst" },

  // ---- Star: draw, precision, late bombs ----
  { id: "comet-fox",      name: "Comet Fox",      suit: "star", cost: 2, type: "creature", atk: 3, hp: 2, keyword: "Swift",
    text: "Swift. Gone before the wish lands.", art: "fox" },
  { id: "astrolabe-monk", name: "Astrolabe Monk", suit: "star", cost: 3, type: "creature", atk: 2, hp: 5, keyword: "Drain",
    text: "Drain. He counts stars to stay calm.", art: "monk" },
  { id: "nova-herald",    name: "Nova Herald",    suit: "star", cost: 5, type: "creature", atk: 6, hp: 5, keyword: null,
    text: "It announces the end politely.", art: "herald" },
  { id: "the-last-star",  name: "The Last Star",  suit: "star", cost: 8, type: "creature", atk: 9, hp: 9, keyword: "Guard",
    text: "Guard. When it falls, so does the sky.", art: "laststar" },
  { id: "starfall",       name: "Starfall",       suit: "star", cost: 3, type: "spell", effect: "damage", amount: 4,
    text: "Deal 4 damage to a creature or face.", art: "starfall" },
  { id: "fates-ledger",   name: "Fate's Ledger",  suit: "star", cost: 2, type: "spell", effect: "draw", amount: 2,
    text: "Draw 2 cards. Your name is in it.", art: "ledger" },
];

export const cardById = (id) => CARD_POOL.find((c) => c.id === id);

// Deck recipe: two copies of most cards, one of the huge finishers,
// 30 cards per duelist. Both sides draw from the same pool — the duel
// is decided by sequencing, suit chains and lane reads, not rarity.
export function deckRecipe() {
  const ids = [];
  for (const card of CARD_POOL) {
    ids.push(card.id);
    if (card.cost <= 5) ids.push(card.id);
  }
  return ids; // 24 + 18 = 42 entries; state.js trims to a shuffled 30.
}
