# Ember & Tide

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
![rank](https://make.fun/badge/best-card-game-20261218-0000/aoran5569-svg/makefun-card-game/rank.svg)
![reward](https://make.fun/badge/best-card-game-20261218-0000/aoran5569-svg/makefun-card-game/reward.svg)

A lane-card duel against **The Drowned Cartographer**, played offline in a
desktop browser from static files. No network requests, no image or audio
files — every card face is inline SVG and CSS, every sound is synthesized
with WebAudio.

## The duel

Both duelists start at **20 life** across **3 lanes**. Creatures block their
lane: an attacker must fight the creature in front of it before it can hit
the face behind it. Energy (ember pips) grows by one each turn up to 8, and
you draw a card a turn from a shuffled 30-card deck.

Four suits, four temperaments:

- **Ember** — fast, furious, fragile. Burn spells and Surge attackers.
- **Tide** — freezes, drains, outlasts.
- **Thorn** — Guards the lanes and grows back bigger.
- **Star** — draws fate and strikes from above.

Three systems make sequencing matter more than raw stats:

1. **Suit chains.** Play cards of the same suit back-to-back in one turn and
   each chained creature enters +1/+1, each chained spell gains +1 effect.
   The chain meter on the left tracks your streak — a hand full of one suit
   is a loaded weapon.
2. **Telegraphed intent.** The Cartographer's next plan (SUMMON / STRIKE /
   MEND / HEX / SCHEME) is announced honestly from his hand and board at the
   start of your turn. Freeze the striker, Guard the lane, race the mend.
3. **Keywords.** Guard (must be attacked first), Swift (attacks at once),
   Drain (damage heals your face), Surge (+2 attack the turn it lands).
   Defenders always strike back, so every trade is a real decision.

The Cartographer plays for lethal, removes your Guards, freezes your biggest
attacker, blocks your strongest lane, heals when hurt, and takes favourable
trades — then animates his whole turn step by step so you can follow it.

## How to play

Open `game/index.html` in a desktop browser and press **DUEL**.

- Click a glowing card in your hand, then click a highlighted lane / creature
  / face. Instant spells cast on a second click (or Enter).
- Click a **READY** creature, then its target.
- **End Turn** button (or Enter) hands over to the Cartographer.
- Keys: `1`–`5` select a card, `Enter` confirm / end turn, `Esc` cancel,
  `H` help overlay, `M` mute.

Win and loss screens report turns, damage dealt, cards played, suit chains
and life left, with a Play Again button.

## Layout

```
game/index.html      page shell + all table/card/overlay styling
game/src/cards.js    the 24-card pool, suits, keywords, deck recipe
game/src/state.js    seeded RNG, deck building, turn scaffolding
game/src/combat.js   suit chains, targeting legality, attack resolution
game/src/ai.js       the Cartographer's intent telegraph + decisions
game/src/render.js   DOM rendering, inline-SVG card art and portraits
game/src/fx.js       damage floaters, shake, banners, victory ember-fall
game/src/audio.js    synthesized WebAudio effects, per-suit root notes
game/src/main.js     game flow, input, deterministic screenshot poses
main.ts              hand-in program: copies game/ + screenshots/, writes dossier.json
vendor/              makefun-game.ts, copied unchanged from the kit
screenshots/         real 1280×720 renders of the game's own code
```

Screenshot poses are deterministic: `game/index.html?shot=table|title|victory|defeat&seed=7`.

## License

MIT — see `LICENSE`.
