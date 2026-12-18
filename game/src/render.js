// Ember & Tide — rendering. The whole table is re-drawn from state on every
// change (a duel has ~30 DOM nodes; simplicity beats diffing here), with CSS
// animations keyed off state flags like `justPlayed`. All art is inline SVG
// and CSS gradients — no image files, no network, ever.

import { SUITS, KEYWORDS } from "./cards.js";
import { effAtk, START_LIFE } from "./state.js";
import { legalAttackTargets } from "./combat.js";

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---- Suit icons (hand-drawn paths, one per suit) --------------------------
const SUIT_PATH = {
  ember: "M12 2 C9 7 5 9 5 14 a7 7 0 0 0 14 0 C19 10 16 8 15 5 C14 8 13 9 12 10 C13 7 13 4 12 2 Z",
  tide:  "M2 9 C5 5 8 5 11 9 C14 13 17 13 20 9 L20 13 C17 17 14 17 11 13 C8 9 5 9 2 13 Z M2 16 C5 12 8 12 11 16 C14 20 17 20 20 16 L20 19 C17 23 14 23 11 19 C8 15 5 15 2 19 Z",
  thorn: "M12 22 C12 14 12 8 12 3 M12 12 C8 12 5 9 4 4 C9 5 12 8 12 12 M12 9 C16 9 19 6 20 2 C15 3 12 5 12 9",
  star:  "M12 2 L14.5 9 L22 9.3 L16.2 13.8 L18 21 L12 16.8 L6 21 L7.8 13.8 L2 9.3 L9.5 9 Z",
};
export function suitIcon(suit, size = 18) {
  const stroke = suit === "thorn" ? `fill="none" stroke="${SUITS[suit].color}" stroke-width="2.2" stroke-linecap="round"` : `fill="${SUITS[suit].color}"`;
  return `<svg class="suit-icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${SUIT_PATH[suit]}" ${stroke}/></svg>`;
}

