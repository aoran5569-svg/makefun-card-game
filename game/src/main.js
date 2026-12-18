// Ember & Tide — game flow and input. Wires the pure modules together:
// state.js owns the duel, combat.js the rules, ai.js the Cartographer,
// render.js the table, fx.js the juice, audio.js the synthesized sound.
// Also builds the deterministic screenshot poses (?shot=table|title|
// victory|defeat&seed=7) so the entry's renders show exact game states.

import { createGame, beginTurn, log, instantiate } from "./state.js";
import { playCard, resolveAttack, legalAttackTargets, thawSide } from "./combat.js";
import { computeIntent, nextAiAction } from "./ai.js";
import { render } from "./render.js";
import { floater, shake, banner, lunge, emberFall, clearFx } from "./fx.js";
import { sfx, setMuted } from "./audio.js";

const params = new URLSearchParams(location.search);
const shot = params.get("shot");
const seed = Number(params.get("seed")) || (shot ? 7 : (Date.now() % 100000));

let state = createGame(seed);

// ---------------------------------------------------------------- events → fx
function anchorFor(event) {
  if (event.kind === "faceHit" || event.kind === "heal")
    return document.getElementById(event.who === "player" ? "player-face" : "enemy-face");
  if (event.lane !== undefined)
    return document.getElementById(event.who === "player" ? `my-lane-${event.lane}` : `foe-lane-${event.lane}`);
  return null;
}

function present(events) {
  render(state);
  for (const ev of events) {
    const anchor = anchorFor(ev);
    if (ev.kind === "play") { sfx.play(ev.suit); floater(anchor, ev.name, "name-pop"); }
    else if (ev.kind === "cast") { sfx.cast(ev.suit); }
    else if (ev.kind === "chain") { sfx.chain(ev.count); banner(`SUIT CHAIN ×${ev.count}`, "chain-banner"); }
    else if (ev.kind === "lunge") {
      const el = document.querySelector(`#${ev.who === "player" ? "my" : "foe"}-lane-${ev.lane} .card`);
      lunge(el, ev.who === "player");
    }
    else if (ev.kind === "creatureHit") { sfx.hit(); floater(anchor, `-${ev.amount}`, "dmg"); }
    else if (ev.kind === "faceHit") {
      sfx.faceHit(); floater(anchor, `-${ev.amount}`, "dmg big");
      shake(ev.amount >= 5 ? 2 : 1);
    }
    else if (ev.kind === "death") { sfx.death(); floater(anchor, "✕", "death-pop"); }
    else if (ev.kind === "heal") { if (ev.amount > 0) { sfx.heal(); floater(anchor, `+${ev.amount}`, "heal-pop"); } }
    else if (ev.kind === "freeze") { sfx.freeze(); floater(anchor, "FROZEN", "freeze-pop"); }
    else if (ev.kind === "buff") { sfx.heal(); floater(anchor, `+${ev.amount}/+${ev.amount}`, "heal-pop"); }
    else if (ev.kind === "draw") { sfx.draw(); }
  }
  if (state.screen === "over") {
    if (state.winner === "player") { sfx.win(); emberFall(false); }
    else sfx.lose();
  }
}

