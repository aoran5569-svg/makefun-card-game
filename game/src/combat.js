// Ember & Tide — combat rules: playing cards, suit chains, targeting legality
// and attack resolution. Pure state transitions plus a list of "events"
// ({kind, ...}) that main.js turns into floaters, shakes and sounds.

import { drawCard, log, effAtk, checkWinner, START_LIFE } from "./state.js";

export const other = (who) => (who === "player" ? "enemy" : "player");
export const sideName = (who) => (who === "player" ? "You" : "The Cartographer");
// "You play" vs "The Cartographer plays" — pick the verb form per side.
const verb = (who, base) => (who === "player" ? base : base + "s");

// --- Suit chain -----------------------------------------------------------
// Playing a card of the same suit as the previous card this turn extends
// the chain: creatures enter +1/+1 per chain step, spells gain +1 effect.
// Breaking suit resets the chain to 1. This is the game's sequencing puzzle.
export function chainBonusFor(state, card) {
  return state.combo.suit === card.suit ? state.combo.count : 0;
}
function advanceChain(state, card, events) {
  if (state.combo.suit === card.suit) {
    state.combo.count += 1;
    if (state.combo.count >= 2 && state.phase === "player") state.stats.chains += 1;
    events.push({ kind: "chain", count: state.combo.count, suit: card.suit });
    log(state, `Suit chain ×${state.combo.count} (${card.suit})!`);
  } else {
    state.combo = { suit: card.suit, count: 1 };
  }
}

// --- Playing cards --------------------------------------------------------
// target: {lane} for creatures / freeze / buff, {lane|'face'} for damage,
// null for instant spells (heal / draw / nova).
export function playCard(state, who, handIndex, target) {
  const side = state[who];
  const foe = state[other(who)];
  const card = side.hand[handIndex];
  const events = [];
  if (!card || card.cost > side.energy) return events;

  const bonus = chainBonusFor(state, card);
  side.energy -= card.cost;
  side.hand.splice(handIndex, 1);
  advanceChain(state, card, events);
  if (who === "player") state.stats.cardsPlayed += 1;

  if (card.type === "creature") {
    const lane = target.lane;
    if (bonus > 0) { card.atk += bonus; card.hp += bonus; card.maxHp += bonus; }
    if (card.keyword === "Surge") card.surgeBonus = 2;
    card.ready = card.keyword === "Swift";
    card.justPlayed = true;
    side.lanes[lane] = card;
    log(state, `${sideName(who)} ${verb(who, "play")} ${card.name} in lane ${lane + 1}${bonus ? ` (chain +${bonus}/+${bonus})` : ""}.`);
    events.push({ kind: "play", who, lane, suit: card.suit, name: card.name });
    return events;
  }

  // Spells resolve immediately, then go to the discard.
  const amount = card.amount + bonus;
  side.discard.push(card);
  log(state, `${sideName(who)} ${verb(who, "cast")} ${card.name}${bonus ? ` (chain +${bonus})` : ""}.`);
  events.push({ kind: "cast", who, suit: card.suit, name: card.name });

  if (card.effect === "damage") {
    if (target === "face") hurtFace(state, other(who), amount, events, who);
    else hurtCreature(state, other(who), target.lane, amount, events, who);
  } else if (card.effect === "nova") {
    for (let lane = 0; lane < 3; lane++)
      if (foe.lanes[lane]) hurtCreature(state, other(who), lane, amount, events, who);
  } else if (card.effect === "heal") {
    const healed = Math.min(amount, START_LIFE - side.life);
    side.life += healed;
    events.push({ kind: "heal", who, amount: healed });
    log(state, `${sideName(who)} ${verb(who, "restore")} ${healed} life.`);
  } else if (card.effect === "draw") {
    for (let i = 0; i < amount; i++) drawCard(state, who);
    events.push({ kind: "draw", who, amount });
  } else if (card.effect === "freeze") {
    const victim = foe.lanes[target.lane];
    if (victim) {
      victim.frozen = true; victim.ready = false;
      events.push({ kind: "freeze", who: other(who), lane: target.lane });
      log(state, `${victim.name} is frozen solid.`);
    }
  } else if (card.effect === "buff") {
    const ally = side.lanes[target.lane];
    if (ally) {
      ally.atk += amount; ally.hp += amount; ally.maxHp += amount;
      events.push({ kind: "buff", who, lane: target.lane, amount });
      log(state, `${ally.name} grows +${amount}/+${amount}.`);
    }
  }
  checkWinner(state);
  return events;
}

