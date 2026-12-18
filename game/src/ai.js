// Ember & Tide — The Drowned Cartographer: the opponent's brain and its
// telegraphed intent. The intent is computed honestly from the AI's hand
// and board at the start of your turn, so you can play around it —
// freeze the striker, guard the lane, or race the mend.

import { effAtk, boardAttack } from "./state.js";
import { legalAttackTargets } from "./combat.js";

export const INTENTS = {
  summon: { icon: "summon", label: "SUMMON", hint: "It will call a creature to the lanes." },
  strike: { icon: "strike", label: "STRIKE", hint: "Its board will hit hard — Guard or freeze now." },
  mend:   { icon: "mend",   label: "MEND",   hint: "It is hurt and will restore life." },
  hex:    { icon: "hex",    label: "HEX",    hint: "A spell is coming: damage, freeze or worse." },
  scheme: { icon: "scheme", label: "SCHEME", hint: "It will draw and set up a bigger turn." },
};

// Read the AI's hand + board and announce the most likely plan.
export function computeIntent(state) {
  const ai = state.enemy;
  const affordable = ai.hand.filter((c) => c.cost <= ai.maxEnergy + 1);
  const has = (pred) => affordable.some(pred);
  let kind = "scheme";
  if (ai.life <= 10 && has((c) => c.effect === "heal")) kind = "mend";
  else if (boardAttack(ai) >= 6 && ai.lanes.some((c) => c && !c.frozen)) kind = "strike";
  else if (has((c) => c.type === "creature" && c.cost >= 4) && ai.lanes.some((l) => !l)) kind = "summon";
  else if (has((c) => c.type === "spell" && (c.effect === "damage" || c.effect === "nova" || c.effect === "freeze"))) kind = "hex";
  else if (has((c) => c.type === "creature")) kind = "summon";
  else if (has((c) => c.effect === "draw")) kind = "scheme";
  else if (boardAttack(ai) > 0) kind = "strike";
  return { kind, ...INTENTS[kind] };
}