// ---------------------------------------------------------------- turn flow
function startDuel() {
  clearFx();
  state = createGame(shot ? seed : (Date.now() % 100000));
  state.screen = "duel";
  state.phase = "player";
  beginTurn(state, "player");
  state.intent = computeIntent(state);
  log(state, "The duel begins. Chain suits, hold lanes.");
  banner("YOUR TURN", "turn-banner");
  sfx.turn();
  render(state);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function endPlayerTurn() {
  if (state.phase !== "player" || state.busy || state.screen !== "duel") return;
  state.selected = null;
  thawSide(state, "player");
  state.phase = "ai";
  state.busy = true;
  banner("THE CARTOGRAPHER STIRS", "foe-banner");
  render(state);
  await sleep(650);

  beginTurn(state, "enemy");
  render(state);
  await sleep(450);

  // Animate the AI one decision at a time so the player can follow it.
  for (let step = 0; step < 14 && state.phase === "ai"; step++) {
    const action = nextAiAction(state);
    if (!action) break;
    const events = action.do === "play"
      ? playCard(state, "enemy", action.handIndex, action.target)
      : resolveAttack(state, "enemy", action.lane, action.target);
    present(events);
    if (state.screen === "over") { state.busy = false; return; }
    await sleep(action.do === "attack" ? 620 : 720);
  }

  thawSide(state, "enemy");
  state.turn += 1;
  state.phase = "player";
  state.busy = false;
  beginTurn(state, "player");
  state.intent = computeIntent(state);
  sfx.draw();
  banner("YOUR TURN", "turn-banner");
  render(state);
}

// ---------------------------------------------------------------- player input
function needsTarget(card) {
  if (card.type === "creature") return true;
  return ["damage", "freeze", "buff"].includes(card.effect);
}

function selectHand(index) {
  const card = state.player.hand[index];
  if (!card || state.phase !== "player" || state.busy) return;
  if (card.cost > state.player.energy) { sfx.error(); banner("NOT ENOUGH ENERGY", "warn-banner"); return; }
  if (state.selected?.kind === "hand" && state.selected.index === index) {
    state.selected = null; render(state); return;
  }
  // Instant spells (heal / draw / nova) cast on the second click / Enter.
  state.selected = { kind: "hand", index };
  sfx.select();
  render(state);
}

function castSelectedInstant() {
  const sel = state.selected;
  if (sel?.kind !== "hand") return false;
  const card = state.player.hand[sel.index];
  if (!card || needsTarget(card)) return false;
  state.selected = null;
  present(playCard(state, "player", sel.index, null));
  return true;
}

function clickPlayerLane(lane) {
  if (state.phase !== "player" || state.busy) return;
  const sel = state.selected;
  if (sel?.kind === "hand") {
    const card = state.player.hand[sel.index];
    const ok = (card.type === "creature" && !state.player.lanes[lane]) ||
               (card.effect === "buff" && state.player.lanes[lane]);
    if (ok) { state.selected = null; present(playCard(state, "player", sel.index, { lane })); return; }
    sfx.error(); return;
  }
  const creature = state.player.lanes[lane];
  if (creature && creature.ready && !creature.frozen) {
    state.selected = sel?.kind === "creature" && sel.lane === lane ? null : { kind: "creature", lane };
    sfx.select(); render(state);
  } else if (creature) {
    banner(creature.frozen ? "FROZEN — IT SKIPS THIS ATTACK" : "NOT READY YET", "warn-banner");
    sfx.error();
  }
}

function clickEnemyLane(lane) {
  if (state.phase !== "player" || state.busy) return;
  const sel = state.selected;
  if (sel?.kind === "hand") {
    const card = state.player.hand[sel.index];
    if ((card.effect === "damage" || card.effect === "freeze") && state.enemy.lanes[lane]) {
      state.selected = null;
      present(playCard(state, "player", sel.index, { lane }));
    } else sfx.error();
    return;
  }
  if (sel?.kind === "creature") {
    const legal = legalAttackTargets(state, "player", sel.lane);
    if (legal.lanes.includes(lane)) {
      const from = sel.lane; state.selected = null;
      present(resolveAttack(state, "player", from, lane));
    } else { banner("BLOCKED — FIGHT THE LANE OR THE GUARD", "warn-banner"); sfx.error(); }
  }
}

function clickEnemyFace() {
  if (state.phase !== "player" || state.busy) return;
  const sel = state.selected;
  if (sel?.kind === "hand" && state.player.hand[sel.index]?.effect === "damage") {
    state.selected = null;
    present(playCard(state, "player", sel.index, "face"));
    return;
  }
  if (sel?.kind === "creature") {
    const legal = legalAttackTargets(state, "player", sel.lane);
    if (legal.face) {
      const from = sel.lane; state.selected = null;
      present(resolveAttack(state, "player", from, "face"));
    } else { banner("BLOCKED — A CREATURE GUARDS THAT LANE", "warn-banner"); sfx.error(); }
  }
}

document.getElementById("stage").addEventListener("click", (event) => {
  const el = event.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;
  if (action === "play") startDuel();
  else if (action === "restart") startDuel();
  else if (action === "help") { state.helpOpen = true; render(state); }
  else if (action === "close-help") { state.helpOpen = false; render(state); }
  else if (action === "mute") {
    state.muted = !state.muted; setMuted(state.muted); render(state);
  }
  else if (action === "end-turn") endPlayerTurn();
  else if (action === "hand") {
    const index = Number(el.dataset.index);
    // Second click on a selected instant spell casts it.
    if (state.selected?.kind === "hand" && state.selected.index === index && castSelectedInstant()) return;
    selectHand(index);
  }
  else if (action === "player-lane") clickPlayerLane(Number(el.dataset.lane));
  else if (action === "enemy-lane") clickEnemyLane(Number(el.dataset.lane));
  else if (action === "enemy-face") clickEnemyFace();
});

window.addEventListener("keydown", (event) => {
  if (event.key >= "1" && event.key <= "5" && state.screen === "duel") {
    selectHand(Number(event.key) - 1);
  } else if (event.key === "Enter") {
    if (state.screen !== "duel") startDuel();
    else if (!castSelectedInstant()) endPlayerTurn();
  } else if (event.key === "Escape") {
    state.selected = null; state.helpOpen = false; render(state);
  } else if (event.key.toLowerCase() === "h") {
    state.helpOpen = !state.helpOpen; render(state);
  } else if (event.key.toLowerCase() === "m") {
    state.muted = !state.muted; setMuted(state.muted); render(state);
  }
});

// Keep the 1280x720 stage fitted to any desktop window.
function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  document.getElementById("app").style.transform = `scale(${scale})`;
}
window.addEventListener("resize", fitStage);
fitStage();