// --- Damage ---------------------------------------------------------------
export function hurtFace(state, who, amount, events, sourceWho) {
  state[who].life -= amount;
  if (who === "enemy") state.stats.damageDealt += amount;
  if (who === "player") state.stats.damageTaken += amount;
  events.push({ kind: "faceHit", who, amount, sourceWho });
  log(state, `${sideName(who)} ${verb(who, "take")} ${amount} damage (${Math.max(0, state[who].life)} life left).`);
  checkWinner(state);
}

export function hurtCreature(state, who, lane, amount, events, sourceWho) {
  const c = state[who].lanes[lane];
  if (!c) return;
  c.hp -= amount;
  events.push({ kind: "creatureHit", who, lane, amount, sourceWho });
  if (c.hp <= 0) {
    state[who].lanes[lane] = null;
    state[who].discard.push(c);
    events.push({ kind: "death", who, lane, name: c.name, suit: c.suit });
    log(state, `${c.name} is destroyed.`);
  }
}

// --- Attacking ------------------------------------------------------------
// Lane blocking: a creature in your lane must be fought before the face
// behind it. Guard overrides everything: while any Guard stands, attackers
// may only strike Guards (any lane). Frozen / exhausted creatures sit out.
export function legalAttackTargets(state, who, lane) {
  const foe = state[other(who)];
  const guards = [];
  foe.lanes.forEach((c, i) => { if (c && c.keyword === "Guard") guards.push(i); });
  if (guards.length) return { lanes: guards, face: false };
  const blocker = foe.lanes[lane];
  if (blocker) return { lanes: [lane], face: false };
  return { lanes: [], face: true };
}

export function resolveAttack(state, who, lane, target) {
  // target: 'face' or a lane index on the defending side.
  const side = state[who];
  const attacker = side.lanes[lane];
  const events = [];
  if (!attacker || !attacker.ready || attacker.frozen) return events;
  attacker.ready = false;
  const power = effAtk(attacker);
  events.push({ kind: "lunge", who, lane, target });

  if (target === "face") {
    log(state, `${attacker.name} strikes ${sideName(other(who))} for ${power}.`);
    hurtFace(state, other(who), power, events, who);
    if (attacker.keyword === "Drain" && power > 0) drainHeal(state, who, power, events);
  } else {
    const defender = state[other(who)].lanes[target];
    if (!defender) return events;
    log(state, `${attacker.name} (${power}) clashes with ${defender.name} (${effAtk(defender)}).`);
    hurtCreature(state, other(who), target, power, events, who);
    if (attacker.keyword === "Drain" && power > 0) drainHeal(state, who, power, events);
    // The defender strikes back — even if the clash just destroyed it,
    // its last blow lands. Trading is a real decision, not a free kill.
    hurtCreature(state, who, lane, effAtk(defender), events, other(who));
  }
  checkWinner(state);
  return events;
}

function drainHeal(state, who, amount, events) {
  const healed = Math.min(amount, START_LIFE - state[who].life);
  if (healed <= 0) return;
  state[who].life += healed;
  events.push({ kind: "heal", who, amount: healed });
  log(state, `Drain restores ${healed} life to ${sideName(who)}.`);
}

// Frozen creatures thaw at the end of their owner's turn.
export function thawSide(state, who) {
  for (const c of state[who].lanes) if (c) c.frozen = false;
}