// Plan the AI's whole turn as a list of steps main.js animates one by one:
// {do:'play', handIndex, target} | {do:'attack', lane, target}.
// Planning simulates on the live state via callbacks in main.js, so this
// module only *chooses* the next single action each time it is asked.
export function nextAiAction(state) {
  const ai = state.enemy;
  const foe = state.player;

  // 1) Lethal check: burn spells + ready attackers straight at the face.
  const faceDamage = ai.lanes.reduce((s, c) => s + (c && c.ready && !c.frozen ? effAtk(c) : 0), 0);
  const burn = ai.hand.filter((c) => c.effect === "damage" && c.cost <= ai.energy);
  if (foe.life <= faceDamage + burn.reduce((s, c) => s + c.amount, 0) && burn.length) {
    return { do: "play", handIndex: ai.hand.indexOf(burn[0]), target: "face" };
  }

  // 2) Heal when hurt, before developing (matches the MEND telegraph).
  if (ai.life <= 10) {
    const heal = ai.hand.findIndex((c) => c.effect === "heal" && c.cost <= ai.energy);
    if (heal >= 0) return { do: "play", handIndex: heal, target: null };
  }

  // 3) Removal: kill a threatening player creature with a damage spell,
  //    preferring Guards and high-attack bodies it can actually finish.
  for (let i = 0; i < ai.hand.length; i++) {
    const c = ai.hand[i];
    if (c.effect !== "damage" || c.cost > ai.energy) continue;
    let best = -1, bestScore = 0;
    foe.lanes.forEach((p, lane) => {
      if (!p || p.hp > c.amount) return;
      const score = effAtk(p) + (p.keyword === "Guard" ? 4 : 0);
      if (score > bestScore) { bestScore = score; best = lane; }
    });
    if (best >= 0 && bestScore >= 4) return { do: "play", handIndex: i, target: { lane: best } };
  }

  // 4) Nova when it clears at least two creatures.
  const nova = ai.hand.findIndex((c) => c.effect === "nova" && c.cost <= ai.energy);
  if (nova >= 0 && foe.lanes.filter((p) => p && p.hp <= ai.hand[nova].amount).length >= 2)
    return { do: "play", handIndex: nova, target: null };

  // 5) Freeze the player's biggest ready attacker.
  const freeze = ai.hand.findIndex((c) => c.effect === "freeze" && c.cost <= ai.energy);
  if (freeze >= 0) {
    let best = -1, bestAtk = 3;
    foe.lanes.forEach((p, lane) => {
      if (p && effAtk(p) > bestAtk) { bestAtk = effAtk(p); best = lane; }
    });
    if (best >= 0) return { do: "play", handIndex: freeze, target: { lane: best } };
  }

  // 6) Develop: play the most expensive affordable creature, chaining suit
  //    with the previous card when possible, into the lane that needs it —
  //    block the player's strongest lane, else pressure an empty one.
  const creatures = ai.hand
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c.type === "creature" && c.cost <= ai.energy)
    .sort((a, b) => {
      const chainA = state.combo.suit === a.c.suit ? 2 : 0;
      const chainB = state.combo.suit === b.c.suit ? 2 : 0;
      return (b.c.cost + chainB) - (a.c.cost + chainA);
    });
  const emptyLanes = [0, 1, 2].filter((l) => !ai.lanes[l]);
  if (creatures.length && emptyLanes.length) {
    let lane = emptyLanes[0], laneScore = -Infinity;
    for (const l of emptyLanes) {
      const p = foe.lanes[l];
      const score = p ? effAtk(p) * 2 : 3; // block big threats, else open a lane
      if (score > laneScore) { laneScore = score; lane = l; }
    }
    return { do: "play", handIndex: creatures[0].i, target: { lane } };
  }

  // 7) Buff its biggest creature; draw if the hand is thin.
  const buff = ai.hand.findIndex((c) => c.effect === "buff" && c.cost <= ai.energy);
  if (buff >= 0 && ai.lanes.some(Boolean)) {
    let best = 0;
    ai.lanes.forEach((c, l) => { if (c && effAtk(c) > effAtk(ai.lanes[best] || c)) best = l; });
    if (ai.lanes[best]) return { do: "play", handIndex: buff, target: { lane: best } };
  }
  const draw = ai.hand.findIndex((c) => c.effect === "draw" && c.cost <= ai.energy);
  if (draw >= 0 && ai.hand.length <= 4) return { do: "play", handIndex: draw, target: null };

  // 8) Leftover burn goes face if it meaningfully races.
  if (burn.length && ai.energy >= burn[0].cost && foe.life <= 12)
    return { do: "play", handIndex: ai.hand.indexOf(burn[0]), target: "face" };

  // 9) Attacks: favourable trades first, then face pressure. A creature
  //    trades if it kills the blocker and either survives or removes a
  //    bigger threat; otherwise it waits unless the face is open.
  for (let lane = 0; lane < 3; lane++) {
    const c = ai.lanes[lane];
    if (!c || !c.ready || c.frozen) continue;
    const legal = legalAttackTargets(state, "enemy", lane);
    if (legal.face) return { do: "attack", lane, target: "face" };
    // Pick the best legal victim (Guard lanes may differ from own lane).
    let bestTarget = null, bestScore = -Infinity;
    for (const t of legal.lanes) {
      const d = foe.lanes[t];
      if (!d) continue;
      const kills = effAtk(c) >= d.hp;
      const survives = c.hp > effAtk(d);
      let score = -1;
      if (kills && survives) score = 10 + effAtk(d);
      else if (kills && effAtk(d) >= effAtk(c)) score = 6 + effAtk(d);
      else if (d.keyword === "Guard" && kills) score = 8;
      else if (ai.life <= 8 && effAtk(d) >= 4) score = 2; // desperate block-clear
      if (score > bestScore) { bestScore = score; bestTarget = t; }
    }
    if (bestTarget !== null && bestScore > 0)
      return { do: "attack", lane, target: bestTarget };
  }

  return null; // nothing profitable left — end turn
}