// ---------------------------------------------------------------- shot poses
// Deterministic mid-duel tableau for the cover screenshot: both boards
// developed, a chain live, intent telegraphed, log telling the story.
function poseTable() {
  state = createGame(seed);
  state.screen = "duel"; state.phase = "player"; state.turn = 6;
  const P = state.player, E = state.enemy;
  P.life = 14; E.life = 11;
  P.maxEnergy = 6; P.energy = 4; E.maxEnergy = 6; E.energy = 0;
  const put = (side, lane, id, tweak = {}) => {
    const c = instantiate(id); Object.assign(c, tweak); side.lanes[lane] = c; return c;
  };
  put(P, 0, "forge-knight", { ready: true });
  put(P, 1, "mossback-warden", { hp: 4, ready: true });
  put(P, 2, "comet-fox", { ready: true });
  put(E, 0, "ash-hound", { hp: 1 });
  put(E, 1, "drowned-oracle", { hp: 5 });
  put(E, 2, "briar-cub", {});
  P.hand = ["kindle-bolt", "brine-lancer", "moonwell", "thorn-duelist", "fates-ledger"].map(instantiate);
  E.hand = ["wildfire", "leviathan-calf", "stillwater", "cinder-imp"].map(instantiate);
  P.deck = P.deck.slice(0, 17); E.deck = E.deck.slice(0, 16);
  P.discard = ["cinder-imp", "reef-sprite"].map(instantiate);
  state.combo = { suit: "ember", count: 2 };
  state.intent = { kind: "strike", icon: "strike", label: "STRIKE",
    hint: "Its board will hit hard — Guard or freeze now." };
  state.stats = { turns: 6, damageDealt: 9, damageTaken: 6, cardsPlayed: 11, chains: 3 };
  state.log = [
    "You play Forge Knight in lane 1 (chain +1/+1).",
    "Suit chain ×2 (ember)!",
    "Comet Fox strikes The Cartographer for 3.",
    "The Cartographer casts Stillwater.",
    "Mossback Warden is frozen solid.",
    "Your move — chain Ember again for +2.",
  ];
  state.selected = { kind: "hand", index: 0 };
  render(state);
}

function poseEnd(won) {
  poseTable();
  state.screen = "over"; state.phase = "over";
  state.winner = won ? "player" : "enemy";
  state.selected = null;
  state.enemy.life = won ? 0 : 9;
  state.player.life = won ? 14 : 0;
  state.stats = { turns: 9, damageDealt: won ? 21 : 11, damageTaken: won ? 6 : 20, cardsPlayed: 17, chains: 5 };
  render(state);
  if (won) emberFall(true); // frozen scatter, deterministic for the render
}

if (shot === "table") poseTable();
else if (shot === "victory") poseEnd(true);
else if (shot === "defeat") poseEnd(false);
else { state.screen = "title"; render(state); }

// Exposed for the screenshot / play-test harness (read-only convenience).
window.__ember = { get state() { return state; }, startDuel, endPlayerTurn };