// ---- Creature art: a silhouette scene per art key --------------------------
// Each entry is inner SVG drawn on a 100x64 stage over a suit-gradient sky.
const ART = {
  imp:      `<circle cx="50" cy="26" r="13" fill="#2a0d02"/><path d="M38 18 L30 4 L44 12 M62 18 L70 4 L56 12" fill="#2a0d02"/><circle cx="45" cy="25" r="2.6" fill="#ffd34d"/><circle cx="55" cy="25" r="2.6" fill="#ffd34d"/><path d="M34 64 C36 46 42 38 50 38 C58 38 64 46 66 64Z" fill="#2a0d02"/>`,
  hound:    `<path d="M14 44 L30 30 L58 28 L76 16 L84 22 L72 32 L78 48 L68 48 L62 38 L36 40 L28 52 L18 52Z" fill="#2a0d02"/><circle cx="76" cy="21" r="2.4" fill="#ffd34d"/><path d="M14 44 C6 40 4 32 8 26 C12 32 14 38 18 40Z" fill="#ff7a2f"/>`,
  knight:   `<path d="M50 6 L64 14 L64 34 C64 46 58 54 50 60 C42 54 36 46 36 34 L36 14Z" fill="#33140a"/><rect x="44" y="24" width="12" height="4" rx="2" fill="#ffb03a"/><path d="M50 6 C46 0 52 -2 56 2 C52 4 52 6 50 6Z" fill="#ff7a2f"/><path d="M70 20 L74 20 L74 46 L70 46Z M66 44 L78 44 L78 48 L66 48Z" fill="#ffd9a0"/>`,
  colossus: `<path d="M28 64 L34 26 L44 12 L58 12 L68 26 L74 64Z" fill="#2a0d02"/><path d="M40 30 L48 40 L44 52 M58 26 L54 38 L62 50" stroke="#ff7a2f" stroke-width="3" fill="none"/><circle cx="46" cy="20" r="2.6" fill="#ffd34d"/><circle cx="57" cy="20" r="2.6" fill="#ffd34d"/>`,
  bolt:     `<path d="M56 2 L28 38 L46 38 L38 62 L74 24 L54 24Z" fill="#ffe9a8" stroke="#ff7a2f" stroke-width="2"/>`,
  wildfire: `<path d="M14 64 C10 44 20 36 24 22 C30 34 34 36 36 26 C40 14 34 6 44 0 C46 12 56 16 58 28 C64 20 66 14 68 8 C78 20 88 34 86 64Z" fill="#ff7a2f" opacity=".92"/><path d="M30 64 C28 50 36 44 40 34 C46 44 54 46 56 36 C64 46 70 52 70 64Z" fill="#ffd34d"/>`,
  sprite:   `<circle cx="50" cy="24" r="11" fill="#063a3d"/><path d="M40 16 C30 6 20 8 14 16 C24 18 32 22 38 28 M60 16 C70 6 80 8 86 16 C76 18 68 22 62 28" fill="#2fd4c4" opacity=".8"/><path d="M38 64 C40 46 44 36 50 36 C56 36 60 46 62 64Z" fill="#063a3d"/><circle cx="46" cy="23" r="2.2" fill="#b8fff6"/><circle cx="54" cy="23" r="2.2" fill="#b8fff6"/>`,
  lancer:   `<path d="M20 56 C34 40 52 30 78 24 L80 30 C56 38 40 48 28 60Z" fill="#063a3d"/><path d="M78 8 L84 26 L72 22Z" fill="#b8fff6"/><path d="M14 60 C26 50 40 46 54 48 C42 56 28 62 14 60Z" fill="#2fd4c4"/>`,
  oracle:   `<circle cx="50" cy="22" r="12" fill="#063a3d"/><path d="M34 64 C36 42 42 34 50 34 C58 34 64 42 66 64Z" fill="#063a3d"/><circle cx="50" cy="50" r="8" fill="none" stroke="#2fd4c4" stroke-width="2.4"/><path d="M50 44 L52 50 L50 56 L48 50Z" fill="#b8fff6"/><circle cx="45" cy="21" r="2" fill="#b8fff6"/><circle cx="55" cy="21" r="2" fill="#b8fff6"/>`,
  leviathan:`<path d="M8 52 C24 30 44 20 66 24 C80 27 90 36 92 46 C78 40 70 44 64 52 C46 64 22 62 8 52Z" fill="#063a3d"/><circle cx="78" cy="36" r="3" fill="#b8fff6"/><path d="M30 30 C34 20 42 14 50 12 C46 20 42 26 38 32Z" fill="#2fd4c4"/>`,
  freeze:   `<path d="M50 4 L50 60 M22 18 L78 46 M78 18 L22 46 M50 4 L42 14 M50 4 L58 14 M50 60 L42 50 M50 60 L58 50" stroke="#dffcf8" stroke-width="4" stroke-linecap="round"/>`,
  moonwell: `<path d="M64 6 A26 26 0 1 0 64 54 A20 20 0 1 1 64 6Z" fill="#eafffb"/><ellipse cx="50" cy="58" rx="34" ry="5" fill="#2fd4c4" opacity=".7"/>`,
  cub:      `<circle cx="50" cy="32" r="17" fill="#1d3d0c"/><circle cx="36" cy="18" r="7" fill="#1d3d0c"/><circle cx="64" cy="18" r="7" fill="#1d3d0c"/><circle cx="44" cy="30" r="2.6" fill="#d8ffb0"/><circle cx="56" cy="30" r="2.6" fill="#d8ffb0"/><path d="M46 40 L50 44 L54 40" stroke="#d8ffb0" stroke-width="2.4" fill="none"/><path d="M28 54 L20 44 M72 54 L80 44" stroke="#7ed957" stroke-width="3.4" stroke-linecap="round"/>`,
  warden:   `<path d="M38 64 L40 30 L34 14 L46 22 L50 8 L54 22 L66 14 L60 30 L62 64Z" fill="#1d3d0c"/><circle cx="44" cy="34" r="2.6" fill="#d8ffb0"/><circle cx="56" cy="34" r="2.6" fill="#d8ffb0"/><path d="M42 46 C47 50 53 50 58 46" stroke="#7ed957" stroke-width="3" fill="none"/>`,
  duelist:  `<circle cx="42" cy="20" r="10" fill="#1d3d0c"/><path d="M32 64 C34 42 38 32 44 30 L58 44 L64 38 L50 24 C58 28 66 24 74 14 L78 18 C70 30 60 34 52 32 L66 50 L60 64Z" fill="#1d3d0c"/><circle cx="74" cy="12" r="6" fill="#ff5d7a"/><path d="M74 18 L72 30" stroke="#7ed957" stroke-width="3"/>`,
  treant:   `<path d="M44 64 L46 38 L30 24 L40 22 L34 10 L48 18 L52 4 L56 18 L70 10 L64 22 L74 24 L58 38 L60 64Z" fill="#1d3d0c"/><circle cx="46" cy="34" r="2.8" fill="#ffe9a8"/><circle cx="58" cy="34" r="2.8" fill="#ffe9a8"/><path d="M44 48 C50 52 56 52 60 48" stroke="#7ed957" stroke-width="3" fill="none"/>`,
  overgrowth:`<path d="M50 62 C50 44 50 30 50 16 M50 34 C38 34 28 26 24 12 C38 14 48 22 50 34 M50 26 C62 26 72 18 76 4 C62 6 52 14 50 26" stroke="#b6ff8a" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  seedburst:`<ellipse cx="50" cy="44" rx="13" ry="17" fill="#1d3d0c"/><path d="M50 28 C50 18 44 10 34 6 C36 18 42 26 50 28 M50 28 C50 16 58 8 68 5 C66 17 59 25 50 28" fill="#7ed957"/><circle cx="30" cy="34" r="3" fill="#d8ffb0"/><circle cx="72" cy="38" r="3" fill="#d8ffb0"/><circle cx="62" cy="16" r="2.4" fill="#d8ffb0"/>`,
  fox:      `<path d="M28 52 L36 26 L30 10 L46 20 L62 20 L76 8 L72 28 L78 44 L58 56 L36 58Z" fill="#4a3205"/><path d="M78 44 C90 40 94 28 90 16 C84 28 78 34 70 38Z" fill="#ffd34d"/><circle cx="52" cy="34" r="2.6" fill="#fff3d6"/>`,
  monk:     `<circle cx="50" cy="20" r="11" fill="#4a3205"/><path d="M34 64 C36 42 42 32 50 32 C58 32 64 42 66 64Z" fill="#4a3205"/><circle cx="50" cy="46" r="10" fill="none" stroke="#ffd34d" stroke-width="2.6"/><path d="M50 38 L53 46 L50 54 L47 46Z" fill="#fff3d6"/>`,
  herald:   `<path d="M50 2 L56 24 L80 18 L62 34 L78 50 L56 44 L52 64 L44 44 L22 52 L38 34 L20 20 L44 24Z" fill="#ffd34d"/><circle cx="50" cy="33" r="7" fill="#fff7dd"/>`,
  laststar: `<path d="M50 0 L58 26 L86 26 L64 42 L72 64 L50 50 L28 64 L36 42 L14 26 L42 26Z" fill="#ffd34d"/><circle cx="44" cy="34" r="2.6" fill="#4a3205"/><circle cx="56" cy="34" r="2.6" fill="#4a3205"/><path d="M44 43 C48 46 52 46 56 43" stroke="#4a3205" stroke-width="2.4" fill="none"/>`,
  starfall: `<path d="M70 4 L76 20 L92 22 L80 32 L84 48 L70 38 L56 48 L60 32 L48 22 L64 20Z" fill="#ffd34d"/><path d="M56 30 L18 58 M64 22 L30 52" stroke="#fff3d6" stroke-width="4" stroke-linecap="round"/>`,
  ledger:   `<rect x="28" y="10" width="44" height="48" rx="4" fill="#4a3205"/><rect x="34" y="16" width="32" height="36" rx="2" fill="#fff3d6"/><path d="M40 26 L60 26 M40 34 L60 34 M40 42 L54 42" stroke="#b98a2e" stroke-width="2.6"/><path d="M62 8 L66 16 L74 17 L68 22 L70 30 L62 25 L55 30 L57 22 L51 17 L59 16Z" fill="#ffd34d"/>`,
};
function artSvg(card) {
  const s = SUITS[card.suit];
  return `<svg class="card-art" viewBox="0 0 100 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="g-${card.uid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${s.color}"/><stop offset="1" stop-color="${s.deep}"/>
    </linearGradient></defs>
    <rect width="100" height="64" fill="url(#g-${card.uid})"/>
    <circle cx="82" cy="12" r="16" fill="#ffffff" opacity=".18"/>
    <path d="M0 52 C24 42 40 58 62 50 C80 44 92 50 100 46 L100 64 L0 64Z" fill="#000000" opacity=".22"/>
    ${ART[card.art] || ART.herald}
  </svg>`;
}

// ---- Cards ------------------------------------------------------------------
export function cardHtml(card, { mini = false, cls = "", attrs = "", extraStyle = "" } = {}) {
  const s = SUITS[card.suit];
  const stats = card.type === "creature"
    ? `<span class="stat atk" title="Attack">${effAtk(card)}</span>
       <span class="stat hp ${card.hp < card.maxHp ? "hurt" : ""}" title="Health">${card.hp}</span>`
    : `<span class="spell-tag">${card.effect.toUpperCase()} ${card.amount}</span>`;
  return `<div class="card suit-${card.suit} ${mini ? "mini" : ""} ${cls}" ${attrs}
      style="--suit:${s.color};--deep:${s.deep};--glow:${s.glow};${extraStyle}">
    <span class="cost" title="Energy cost">${card.cost}</span>
    <span class="card-suit">${suitIcon(card.suit, mini ? 15 : 19)}</span>
    <div class="card-name">${esc(card.name)}</div>
    ${artSvg(card)}
    ${card.keyword ? `<div class="keyword">${card.keyword}</div>` : ""}
    <div class="card-text">${esc(card.text)}</div>
    <div class="card-foot">${stats}</div>
    ${card.frozen ? `<div class="frozen-veil">FROZEN</div>` : ""}
  </div>`;
}

function cardBack(cls = "") {
  return `<div class="card-back ${cls}"><span class="back-flame">${suitIcon("ember", 26)}</span><span class="back-wave">${suitIcon("tide", 26)}</span></div>`;
}

// ---- Portraits ---------------------------------------------------------------
function portrait(who) {
  if (who === "player") return `<svg viewBox="0 0 100 100" class="portrait-svg" aria-hidden="true">
    <circle cx="50" cy="50" r="48" fill="#3a1c0d"/><circle cx="50" cy="50" r="44" fill="none" stroke="#ffb03a" stroke-width="2"/>
    <path d="M50 12 C34 26 28 44 30 66 L70 66 C72 44 66 26 50 12Z" fill="#7a2d08"/>
    <circle cx="50" cy="44" r="15" fill="#f2c49b"/>
    <path d="M35 40 C38 28 62 28 65 40 C58 34 42 34 35 40Z" fill="#3a1c0d"/>
    <circle cx="44" cy="45" r="2.2" fill="#2a1503"/><circle cx="56" cy="45" r="2.2" fill="#2a1503"/>
    <path d="M44 55 C48 58 52 58 56 55" stroke="#8a4b21" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M24 92 C30 72 40 66 50 66 C60 66 70 72 76 92Z" fill="#8f2d08"/>
    <path d="M50 70 C46 78 46 84 50 90 C54 84 54 78 50 70Z" fill="#ffd34d"/></svg>`;
  return `<svg viewBox="0 0 100 100" class="portrait-svg" aria-hidden="true">
    <circle cx="50" cy="50" r="48" fill="#04282b"/><circle cx="50" cy="50" r="44" fill="none" stroke="#2fd4c4" stroke-width="2"/>
    <ellipse cx="50" cy="30" rx="30" ry="8" fill="#0a4a4e"/>
    <path d="M34 30 C34 14 66 14 66 30Z" fill="#0d5c60"/>
    <circle cx="50" cy="48" r="16" fill="#9fc9c2"/>
    <circle cx="43" cy="47" r="2.6" fill="#04282b"/><circle cx="57" cy="47" r="2.6" fill="#04282b"/>
    <path d="M38 60 C42 74 58 74 62 60 C56 66 44 66 38 60Z" fill="#d8ece8"/>
    <path d="M22 92 C28 74 38 68 50 68 C62 68 72 74 78 92Z" fill="#075e63"/>
    <circle cx="50" cy="82" r="8" fill="none" stroke="#ffd34d" stroke-width="2.4"/>
    <path d="M50 76 L52 82 L50 88 L48 82Z" fill="#ffd34d"/></svg>`;
}

const INTENT_ICON = {
  summon: `<path d="M12 3 L14 9 L20 9 L15 13 L17 20 L12 16 L7 20 L9 13 L4 9 L10 9Z" fill="#ffd34d"/>`,
  strike: `<path d="M5 19 L16 5 L19 8 L8 20Z M14 3 L21 10 L18 13 L11 6Z" fill="#ff7a2f"/>`,
  mend:   `<path d="M10 4 h4 v6 h6 v4 h-6 v6 h-4 v-6 H4 v-4 h6Z" fill="#7ed957"/>`,
  hex:    `<circle cx="12" cy="12" r="7" fill="none" stroke="#c792ff" stroke-width="2.6"/><path d="M12 5 L14 12 L12 19 L10 12Z" fill="#c792ff"/>`,
  scheme: `<rect x="5" y="4" width="14" height="16" rx="2" fill="none" stroke="#2fd4c4" stroke-width="2.4"/><path d="M8 9 L16 9 M8 13 L14 13" stroke="#2fd4c4" stroke-width="2.2"/>`,
};

// ---- The table -----------------------------------------------------------------
const LANE_NAMES = ["Ember Lane", "Tide Lane", "Thorn Lane"];
const LANE_SUITS = ["ember", "tide", "thorn"];

export function render(state) {
  const root = document.getElementById("stage");
  if (!root) return;
  const p = state.player, e = state.enemy;
  const myTurn = state.phase === "player" && !state.busy && state.screen === "duel";

  // What is currently targetable, given the selection?
  const sel = state.selected;
  let targetPlayerLanes = new Set(), targetEnemyLanes = new Set(), faceTarget = false;
  if (myTurn && sel?.kind === "hand") {
    const card = p.hand[sel.index];
    if (card?.type === "creature") p.lanes.forEach((c, i) => { if (!c) targetPlayerLanes.add(i); });
    else if (card?.effect === "damage") { e.lanes.forEach((c, i) => { if (c) targetEnemyLanes.add(i); }); faceTarget = true; }
    else if (card?.effect === "freeze") e.lanes.forEach((c, i) => { if (c) targetEnemyLanes.add(i); });
    else if (card?.effect === "buff") p.lanes.forEach((c, i) => { if (c) targetPlayerLanes.add(i); });
  }
  if (myTurn && sel?.kind === "creature") {
    const legal = legalAttackTargets(state, "player", sel.lane);
    targetEnemyLanes = new Set(legal.lanes);
    faceTarget = legal.face;
  }

  const energyPips = Array.from({ length: p.maxEnergy }, (_, i) =>
    `<span class="pip ${i < p.energy ? "full" : ""}"></span>`).join("");
  const enemyPips = Array.from({ length: e.maxEnergy }, (_, i) =>
    `<span class="pip foe ${i < e.energy ? "full" : ""}"></span>`).join("");

  const laneHtml = [0, 1, 2].map((lane) => {
    const foeC = e.lanes[lane], myC = p.lanes[lane];
    const foeCls = targetEnemyLanes.has(lane) ? "targetable" : "";
    const myCls = [
      targetPlayerLanes.has(lane) ? "targetable" : "",
      sel?.kind === "creature" && sel.lane === lane ? "selected-lane" : "",
    ].join(" ");
    return `<div class="lane lane-${LANE_SUITS[lane]}">
      <div class="slot foe-slot ${foeCls}" data-action="enemy-lane" data-lane="${lane}" id="foe-lane-${lane}">
        ${foeC ? cardHtml(foeC, { mini: true, cls: foeC.justPlayed ? "played-in" : "" })
               : `<span class="slot-ghost">${suitIcon(LANE_SUITS[lane], 30)}</span>`}
      </div>
      <div class="lane-divider"><span>${LANE_NAMES[lane]}</span></div>
      <div class="slot my-slot ${myCls}" data-action="player-lane" data-lane="${lane}" id="my-lane-${lane}">
        ${myC ? cardHtml(myC, { mini: true, cls: `${myC.justPlayed ? "played-in" : ""} ${myC.ready && myTurn ? "can-attack" : ""}` })
              : `<span class="slot-ghost">${suitIcon(LANE_SUITS[lane], 30)}</span>`}
        ${myC && myC.ready && myTurn ? `<span class="ready-tag">READY</span>` : ""}
      </div>
    </div>`;
  }).join("");

  const handHtml = p.hand.map((card, i) => {
    const afford = myTurn && card.cost <= p.energy;
    const chain = state.combo.suit === card.suit && state.combo.count >= 1;
    return cardHtml(card, {
      cls: `${afford ? "playable" : "unaffordable"} ${sel?.kind === "hand" && sel.index === i ? "selected" : ""}`,
      attrs: `data-action="hand" data-index="${i}"`,
      extraStyle: `--tilt:${(i - (p.hand.length - 1) / 2) * 2.4}deg`,
    }).replace('class="card ', `class="card hand-card ${chain && afford ? "chain-next " : ""}`);
  }).join("");

  const intent = state.intent;
  const logHtml = state.log.slice(-7).map((l) => `<div class="log-line">${esc(l)}</div>`).join("");

  root.innerHTML = `
  <div id="table">
    <header id="topbar">
      <div class="duelist foe ${faceTarget ? "targetable-face" : ""}" id="enemy-face" data-action="enemy-face">
        ${portrait("enemy")}
        <div class="duelist-meta">
          <div class="duelist-name">The Drowned Cartographer</div>
          <div class="life-bar"><span style="width:${Math.max(0, e.life / START_LIFE * 100)}%"></span></div>
          <div class="pips">${enemyPips}<em>${e.energy}/${e.maxEnergy}</em></div>
        </div>
        <div class="life-orb foe-orb" id="enemy-life">${Math.max(0, e.life)}</div>
      </div>
      <div class="foe-hand" title="Opponent hand: ${e.hand.length} cards">
        ${e.hand.map((_, i) => cardBack(`tilt-${i % 3}`)).join("")}
        <span class="foe-hand-count">${e.hand.length}</span>
      </div>
      ${intent ? `<div class="intent" title="${esc(intent.hint)}">
          <svg viewBox="0 0 24 24" class="intent-icon">${INTENT_ICON[intent.icon]}</svg>
          <div><div class="intent-label">INTENT · ${intent.label}</div>
          <div class="intent-hint">${esc(intent.hint)}</div></div>
        </div>` : ""}
    </header>

    <aside id="left-rail">
      <div class="rail-box combo-box ${state.combo.count >= 2 ? "hot" : ""}">
        <div class="rail-title">SUIT CHAIN</div>
        <div class="combo-meter">
          ${[1, 2, 3, 4].map((n) => `<span class="chain-dot ${state.combo.count >= n ? "lit" : ""}" style="--suit:${state.combo.suit ? SUITS[state.combo.suit].color : "#888"}">${n}</span>`).join("")}
        </div>
        <div class="rail-note">${state.combo.count >= 1
          ? `Next ${SUITS[state.combo.suit].name} card: +${state.combo.count} bonus`
          : "Play two of a suit in a row for bonuses"}</div>
      </div>
      <div class="rail-box piles">
        <div class="pile"><div class="pile-stack">${cardBack("small")}</div><span>Deck<br><b>${p.deck.length}</b></span></div>
        <div class="pile"><div class="pile-stack discard-pile">${p.discard.length ? suitIcon(p.discard[p.discard.length - 1].suit, 24) : "—"}</div><span>Discard<br><b>${p.discard.length}</b></span></div>
        <div class="pile"><div class="pile-stack foe-pile">${cardBack("small")}</div><span>Foe deck<br><b>${e.deck.length}</b></span></div>
      </div>
      <div class="rail-box turn-box">
        <div class="rail-title">TURN ${state.turn}</div>
        <div class="rail-note">${state.phase === "player" ? "Your move, Keeper." : state.phase === "ai" ? "The Cartographer stirs…" : "The duel is decided."}</div>
      </div>
    </aside>

    <main id="lanes">${laneHtml}</main>

    <aside id="right-rail">
      <div class="rail-box log-box"><div class="rail-title">DUEL LOG</div><div id="log">${logHtml}</div></div>
      <div class="rail-buttons">
        <button class="small-btn" data-action="help" title="How to play (H)">? Help</button>
        <button class="small-btn" data-action="mute" title="Toggle sound">${state.muted ? "♪̸ Muted" : "♪ Sound"}</button>
        <button class="small-btn" data-action="restart" title="Start a fresh duel">↻ New duel</button>
      </div>
    </aside>

    <section id="bottombar">
      <div class="duelist me" id="player-face">
        ${portrait("player")}
        <div class="duelist-meta">
          <div class="duelist-name">You · Ember Keeper</div>
          <div class="life-bar mine"><span style="width:${Math.max(0, p.life / START_LIFE * 100)}%"></span></div>
          <div class="pips">${energyPips}<em>${p.energy}/${p.maxEnergy} energy</em></div>
        </div>
        <div class="life-orb my-orb" id="player-life">${Math.max(0, p.life)}</div>
      </div>
      <div id="hand">${handHtml}</div>
      <button id="end-turn" data-action="end-turn" ${myTurn ? "" : "disabled"}>
        ${state.phase === "ai" ? "FOE'S TURN" : "END TURN"}<small>Enter</small>
      </button>
    </section>
  </div>
  ${state.screen === "title" ? titleHtml() : ""}
  ${state.screen === "over" ? overHtml(state) : ""}
  ${state.helpOpen ? helpHtml() : ""}`;

  // justPlayed is a one-frame animation flag; clear after paint.
  requestAnimationFrame(() => {
    for (const c of [...p.lanes, ...e.lanes]) if (c) c.justPlayed = false;
  });
}

function titleHtml() {
  const showcase = [
    { uid: 9001, name: "Magma Colossus", suit: "ember", cost: 7, type: "creature", atk: 8, hp: 7, maxHp: 7, keyword: "Surge", text: "Surge. The mountain stands up.", art: "colossus", surgeBonus: 0 },
    { uid: 9002, name: "The Last Star", suit: "star", cost: 8, type: "creature", atk: 9, hp: 9, maxHp: 9, keyword: "Guard", text: "Guard. When it falls, so does the sky.", art: "laststar", surgeBonus: 0 },
    { uid: 9003, name: "Leviathan Calf", suit: "tide", cost: 6, type: "creature", atk: 6, hp: 8, maxHp: 8, keyword: "Guard", text: "Guard. Small, for a leviathan.", art: "leviathan", surgeBonus: 0 },
  ];
  return `<div class="overlay title-overlay">
    <div class="title-cards">${showcase.map((c, i) => cardHtml(c, { cls: `showcase sc-${i}` })).join("")}</div>
    <h1 class="game-logo"><span class="logo-ember">EMBER</span><span class="logo-amp">&amp;</span><span class="logo-tide">TIDE</span></h1>
    <p class="tagline">A lane-card duel against The Drowned Cartographer.<br>
    Chain suits, hold the lanes, read his intent — first to burn 20 life wins.</p>
    <div class="suit-legend">${Object.entries(SUITS).map(([key, s]) =>
      `<span class="legend-chip" style="--suit:${s.color}">${suitIcon(key, 20)} ${s.name}<em>${s.blurb}</em></span>`).join("")}</div>
    <div class="title-buttons">
      <button class="big-btn" data-action="play">▶ &nbsp;DUEL</button>
      <button class="ghost-btn" data-action="help">How to play</button>
    </div>
    <p class="keys-note">Mouse or keys 1–5 select · Enter ends turn · Esc cancels · H help</p>
  </div>`;
}

function overHtml(state) {
  const won = state.winner === "player";
  const s = state.stats;
  return `<div class="overlay over-overlay ${won ? "won" : "lost"}">
    ${won ? "" : `<svg class="cracks" viewBox="0 0 1280 720" preserveAspectRatio="none" aria-hidden="true">
      <path d="M640 0 L600 140 L660 260 L580 420 L640 720 M600 140 L420 200 M660 260 L860 320 M580 420 L380 480 M640 90 L820 60" stroke="#0a0f14" stroke-width="5" fill="none" opacity=".65"/></svg>`}
    <h1 class="over-title">${won ? "VICTORY" : "DEFEAT"}</h1>
    <p class="over-line">${won
      ? "The Cartographer's charts burn. The tide keeps your name."
      : "The tide takes another map. Your embers gutter — for now."}</p>
    <div class="stats-grid">
      <div><b>${s.turns}</b><span>turns</span></div>
      <div><b>${s.damageDealt}</b><span>damage dealt</span></div>
      <div><b>${s.cardsPlayed}</b><span>cards played</span></div>
      <div><b>${s.chains}</b><span>suit chains</span></div>
      <div><b>${Math.max(0, state.player.life)}</b><span>life left</span></div>
    </div>
    <button class="big-btn" data-action="play">↻ &nbsp;PLAY AGAIN</button>
  </div>`;
}

function helpHtml() {
  return `<div class="overlay help-overlay" data-action="close-help">
    <div class="help-card">
      <h2>How to duel</h2>
      <ul>
        <li><b>Goal:</b> reduce The Drowned Cartographer from 20 life to 0 before he does it to you.</li>
        <li><b>Energy:</b> your ember pips grow by 1 each turn (max 8) and refill. Cards cost energy.</li>
        <li><b>Lanes:</b> creatures fight in 3 lanes. A creature blocks its lane — attackers must fight it before hitting the face behind it.</li>
        <li><b>Attack:</b> click a READY creature, then its target. Defenders strike back. Creatures wake the turn after they are played (Swift attacks at once).</li>
        <li><b>Suit chain:</b> play cards of the same suit back-to-back in one turn — each chained creature enters +1/+1, each chained spell gains +1. The meter on the left tracks it.</li>
        <li><b>Intent:</b> the Cartographer's next plan is telegraphed top-right. Freeze a STRIKE, Guard against it, race a MEND.</li>
        <li><b>Keywords:</b> ${Object.entries(KEYWORDS).map(([k, v]) => `<b>${k}</b> — ${v}`).join(" ")}</li>
        <li><b>Keys:</b> 1–5 select a card, Enter confirm / end turn, Esc cancel, H help.</li>
      </ul>
      <button class="big-btn" data-action="close-help">Back to the duel</button>
    </div>
  </div>`;
}
