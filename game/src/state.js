// Ember & Tide — game state: seeded randomness, deck building, turn scaffolding.
// The whole duel lives in one plain object so render.js can draw it and
// ai.js / combat.js can reason about it without touching the DOM.

import { cardById, deckRecipe } from "./cards.js";

export const START_LIFE = 20;
export const LANES = 3;
export const MAX_ENERGY = 8;
export const HAND_LIMIT = 8;

// Small deterministic PRNG (mulberry32). A seed makes screenshot poses and
// play-tests reproducible; normal games seed from the clock.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let uidCounter = 1;
// Turn a card definition into a live instance with its own health etc.
export function instantiate(defId) {
  const def = cardById(defId);
  return {
    uid: uidCounter++,
    id: def.id, name: def.name, suit: def.suit, cost: def.cost,
    type: def.type, keyword: def.keyword || null, text: def.text, art: def.art,
    effect: def.effect || null, amount: def.amount || 0,
    atk: def.atk || 0, hp: def.hp || 0, maxHp: def.hp || 0,
    ready: false,        // can attack this turn?
    frozen: false,       // skips its next attack
    justPlayed: false,   // for the slide-in animation
    surgeBonus: 0,       // temporary attack from Surge / chain, cleared at turn end
  };
}

function buildDeck(rng) {
  const ids = deckRecipe();
  // Fisher–Yates with the seeded rng, then take 30 for a tight curve.
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, 30).map(instantiate);
}

function makeSide(rng) {
  return {
    life: START_LIFE,
    energy: 0, maxEnergy: 0,
    hand: [], deck: buildDeck(rng), discard: [],
    lanes: [null, null, null],
  };
}

export function createGame(seed) {
  uidCounter = 1;
  const rng = makeRng(seed);
  const state = {
    seed, rng,
    screen: "title",          // title | duel | over
    phase: "player",          // player | ai | over
    turn: 1,
    player: makeSide(rng),
    enemy: makeSide(rng),
    combo: { suit: null, count: 0 },   // suit-chain meter for this turn
    intent: null,                      // telegraphed AI plan {kind,label,icon}
    selected: null,                    // {kind:'hand',index} | {kind:'creature',lane}
    log: [],
    stats: { turns: 0, damageDealt: 0, damageTaken: 0, cardsPlayed: 0, chains: 0 },
    winner: null,
    banner: "",
    helpOpen: false,
    muted: false,
    busy: false,              // true while the AI animates its turn
  };
  for (let i = 0; i < 5; i++) { drawCard(state, "player"); drawCard(state, "enemy"); }
  return state;
}

export function drawCard(state, who) {
  const side = state[who];
  if (side.deck.length === 0) {
    // Reshuffle the discard so the duel never stalls on an empty deck.
    if (side.discard.length === 0) return null;
    side.deck = side.discard.splice(0).map((c) => instantiate(c.id));
    for (let i = side.deck.length - 1; i > 0; i--) {
      const j = Math.floor(state.rng() * (i + 1));
      [side.deck[i], side.deck[j]] = [side.deck[j], side.deck[i]];
    }
    log(state, `${who === "player" ? "You" : "The Cartographer"} reshuffles the discard.`);
  }
  const card = side.deck.pop();
  if (side.hand.length >= HAND_LIMIT) {
    side.discard.push(card);
    log(state, `Hand full — ${card.name} burns away.`);
    return null;
  }
  side.hand.push(card);
  return card;
}

export function log(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

// Begin a side's turn: grow + refill energy, wake creatures, draw, reset chain.
export function beginTurn(state, who) {
  const side = state[who];
  side.maxEnergy = Math.min(MAX_ENERGY, side.maxEnergy + 1);
  side.energy = side.maxEnergy;
  for (const c of side.lanes) {
    if (!c) continue;
    c.surgeBonus = 0;
    if (c.frozen) { c.ready = false; }
    else c.ready = true;
  }
  state.combo = { suit: null, count: 0 };
  state.selected = null;
  // Neither duelist draws on the opening turn: both start with five cards,
  // and the player moves first — no hidden card advantage for the AI.
  if (state.turn > 1) drawCard(state, who);
  if (who === "player") state.stats.turns += 1;
}

// Effective attack including Surge / chain bonuses.
export const effAtk = (c) => c.atk + (c.surgeBonus || 0);

export function boardAttack(side) {
  return side.lanes.reduce((sum, c) => sum + (c ? effAtk(c) : 0), 0);
}

export function checkWinner(state) {
  if (state.enemy.life <= 0 && state.player.life > 0) state.winner = "player";
  else if (state.player.life <= 0) state.winner = "enemy";
  if (state.winner) { state.phase = "over"; state.screen = "over"; }
  return state.winner;
}
