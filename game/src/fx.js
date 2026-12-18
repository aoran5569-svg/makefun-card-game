// Ember & Tide — juice: damage floaters, screen shake, turn banners and the
// victory ember-fall. Everything is DOM + CSS animation; fx never touches
// game state, it only decorates what combat.js already decided.

const layer = () => document.getElementById("fx-layer");

// A rising number / word anchored to an element's centre.
export function floater(anchorEl, text, cls = "") {
  const host = layer();
  if (!host || !anchorEl) return;
  const app = document.getElementById("app").getBoundingClientRect();
  const r = anchorEl.getBoundingClientRect();
  const scale = app.width / 1280 || 1;
  const el = document.createElement("div");
  el.className = `floater ${cls}`;
  el.textContent = text;
  el.style.left = `${(r.left + r.width / 2 - app.left) / scale}px`;
  el.style.top = `${(r.top + r.height / 3 - app.top) / scale}px`;
  host.appendChild(el);
  setTimeout(() => el.remove(), 1250);
}

export function shake(strength = 1) {
  const app = document.getElementById("stage");
  if (!app) return;
  app.classList.remove("shake", "shake-hard");
  void app.offsetWidth; // restart the animation
  app.classList.add(strength > 1 ? "shake-hard" : "shake");
  setTimeout(() => app.classList.remove("shake", "shake-hard"), 520);
}

// Big centred ribbon: "YOUR TURN", "CHAIN ×3", "THE CARTOGRAPHER STIRS"…
let bannerTimer = null;
export function banner(text, cls = "") {
  const el = document.getElementById("banner");
  if (!el) return;
  el.textContent = text;
  el.className = `show ${cls}`;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { el.className = ""; }, 1400);
}

// Attack lunge: nudge the attacker's card toward its target and back.
export function lunge(cardEl, towardEnemy) {
  if (!cardEl) return;
  cardEl.classList.remove("lunge-up", "lunge-down");
  void cardEl.offsetWidth;
  cardEl.classList.add(towardEnemy ? "lunge-up" : "lunge-down");
  setTimeout(() => cardEl.classList.remove("lunge-up", "lunge-down"), 480);
}

// Victory: a slow rain of embers and tide-sparks in suit colours.
// `still` freezes a deterministic scatter for screenshot poses.
export function emberFall(still = false) {
  const host = layer();
  if (!host) return;
  const colors = ["#ff7a2f", "#ffd34d", "#2fd4c4", "#7ed957", "#fff3d6"];
  for (let i = 0; i < 90; i++) {
    const p = document.createElement("div");
    p.className = "ember-bit";
    const size = 4 + (i % 5) * 2;
    p.style.width = `${size}px`;
    p.style.height = `${size}px`;
    p.style.left = `${(i * 137) % 1280}px`;
    p.style.background = colors[i % colors.length];
    p.style.borderRadius = i % 3 === 0 ? "2px" : "50%";
    if (still) {
      p.style.top = `${(i * 89) % 640}px`;
      p.style.opacity = String(0.45 + (i % 5) * 0.12);
      p.style.transform = `rotate(${(i * 47) % 180}deg)`;
    } else {
      p.style.top = "-16px";
      p.style.animationDuration = `${2.4 + (i % 7) * 0.45}s`;
      p.style.animationDelay = `${(i % 11) * 0.16}s`;
      p.classList.add("falling");
      setTimeout(() => p.remove(), 6500);
    }
    host.appendChild(p);
  }
}

export function clearFx() {
  const host = layer();
  if (host) host.innerHTML = "";
}
