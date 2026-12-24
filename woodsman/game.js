// Woodsman: chop trees, hunt bears, build homes for more woodsmen, and survive the nights.

// ---------- Settings (tweak these to change how hard the game is) ----------
const WORLD = { w: 2400, h: 1800 };
const DAY_LENGTH = 180; // seconds for one full day + night
const DUSK = 100; // when the sky starts getting dark
const NIGHT_START = 120; // when it's properly night (and cold)
const DAWN = 168; // when the sky starts getting light again
const START_TIME = 20;

const COST = { fire: 5, fuel: 2, home: 15, homeStep: 10 }; // each home costs homeStep more than the last
const FIRE_FUEL = 60; // seconds a new fire burns
const FUEL_PER_ADD = 30; // seconds added by F
const FIRE_MAX_FUEL = 180;
const FIRE_WARM_RADIUS = 130;

const FOOD_DRAIN = 0.5; // per second (100 food lasts a bit longer than one day)
const MEAT_FOOD = 40;
const COLD_DRAIN = 2.5; // warmth lost per second at night outside
const STARVE_DAMAGE = 2; // health lost per second at 0 food
const FREEZE_DAMAGE = 2; // health lost per second at 0 warmth

const PLAYER_SPEED = 170;
const BEAR_HP = 4;
const BEAR_COUNT = 7;
// Bears are bolder at night: they see farther, run faster, hit harder and prowl toward you.
const BEAR_DAY = { sight: 280, speed: 130, damage: 10, cooldown: 1.3 };
const BEAR_NIGHT = { sight: 450, speed: 158, damage: 16, cooldown: 0.9, prowl: 900 };
const BEAR_FIRE_FEAR = 170;
// The King Bear only comes out at night.
const KING = { hp: 12, sight: 700, speed: 150, damage: 25, cooldown: 1.1, fireFear: 90, meat: 10 };

// The golden tree only appears at night.
const GOLD_TREE_HP = 10; // swings to bring it down
const GOLD_COINS = 10;
// Powerups you can buy with diamonds. Each lasts BOOST_DAYS days.
const BOOST_DAYS = 2; // each purchase adds this many days, so buying again stacks up time
const BOOST_MAX_DAYS = 6;

// A dog roams the forest. The game never mentions it: you have to find it yourself.
// A wild dog chases and bites you, but give it meat (E) and it becomes your companion.
const DOG = {
  r: 12, sight: 230, giveUp: 450, wildSpeed: 185, wander: 50,
  bite: 4, biteCd: 1.4, // a wild dog's bite
  follow: 55, runSpeed: 260, // a tame dog stays close behind you
  guardRange: 260, barkCd: [12, 18], scare: 5, // chases off one bear now and then (never the King)
  huntRange: 320, huntBite: 1, huntCd: 1.1, // with the hunting skill it bites bears too
};

// Skills are bought once and last forever.
const SKILLS = [
  { id: "hunt", key: "4", icon: "🐕", name: "Hunting dog", cost: 15, info: "your dog attacks bears with you", needsDog: true },
];

// The pesky raccoon: shows up in the daytime every 2 days (day 1, 3, 5...).
// He sprints faster than you, but tires out, so stay on his tail to catch him.
const RACCOON = {
  every: 2, appear: 30, coins: 7,
  r: 12, notice: 260, calm: 600, wander: 55,
  sprint: 235, tired: 110, // you walk at 170
  drain: 0.3, // stamina used per second of sprinting (full stamina = 3.3s)
  recover: 0.15, // stamina back per second while tired and still being chased
  rested: 0.5, // stamina needed before he can sprint again
};
const SHOP = [
  { id: "speed", key: "1", icon: "👢", name: "Speed boots", cost: 3, info: "2x walking speed" },
  { id: "axe", key: "2", icon: "🪓", name: "Better axe", cost: 3, info: "chops 2x as fast" },
  { id: "armor", key: "3", icon: "🛡️", name: "Armor", cost: 5, info: "bears do half damage" },
];

const TREE_COUNT = 140;
const TREE_REGROW = 120;

const HOME_W = 140;
const HOME_H = 110;
const GOAL_HOMES = 10;
const VILLAGER_SPEED = 115;
const VILLAGER_CHOP = 2.5; // seconds between chops
const VILLAGER_LUMBER = 2; // lumber a woodsman brings back per tree (you get 3)
const VILLAGER_RANGE = 550; // how far from home woodsmen go to find trees
const VILLAGER_SHIRTS = [
  ["#2a6fdb", "#173f80"],
  ["#2a9d8f", "#16574f"],
  ["#e9a03b", "#8a5a14"],
  ["#8e5bd6", "#4d2c80"],
  ["#d6457a", "#7a1f40"],
];

// ---------- Setup ----------
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const dark = document.createElement("canvas");
const dctx = dark.getContext("2d");
let W = 0, H = 0, DPR = 1;

const ui = {
  health: document.getElementById("bar-health"),
  food: document.getElementById("bar-food"),
  warmth: document.getElementById("bar-warmth"),
  lumber: document.getElementById("lumber"),
  meat: document.getElementById("meat"),
  coins: document.getElementById("coins"),
  goal: document.getElementById("goal"),
  shopBtn: document.getElementById("shop-btn"),
  boosts: document.getElementById("boosts"),
  day: document.getElementById("day"),
  homes: document.getElementById("homes"),
  people: document.getElementById("people"),
  crown: document.getElementById("crown"),
  clockIcon: document.getElementById("clock-icon"),
  prompts: document.getElementById("prompts"),
  toast: document.getElementById("toast"),
  overlay: document.getElementById("overlay"),
  panel: document.getElementById("panel"),
};

const rand = (min, max) => min + Math.random() * (max - min);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function resize() {
  DPR = window.devicePixelRatio || 1;
  W = window.innerWidth;
  H = window.innerHeight;
  for (const c of [canvas, dark]) {
    c.width = W * DPR;
    c.height = H * DPR;
  }
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
}
window.addEventListener("resize", resize);
resize();

// Grass texture, drawn once and repeated.
const grass = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#5a9a3c";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = Math.random() < 0.5 ? "#4f8c34" : "#67a846";
    g.fillRect(rand(0, 256), rand(0, 256), 2, rand(4, 8));
  }
  const flowers = ["#fff4b8", "#ffffff", "#f7a8c8"];
  for (let i = 0; i < 6; i++) {
    g.fillStyle = flowers[i % flowers.length];
    g.beginPath();
    g.arc(rand(0, 256), rand(0, 256), 2.5, 0, Math.PI * 2);
    g.fill();
  }
  return ctx.createPattern(c, "repeat");
})();

// ---------- Sound effects ----------
let audio = null;
let noiseBuf = null;
let muted = false;

function getAudio() {
  if (muted) return null;
  if (!audio) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio = new AC();
    noiseBuf = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (audio.state === "suspended") audio.resume();
  return audio;
}

function noise(dur, type, freq, vol, delay = 0) {
  const a = getAudio();
  if (!a) return;
  const t = a.currentTime + delay;
  const src = a.createBufferSource();
  const f = a.createBiquadFilter();
  const g = a.createGain();
  src.buffer = noiseBuf;
  f.type = type;
  f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
  src.stop(t + dur + 0.05);
}

function beep(from, to, dur, type, vol, delay = 0) {
  const a = getAudio();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

const sfx = {
  whoosh: () => noise(0.15, "bandpass", 1400, 0.12),
  chop: () => { noise(0.08, "bandpass", 900, 0.5); beep(180, 90, 0.1, "triangle", 0.4); },
  chopFar: () => { noise(0.06, "bandpass", 900, 0.12); beep(180, 90, 0.08, "triangle", 0.1); },
  timber: () => { noise(0.6, "lowpass", 400, 0.6); beep(90, 40, 0.5, "triangle", 0.5); },
  hit: () => { beep(160, 60, 0.15, "square", 0.2); noise(0.1, "lowpass", 600, 0.4); },
  eat: () => { for (let i = 0; i < 3; i++) noise(0.06, "bandpass", 2500, 0.3, i * 0.13); },
  build: () => { beep(220, 110, 0.12, "triangle", 0.5); beep(220, 110, 0.12, "triangle", 0.5, 0.18); },
  hurt: () => beep(320, 120, 0.25, "sawtooth", 0.15),
  woof: () => { beep(520, 260, 0.09, "square", 0.12); noise(0.08, "bandpass", 700, 0.2); beep(480, 230, 0.1, "square", 0.12, 0.16); noise(0.08, "bandpass", 700, 0.2, 0.16); },
  squeak: () => { beep(1400, 2200, 0.08, "square", 0.08); beep(1600, 2600, 0.08, "square", 0.08, 0.1); },
  cheer: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, f, 0.25, "triangle", 0.3, i * 0.12)),
  growl: (big = false) => {
    const a = getAudio();
    if (!a) return;
    const t = a.currentTime;
    const len = big ? 1.4 : 0.8;
    const o = a.createOscillator();
    const lfo = a.createOscillator();
    const lfoGain = a.createGain();
    const f = a.createBiquadFilter();
    const g = a.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(big ? 60 : 95, t);
    o.frequency.exponentialRampToValueAtTime(big ? 38 : 65, t + len);
    lfo.frequency.value = big ? 16 : 22;
    lfoGain.gain.value = big ? 14 : 18;
    lfo.connect(lfoGain).connect(o.frequency);
    f.type = "lowpass";
    f.frequency.value = big ? 350 : 450;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(big ? 0.6 : 0.35, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(f).connect(g).connect(a.destination);
    o.start(t);
    lfo.start(t);
    o.stop(t + len + 0.05);
    lfo.stop(t + len + 0.05);
  },
};

// ---------- Game state ----------
let state; // "start" | "playing" | "paused" | "shop" | "over"
let player, trees, bears, king, goldTree, raccoon, dog, fires, homes, villagers, floaters, time, day, flags, won, toastTimer;

function newGame(quiet = false) {
  player = {
    x: WORLD.w / 2, y: WORLD.h / 2, r: 14,
    face: { x: 0, y: 1 },
    swing: 0, cooldown: 0, hurt: 0, walk: 0,
    health: 100, food: 80, warmth: 100,
    lumber: 0, meat: 1, coins: 0,
    kingsDefeated: 0,
    boosts: { speed: 0, axe: 0, armor: 0 }, // seconds left
    skills: { hunt: false }, // forever
    moving: false,
    kx: 0, ky: 0,
  };

  trees = [];
  for (let tries = 0; trees.length < TREE_COUNT && tries < 5000; tries++) {
    const t = { x: rand(40, WORLD.w - 40), y: rand(40, WORLD.h - 40) };
    if (dist(t, player) < 180) continue;
    if (trees.some((o) => dist(o, t) < 70)) continue;
    trees.push({ ...t, size: rand(28, 40), hp: 3, alive: true, regrow: 0, shake: 0, hue: rand(-10, 10), claimedBy: null });
  }

  homes = [];
  villagers = [];
  fires = [];
  floaters = [];
  bears = [];
  for (let i = 0; i < BEAR_COUNT; i++) bears.push(spawnBear());
  king = null;
  goldTree = null;
  raccoon = null;
  dog = spawnDog();
  time = START_TIME;
  day = 1;
  flags = {};
  won = false;
  state = "playing";
  if (quiet) return;
  ui.overlay.classList.add("hidden");
  toast("Chop trees 🪓, build homes 🏠 and grow your village!");
}

function farSpot(minFromPlayer) {
  let pos;
  for (let i = 0; i < 80; i++) {
    pos = { x: rand(60, WORLD.w - 60), y: rand(60, WORLD.h - 60) };
    if (dist(pos, player) > minFromPlayer && !insideHome(pos, 120)) break;
  }
  return pos;
}

function spawnBear() {
  return {
    ...farSpot(600), king: false, hp: BEAR_HP, maxHp: BEAR_HP, dead: false, respawn: 0,
    angle: rand(0, Math.PI * 2), speed: 0, mode: "wander", modeT: 0,
    attackCd: 0, hurt: 0, kx: 0, ky: 0, walk: 0,
  };
}

function spawnKing() {
  return {
    ...farSpot(750), king: true, hp: KING.hp, maxHp: KING.hp, dead: false,
    angle: rand(0, Math.PI * 2), speed: 0, mode: "prowl", modeT: 0,
    attackCd: 0, hurt: 0, kx: 0, ky: 0, walk: 0,
  };
}

const axePower = () => (player.boosts.axe > 0 ? 2 : 1);

function spawnGoldTree() {
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < 300; i++) {
      const p = { x: rand(150, WORLD.w - 150), y: rand(150, WORLD.h - 150) };
      const d = dist(p, player);
      if (pass === 0 && (d < 500 || d > 1100)) continue;
      if (d < 300) continue;
      if (trees.some((t) => dist(t, p) < 60) || insideHome(p, 60) || fires.some((f) => dist(f, p) < 80)) continue;
      return { ...p, size: 46, hp: GOLD_TREE_HP, maxHp: GOLD_TREE_HP, alive: true, golden: true,
        regrow: 0, shake: 0, hue: 0, claimedBy: null };
    }
  }
  return null;
}

function spawnDog() {
  return { ...farSpot(700), r: DOG.r, tame: false, mode: "wander", modeT: 0, angle: rand(0, Math.PI * 2),
    walk: 0, biteCd: 0, barkCd: 8, target: null, sit: 0 };
}

const isRaccoonDay = () => (day - 1) % RACCOON.every === 0;

function spawnRaccoon() {
  const pos = farSpot(700);
  return { ...pos, r: RACCOON.r, angle: rand(0, Math.PI * 2), mode: "wander", modeT: 0,
    stamina: 1, walk: 0, tiredT: 0 };
}

function compass(from, to) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const ns = dy < -Math.abs(dx) * 0.4 ? "north" : dy > Math.abs(dx) * 0.4 ? "south" : "";
  const ew = dx > Math.abs(dy) * 0.4 ? "east" : dx < -Math.abs(dy) * 0.4 ? "west" : "";
  return ns + ew || "nearby";
}

const daysLeft = (id) => (player.boosts[id] / DAY_LENGTH).toFixed(1);
const isMaxed = (id) => player.boosts[id] + BOOST_DAYS * DAY_LENGTH > BOOST_MAX_DAYS * DAY_LENGTH + 1;

// Buys a powerup and returns a message for the shop window.
function buy(id) {
  const item = SHOP.find((s) => s.id === id);
  if (isMaxed(id)) return `${item.icon} You already have ${daysLeft(id)} days of ${item.name.toLowerCase()}. ${BOOST_MAX_DAYS} days is the most!`;
  if (player.coins < item.cost) return `${item.icon} You need ${item.cost - player.coins} more 💎 for the ${item.name.toLowerCase()}.`;
  const had = player.boosts[id] > 0;
  player.coins -= item.cost;
  player.boosts[id] += BOOST_DAYS * DAY_LENGTH;
  sfx.cheer();
  return had
    ? `${item.icon} +${BOOST_DAYS} more days! ${daysLeft(id)} days of ${item.name.toLowerCase()} left`
    : `${item.icon} You got the ${item.name.toLowerCase()}! ${item.info} for ${BOOST_DAYS} days`;
}

// ---------- Shop window ----------
let shopMsg = "";
function openShop() {
  if (state !== "playing") return;
  state = "shop";
  keys.clear();
  axeHeld = false;
  shopMsg = "";
  renderShop();
}

function closeShop() {
  if (state === "shop") resume();
}

function renderShop() {
  const cards = SHOP.map((item) => {
    const active = player.boosts[item.id] > 0;
    const maxed = isMaxed(item.id);
    const poor = player.coins < item.cost;
    const label = maxed ? "Full" : poor ? `Need ${item.cost - player.coins} more 💎` : `${active ? `+${BOOST_DAYS} days` : "Buy"} · ${item.cost} 💎`;
    return `
      <div class="shop-card${active ? " active" : ""}">
        <div class="shop-icon">${item.icon}</div>
        <div class="shop-name"><kbd>${item.key}</kbd> ${item.name}</div>
        <div class="shop-info">${item.info}</div>
        <div class="shop-left">${active ? `✅ ${daysLeft(item.id)} days left` : `Lasts ${BOOST_DAYS} days`}</div>
        <button class="shop-buy" data-id="${item.id}"${maxed || poor ? " disabled" : ""}>${label}</button>
      </div>`;
  }).join("");
  const skills = SKILLS.filter(skillAvailable).map((skill) => {
    const owned = player.skills[skill.id];
    const poor = player.coins < skill.cost;
    const label = owned ? "Learned ✅" : poor ? `Need ${skill.cost - player.coins} more 💎` : `Buy · ${skill.cost} 💎`;
    return `
      <div class="shop-card skill${owned ? " active" : ""}">
        <div class="shop-icon">${skill.icon}</div>
        <div class="shop-name"><kbd>${skill.key}</kbd> ${skill.name}</div>
        <div class="shop-info">${skill.info}</div>
        <div class="shop-left">${owned ? "✅ Yours forever" : "Lasts forever"}</div>
        <button class="shop-buy" data-id="${skill.id}"${owned || poor ? " disabled" : ""}>${label}</button>
      </div>`;
  }).join("");
  showPanel(`
    <div class="shop-panel">
      <h1>🛒 Shop</h1>
      <p class="shop-coins">You have <b>${player.coins}</b> 💎</p>
      <h2 class="shop-section">⚡ Powerups <span>last ${BOOST_DAYS} days</span></h2>
      <div class="shop-cards">${cards}</div>
      ${skills ? `<h2 class="shop-section">⭐ Skills <span>last forever</span></h2><div class="shop-cards">${skills}</div>` : ""}
      <p class="shop-msg">${shopMsg || "Get 💎 from the ✨ golden tree at night and the 🦝 raccoon in the day. Buy again to stack more days."}</p>
      <button id="close-shop" class="shop-close">Back to the woods</button>
    </div>
  `);
  document.getElementById("close-shop").onclick = closeShop;
}

function skillAvailable(skill) {
  return !skill.needsDog || (dog && dog.tame);
}

function buySkill(id) {
  const skill = SKILLS.find((s) => s.id === id);
  if (!skillAvailable(skill)) return "";
  if (player.skills[id]) return `${skill.icon} You already know ${skill.name.toLowerCase()}!`;
  if (player.coins < skill.cost) return `${skill.icon} You need ${skill.cost - player.coins} more 💎 for ${skill.name.toLowerCase()}.`;
  player.coins -= skill.cost;
  player.skills[id] = true;
  sfx.cheer();
  sfx.woof();
  return `${skill.icon} Your dog learned to hunt! It will attack bears near you. Forever!`;
}

function shopBuy(id) {
  if (state !== "shop") return;
  const msg = SKILLS.some((s) => s.id === id) ? buySkill(id) : buy(id);
  if (!msg) return;
  shopMsg = msg;
  renderShop();
}

const allBears = () => (king ? [...bears, king] : bears);
const isNight = () => time >= NIGHT_START;
const homeCost = () => COST.home + COST.homeStep * homes.length;

function darkness() {
  if (time < DUSK) return 0;
  if (time < NIGHT_START) return ((time - DUSK) / (NIGHT_START - DUSK)) * 0.82;
  if (time < DAWN) return 0.82;
  return (1 - (time - DAWN) / (DAY_LENGTH - DAWN)) * 0.82;
}

function insideHome(p, margin = 0) {
  return homes.find((h) =>
    p.x > h.x - HOME_W / 2 - margin && p.x < h.x + HOME_W / 2 + margin &&
    p.y > h.y - HOME_H / 2 - margin && p.y < h.y + HOME_H / 2 + margin
  ) || null;
}

function litFireNear(p, radius) {
  return fires.find((f) => f.fuel > 0 && dist(f, p) < radius);
}

function addFloater(x, y, text) {
  floaters.push({ x, y, text, t: 1.2 });
}

function toast(text, seconds = 3) {
  ui.toast.textContent = text;
  ui.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove("show"), seconds * 1000);
}

// ---------- Input ----------
const keys = new Set();

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();

  if (state === "shop") {
    if (k === "escape" || k === "q" || k === "p") closeShop();
    else if ([...SHOP, ...SKILLS].some((s) => s.key === k)) shopBuy([...SHOP, ...SKILLS].find((s) => s.key === k).id);
    return;
  }
  if (state !== "playing") {
    if ((k === "enter" || k === " ") && (state === "start" || state === "over")) newGame();
    else if ((k === "escape" || k === "p") && state === "paused") resume();
    return;
  }

  keys.add(k);
  if (e.repeat) return;
  doAction(k);
});

// Shared by the keyboard, the on-screen buttons and the shop.
function doAction(k) {
  if (state !== "playing") return;
  if (k === " ") swing();
  else if (k === "e") eat();
  else if (k === "b") buildFire();
  else if (k === "f") addFuel();
  else if (k === "h") buildHome();
  else if (k === "q") openShop();
  else if (k === "m") { muted = !muted; toast(muted ? "🔇 Sound off" : "🔊 Sound on", 1.5); }
  else if (k === "escape" || k === "p") pause();
}

// ---------- Touch controls (tablets and phones) ----------
const joy = { id: null, x: 0, y: 0 };
let axeHeld = false;

function enableTouch() {
  document.body.classList.add("touch");
}
if (window.matchMedia && matchMedia("(pointer: coarse)").matches) enableTouch();
window.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") enableTouch(); }, true);

(() => {
  const joyEl = document.getElementById("joystick");
  const knob = document.getElementById("knob");
  const axeBtn = document.getElementById("axe-btn");

  const moveJoy = (e) => {
    const r = joyEl.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2 - 18;
    const d = Math.hypot(dx, dy);
    if (d > max) { dx *= max / d; dy *= max / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const mag = Math.hypot(dx, dy) / max;
    if (mag < 0.15) { joy.x = 0; joy.y = 0; }
    else { joy.x = dx / max; joy.y = dy / max; }
  };
  const endJoy = (e) => {
    if (e.pointerId !== joy.id) return;
    joy.id = null; joy.x = 0; joy.y = 0;
    knob.style.transform = "";
  };
  joyEl.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    joy.id = e.pointerId;
    try { joyEl.setPointerCapture(e.pointerId); } catch (err) { /* not a real pointer */ }
    moveJoy(e);
  });
  joyEl.addEventListener("pointermove", (e) => { if (e.pointerId === joy.id) moveJoy(e); });
  joyEl.addEventListener("pointerup", endJoy);
  joyEl.addEventListener("pointercancel", endJoy);

  axeBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    axeHeld = true;
    doAction(" ");
  });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) {
    axeBtn.addEventListener(ev, () => { axeHeld = false; });
  }

  // Tap an action button or a shop item.
  ui.prompts.addEventListener("pointerdown", (e) => {
    const chip = e.target.closest("[data-key]");
    if (!chip) return;
    e.preventDefault();
    doAction(chip.dataset.key);
  });
  document.getElementById("shop-btn").addEventListener("click", (e) => {
    e.currentTarget.blur();
    if (state === "shop") closeShop();
    else openShop();
  });
  ui.panel.addEventListener("click", (e) => {
    const btn = e.target.closest(".shop-buy");
    if (btn && !btn.disabled) shopBuy(btn.dataset.id);
  });
  document.getElementById("pause-btn").addEventListener("click", (e) => {
    e.currentTarget.blur(); // so Space doesn't press it again
    if (state === "playing") pause();
    else if (state === "paused" || state === "shop") resume();
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // Phone browsers (especially iPhone Safari) ignore "user-scalable=no", so a thumb on the
  // joystick plus a thumb on the axe looks like a pinch, and quick taps look like a double-tap.
  // Block both zoom gestures here.
  const noZoom = { passive: false };
  document.addEventListener("touchstart", (e) => { if (e.touches.length > 1) e.preventDefault(); }, noZoom);
  document.addEventListener("touchmove", (e) => {
    if (e.touches.length > 1 || (e.scale !== undefined && e.scale !== 1)) e.preventDefault();
  }, noZoom);
  for (const ev of ["gesturestart", "gesturechange", "gestureend"]) {
    document.addEventListener(ev, (e) => e.preventDefault(), noZoom);
  }
  let lastTap = 0;
  document.addEventListener("touchend", (e) => {
    const now = Date.now();
    if (now - lastTap < 350 && e.changedTouches.length === 1) {
      e.preventDefault(); // stops double-tap zoom...
      const btn = e.target.closest && e.target.closest("button");
      if (btn && !btn.disabled) btn.click(); // ...but still presses a button tapped quickly twice
    }
    lastTap = now;
  }, noZoom);

  // If the page got zoomed in anyway, snap it back.
  const viewport = document.querySelector('meta[name="viewport"]');
  const unzoom = () => {
    if (!window.visualViewport || window.visualViewport.scale <= 1.01 || !viewport) return;
    const content = viewport.content;
    viewport.content = content.replace("initial-scale=1.0", "initial-scale=1.01");
    setTimeout(() => { viewport.content = content; }, 50);
  };
  if (window.visualViewport) window.visualViewport.addEventListener("resize", unzoom);
  window.addEventListener("orientationchange", unzoom);
})();

window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener("blur", () => { keys.clear(); if (state === "playing") pause(); });

// ---------- Actions ----------
function inFront(range) {
  return { x: player.x + player.face.x * range, y: player.y + player.face.y * range };
}

const bearInFront = () => {
  const target = inFront(32);
  return allBears().find((b) => !b.dead && dist(b, target) < (b.king ? 64 : 42));
};
const treeInFront = () => {
  const target = inFront(32);
  return trees.find((t) => t.alive && dist(t, target) < 34);
};
const hungryNearby = () => villagers.find((v) => v.hungry && v.mode !== "sleep" && dist(v, player) < 60);

function swing() {
  if (player.cooldown > 0) return;
  player.cooldown = 0.35;
  player.swing = 0.25;

  const bear = bearInFront();
  if (bear) {
    bear.hp -= axePower();
    bear.hurt = 0.25;
    const push = bear.king ? 120 : 380;
    bear.kx = player.face.x * push;
    bear.ky = player.face.y * push;
    if (!bear.king) bear.mode = "chase";
    sfx.hit();
    if (bear.hp <= 0) killBear(bear);
    return;
  }

  const tree = treeInFront();
  if (tree) {
    sfx.chop();
    chopTree(tree, 3, axePower());
    return;
  }
  sfx.whoosh();
}

function killBear(bear) {
  bear.dead = true;
  if (bear.king) {
    player.meat += KING.meat;
    addFloater(bear.x, bear.y, `+${KING.meat} 🍖`);
    sfx.cheer();
    king = null;
    player.kingsDefeated++;
    if (!checkWin()) {
      toast(homes.length >= GOAL_HOMES || player.kingsDefeated > 1
        ? "👑 You defeated the King Bear!"
        : `👑 You defeated the King Bear! Now build ${GOAL_HOMES} homes to win`, 3.5);
    }
  } else {
    bear.respawn = 45;
    player.meat += 3;
    addFloater(bear.x, bear.y, "+3 🍖");
    toast("You got meat! Press E to eat 🍖", 2.5);
  }
}

function chopTree(tree, amount = 3, power = 1) {
  tree.hp -= power;
  tree.shake = 0.25;
  if (tree.hp > 0) return;
  if (tree.golden) {
    trees = trees.filter((t) => t !== tree);
    goldTree = null;
    player.coins += GOLD_COINS;
    addFloater(tree.x, tree.y, `+${GOLD_COINS} 💎`);
    sfx.timber();
    sfx.cheer();
    toast(`✨ You got ${GOLD_COINS} diamonds 💎! Open the 🛒 shop to buy a powerup`, 3.5);
    return;
  }
  tree.alive = false;
  tree.claimedBy = null;
  tree.regrow = TREE_REGROW;
  player.lumber += amount;
  addFloater(tree.x, tree.y, `+${amount} 🪵`);
  if (dist(tree, player) < 450) sfx.timber();
}

const wildDogNearby = () => dog && !dog.tame && dist(dog, player) < 80;

function tameDog() {
  if (player.meat <= 0) return toast("🐕 Grrr! The dog looks hungry...", 2);
  player.meat--;
  dog.tame = true;
  dog.mode = "follow";
  addFloater(dog.x, dog.y - 20, "❤️");
  sfx.eat();
  sfx.woof();
  toast("🐕 The dog loves you! Now it's your buddy and will help keep bears away", 4);
}

function eat() {
  if (wildDogNearby()) return tameDog();
  const v = hungryNearby();
  if (v) {
    if (player.meat <= 0) return toast("No meat to share! Hunt a bear 🐻", 2);
    player.meat--;
    v.hungry = false;
    addFloater(v.x, v.y - 20, "Thanks! 😋");
    sfx.eat();
    return;
  }
  if (player.meat <= 0) return toast("No meat! Hunt a bear 🐻", 2);
  if (player.food >= 98) return toast("You're full!", 1.5);
  player.meat--;
  player.food = Math.min(100, player.food + MEAT_FOOD);
  player.health = Math.min(100, player.health + 5);
  addFloater(player.x, player.y - 20, "Yum! 😋");
  sfx.eat();
}

function buildFire() {
  if (player.lumber < COST.fire) return toast(`You need ${COST.fire} 🪵 for a fire`, 2);
  const spot = inFront(36);
  if (trees.some((t) => t.alive && dist(t, spot) < 40)) return toast("Too close to a tree!", 2);
  if (insideHome(spot, 15)) return toast("Not inside a home!", 2);
  if (fires.some((f) => dist(f, spot) < 50)) return toast("There's already a fire here. Press F to add wood", 2);
  player.lumber -= COST.fire;
  fires.push({ x: spot.x, y: spot.y, fuel: FIRE_FUEL });
  sfx.build();
  toast("🔥 Fire built! Stand close to stay warm", 2.5);
}

function addFuel() {
  const fire = fires.find((f) => dist(f, player) < 70);
  if (!fire) return;
  if (player.lumber < COST.fuel) return toast(`You need ${COST.fuel} 🪵 to add wood`, 2);
  if (fire.fuel >= FIRE_MAX_FUEL - 5) return toast("The fire is roaring already!", 1.5);
  player.lumber -= COST.fuel;
  fire.fuel = Math.min(FIRE_MAX_FUEL, fire.fuel + FUEL_PER_ADD);
  addFloater(fire.x, fire.y - 20, "🔥");
  sfx.build();
}

function buildHome() {
  const cost = homeCost();
  if (player.lumber < cost) return toast(`You need ${cost} 🪵 to build a home`, 2);
  const spot = { x: player.x, y: player.y };
  const blocked = trees.some((t) =>
    t.alive && Math.abs(t.x - spot.x) < HOME_W / 2 + 25 && Math.abs(t.y - spot.y) < HOME_H / 2 + 25);
  if (blocked) return toast("Too many trees here. Find a clearing!", 2);
  if (homes.some((h) => Math.abs(h.x - spot.x) < HOME_W + 20 && Math.abs(h.y - spot.y) < HOME_H + 20)) {
    return toast("Too close to another home", 2);
  }
  if (fires.some((f) => Math.abs(f.x - spot.x) < HOME_W / 2 + 25 && Math.abs(f.y - spot.y) < HOME_H / 2 + 25)) {
    return toast("Too close to a fire", 2);
  }
  if (spot.x < HOME_W || spot.x > WORLD.w - HOME_W || spot.y < HOME_H || spot.y > WORLD.h - HOME_H) {
    return toast("Too close to the edge of the forest", 2);
  }
  player.lumber -= cost;
  trees = trees.filter((t) =>
    t.alive || Math.abs(t.x - spot.x) > HOME_W / 2 + 25 || Math.abs(t.y - spot.y) > HOME_H / 2 + 25);
  const home = { ...spot };
  homes.push(home);
  const v = makeVillager(home, villagers.length);
  villagers.push(v);
  sfx.build();
  setTimeout(sfx.build, 350);
  addFloater(v.x, v.y - 24, "Hello! 👋");

  if (checkWin()) return;
  if (homes.length === GOAL_HOMES) {
    toast(`🏠 ${GOAL_HOMES} homes! Now defeat the 👑 King Bear at night to win`, 4);
  } else {
    toast(homes.length === 1
      ? "🏠 Home built! A new woodsman moved in. Bears can't get inside"
      : `🏠 Home ${homes.length} of ${GOAL_HOMES}! Another woodsman moved in`, 3);
  }
}

// You win with GOAL_HOMES homes and at least one King Bear defeated.
function checkWin() {
  if (won || homes.length < GOAL_HOMES || player.kingsDefeated < 1) return false;
  won = true;
  sfx.cheer();
  state = "paused";
  showPanel(`
    <h1>🎉 Your village is complete!</h1>
    <p>You built <b>${homes.length} homes</b> for <b>${villagers.length + 1} woodsmen</b>
      and defeated the 👑 King Bear by Day ${day}.</p>
    <p>Keep playing to make it even bigger!</p>
    <button id="resume">Keep playing</button>
  `);
  document.getElementById("resume").onclick = resume;
  return true;
}

function pause() {
  state = "paused";
  keys.clear();
  axeHeld = false;
  showPanel(`
    <h1>Paused</h1>
    <p>Take a break, woodsman.</p>
    <button id="resume">Keep playing</button>
  `);
  document.getElementById("resume").onclick = resume;
}

function resume() {
  state = "playing";
  ui.overlay.classList.add("hidden");
}

// ---------- Movement ----------
function moveCircle(obj, dx, dy, r, blockHome, ignoreTrees = false) {
  obj.x += dx;
  obj.y += dy;
  if (!ignoreTrees) {
    for (const t of trees) {
      if (!t.alive) continue;
      const d = dist(obj, t);
      const min = r + 14;
      if (d < min && d > 0) {
        obj.x = t.x + ((obj.x - t.x) / d) * min;
        obj.y = t.y + ((obj.y - t.y) / d) * min;
      }
    }
  }
  const h = blockHome && insideHome(obj, r);
  if (h) {
    // Push out the nearest side.
    const left = obj.x - (h.x - HOME_W / 2 - r);
    const right = h.x + HOME_W / 2 + r - obj.x;
    const top = obj.y - (h.y - HOME_H / 2 - r);
    const bottom = h.y + HOME_H / 2 + r - obj.y;
    const m = Math.min(left, right, top, bottom);
    if (m === left) obj.x -= left;
    else if (m === right) obj.x += right;
    else if (m === top) obj.y -= top;
    else obj.y += bottom;
  }
  obj.x = clamp(obj.x, r, WORLD.w - r);
  obj.y = clamp(obj.y, r, WORLD.h - r);
}

// Walks toward a target, sidestepping when stuck on a tree. Returns true on arrival.
function walkTo(v, target, speed, dt, arrive) {
  const dx = target.x - v.x, dy = target.y - v.y;
  const d = Math.hypot(dx, dy);
  if (d < arrive) return true;
  let ax = dx / d, ay = dy / d;
  if (v.sideT > 0) {
    v.sideT -= dt;
    ax = v.side.x;
    ay = v.side.y;
  }
  const bx = v.x, by = v.y;
  moveCircle(v, ax * speed * dt, ay * speed * dt, v.r, false);
  v.face = { x: ax, y: ay };
  v.walk += dt * 10;
  if (Math.hypot(v.x - bx, v.y - by) < speed * dt * 0.3) {
    v.stuckT += dt;
    if (v.stuckT > 0.3) {
      const s = Math.random() < 0.5 ? 1 : -1;
      v.side = { x: -ay * s, y: ax * s };
      v.sideT = 0.5;
      v.stuckT = 0;
    }
  } else {
    v.stuckT = 0;
  }
  return false;
}

// ---------- Villagers ----------
function makeVillager(home, i) {
  return {
    x: home.x, y: home.y + HOME_H / 2 + 16, r: 12, home,
    face: { x: 0, y: 1 }, swing: 0, walk: 0,
    mode: "idle", tree: null, chopT: VILLAGER_CHOP, idleT: 0, wanderTo: null, hideT: 0,
    stuckT: 0, sideT: 0, side: null, hungry: false,
    shirt: VILLAGER_SHIRTS[i % VILLAGER_SHIRTS.length],
  };
}

function releaseTree(v) {
  if (v.tree && v.tree.claimedBy === v) v.tree.claimedBy = null;
  v.tree = null;
}

function updateVillager(v, dt) {
  v.swing = Math.max(0, v.swing - dt);
  const bedtime = time >= DUSK - 8 || time < 3;

  if (v.mode === "sleep") {
    if (!bedtime) {
      v.mode = "idle";
      v.x = v.home.x;
      v.y = v.home.y + HOME_H / 2 + 16;
    }
    return;
  }

  if (v.mode === "hide") {
    v.hideT -= dt;
    if (v.hideT > 0 && !bedtime) return;
    v.mode = "idle";
  }

  const bear = allBears().find((b) => !b.dead && dist(b, v) < 220);
  if (bedtime || bear) {
    releaseTree(v);
    const running = !!bear;
    v.mode = bedtime ? "toBed" : "flee";
    if (walkTo(v, v.home, running ? VILLAGER_SPEED * 1.5 : VILLAGER_SPEED, dt, 12)) {
      if (bedtime) v.mode = "sleep";
      else { v.mode = "hide"; v.hideT = 5; }
    }
    if (running && !v.yelled) { v.yelled = true; addFloater(v.x, v.y - 24, "Bear! 😱"); }
    return;
  }
  v.yelled = false;

  if (v.hungry) {
    idleWander(v, dt);
    return;
  }

  if (!v.tree || !v.tree.alive) {
    releaseTree(v);
    let best = null, bestD = Infinity;
    for (const t of trees) {
      if (!t.alive || t.claimedBy || t.golden) continue;
      if (dist(t, v.home) > VILLAGER_RANGE) continue;
      const d = dist(t, v);
      if (d < bestD) { best = t; bestD = d; }
    }
    if (best) { v.tree = best; best.claimedBy = v; }
  }

  if (!v.tree) {
    idleWander(v, dt);
    return;
  }

  v.mode = "work";
  if (walkTo(v, v.tree, VILLAGER_SPEED, dt, v.r + 20)) {
    const d = dist(v.tree, v) || 1;
    v.face = { x: (v.tree.x - v.x) / d, y: (v.tree.y - v.y) / d };
    v.chopT -= dt;
    if (v.chopT <= 0) {
      v.chopT = VILLAGER_CHOP;
      v.swing = 0.25;
      if (dist(v, player) < 450) sfx.chopFar();
      chopTree(v.tree, VILLAGER_LUMBER);
    }
  }
}

function idleWander(v, dt) {
  v.mode = "idle";
  v.idleT -= dt;
  if (v.idleT <= 0 || !v.wanderTo) {
    v.idleT = rand(2, 4);
    v.wanderTo = { x: v.home.x + rand(-90, 90), y: v.home.y + HOME_H / 2 + rand(20, 80) };
  }
  walkTo(v, v.wanderTo, VILLAGER_SPEED * 0.5, dt, 6);
}

// ---------- Update ----------
function update(dt) {
  const before = time;
  time += dt;
  if (time >= DAY_LENGTH) {
    time -= DAY_LENGTH;
    day++;
    flags = {};
    morning();
  }
  if (before < RACCOON.appear && time >= RACCOON.appear && isRaccoonDay()) {
    raccoon = spawnRaccoon();
    toast(`🦝 A pesky raccoon is hiding somewhere to the ${compass(player, raccoon)}! Catch him for ${RACCOON.coins} 💎`, 4.5);
  }
  if (before < DUSK && time >= DUSK && raccoon) {
    raccoon = null;
    toast(`🌅 Sunset! 🦝 The raccoon scampered off. He'll be back in ${RACCOON.every} days`, 3.5);
  } else if (before < DUSK && time >= DUSK) {
    toast(villagers.length ? "🌅 Sunset! Your woodsmen are heading home. Build a fire!" : "🌅 The sun is setting. Build a fire!");
  }
  if (before < NIGHT_START && time >= NIGHT_START) {
    king = spawnKing();
    goldTree = spawnGoldTree();
    if (goldTree) trees.push(goldTree);
    toast("🌙 Night! 👑 The King Bear is awake, and ✨ a golden tree appeared!", 4.5);
    sfx.growl(true);
  }
  if (before < DAWN && time >= DAWN) {
    const msgs = [];
    if (king) { king = null; msgs.push("👑 The King Bear went back to his cave"); }
    if (goldTree) {
      trees = trees.filter((t) => t !== goldTree);
      goldTree = null;
      msgs.push("✨ the golden tree vanished");
    }
    if (msgs.length) toast(msgs.join(" and "), 3);
  }

  for (const id in player.boosts) {
    const before = player.boosts[id];
    player.boosts[id] = Math.max(0, before - dt);
    if (before > 0 && player.boosts[id] === 0) {
      const item = SHOP.find((s) => s.id === id);
      toast(`${item.icon} Your ${item.name.toLowerCase()} wore out`, 2.5);
    }
  }

  // Player movement
  let mx = 0, my = 0;
  if (keys.has("arrowleft") || keys.has("a")) mx--;
  if (keys.has("arrowright") || keys.has("d")) mx++;
  if (keys.has("arrowup") || keys.has("w")) my--;
  if (keys.has("arrowdown") || keys.has("s")) my++;
  if (!mx && !my && (joy.x || joy.y)) { mx = joy.x; my = joy.y; }
  let vx = 0, vy = 0;
  player.moving = !!(mx || my);
  if (mx || my) {
    const len = Math.hypot(mx, my);
    const amount = Math.min(1, len); // a small joystick tilt walks slowly
    player.face = { x: mx / len, y: my / len };
    player.walk += dt * 10 * amount;
    const speed = PLAYER_SPEED * (player.food <= 0 ? 0.7 : 1) * (player.boosts.speed > 0 ? 2 : 1) * amount;
    vx = player.face.x * speed;
    vy = player.face.y * speed;
  }
  if (axeHeld) swing();
  moveCircle(player, (vx + player.kx) * dt, (vy + player.ky) * dt, player.r, false);
  player.kx *= 0.85;
  player.ky *= 0.85;
  player.cooldown -= dt;
  player.swing = Math.max(0, player.swing - dt);
  player.hurt = Math.max(0, player.hurt - dt);

  // Survival
  const fire = litFireNear(player, FIRE_WARM_RADIUS);
  const sheltered = !!insideHome(player);
  if (fire) player.warmth += 10 * dt;
  else if (sheltered) player.warmth += 5 * dt;
  else if (isNight()) player.warmth -= COLD_DRAIN * dt;
  else player.warmth += 2 * dt;
  player.warmth = clamp(player.warmth, 0, 100);

  player.food = clamp(player.food - FOOD_DRAIN * dt, 0, 100);

  if (player.food <= 0) {
    player.health -= STARVE_DAMAGE * dt;
    if (!flags.starving) { flags.starving = true; toast("😫 You're starving! Eat some meat (E)"); }
  }
  if (player.warmth <= 0) {
    player.health -= FREEZE_DAMAGE * dt;
    if (!flags.freezing) { flags.freezing = true; toast("🥶 You're freezing! Get to a fire or a home"); }
  }
  if (player.food > 40 && player.warmth > 40) player.health += 0.6 * dt;
  player.health = clamp(player.health, 0, 100);

  // Trees
  for (const t of trees) {
    t.shake = Math.max(0, t.shake - dt);
    if (!t.alive) {
      t.regrow -= dt;
      const blocked = dist(t, player) < 90 ||
        allBears().some((b) => !b.dead && dist(b, t) < 60) ||
        villagers.some((v) => dist(v, t) < 50) ||
        insideHome(t, 30);
      if (t.regrow <= 0 && !blocked) {
        t.alive = true;
        t.hp = 3;
      }
    }
  }

  for (const f of fires) f.fuel = Math.max(0, f.fuel - dt);
  for (const v of villagers) updateVillager(v, dt);
  for (const b of bears) updateBear(b, dt, sheltered);
  if (king) updateBear(king, dt, sheltered);
  if (raccoon) updateRaccoon(raccoon, dt);
  if (dog) updateDog(dog, dt, sheltered);

  for (const f of floaters) { f.t -= dt; f.y -= 30 * dt; }
  floaters = floaters.filter((f) => f.t > 0);

  if (player.health <= 0) gameOver();
}

// Every morning each woodsman eats 1 meat. Hungry woodsmen won't work.
function morning() {
  let hungry = 0;
  for (const v of villagers) {
    if (player.meat > 0) { player.meat--; v.hungry = false; }
    else { v.hungry = true; hungry++; }
  }
  let msg = `☀️ Good morning! Day ${day}`;
  if (villagers.length && hungry) msg += ` · ${hungry} hungry woodsm${hungry > 1 ? "en" : "an"} won't work 😢`;
  else if (villagers.length) msg += " · Your woodsmen ate breakfast 🍖";
  toast(msg, 4);
}

function updateDog(g, dt, playerSafe) {
  g.biteCd -= dt;
  g.barkCd -= dt;
  const d = dist(g, player);
  let speed = 0, goal = null, ignoreTrees = false;

  if (!g.tame) {
    if (g.mode !== "chase" && d < DOG.sight && !playerSafe) {
      g.mode = "chase";
      addFloater(g.x, g.y - 20, "Grrr!");
      sfx.woof();
    } else if (g.mode === "chase" && (d > DOG.giveUp || playerSafe)) {
      g.mode = "wander";
    }
    if (g.mode === "chase") {
      goal = player;
      speed = d > player.r + g.r + 8 ? DOG.wildSpeed : 0;
      if (d < player.r + g.r + 14 && g.biteCd <= 0) {
        g.biteCd = DOG.biteCd;
        const damage = Math.round(DOG.bite * (player.boosts.armor > 0 ? 0.5 : 1));
        player.health -= damage;
        player.hurt = 0.3;
        addFloater(player.x, player.y - 20, `-${damage} ❤️ 🐕`);
        sfx.hurt();
        sfx.woof();
      }
    } else {
      g.modeT -= dt;
      if (g.modeT <= 0) { g.angle = rand(0, Math.PI * 2); g.modeT = rand(1.5, 4); g.sit = Math.random() < 0.35 ? 1 : 0; }
      speed = g.sit ? 0 : DOG.wander;
    }
  } else {
    const bearsNear = bears.filter((b) => !b.dead && !(b.scared > 0) && dist(b, player) < DOG.huntRange);
    if (g.target && (g.target.dead || dist(g.target, player) > DOG.huntRange + 120 ||
        (g.mode === "guard" && g.target.scared > 0))) g.target = null;

    if (!g.target && player.skills.hunt && bearsNear.length) {
      g.target = bearsNear.sort((a, b) => dist(a, player) - dist(b, player))[0];
      g.mode = "hunt";
      sfx.woof();
    } else if (!g.target && g.barkCd <= 0) {
      const threat = bearsNear.find((b) => b.mode === "chase" && dist(b, player) < DOG.guardRange);
      if (threat) { g.target = threat; g.mode = "guard"; }
    }

    if (g.target) {
      const td = dist(g, g.target);
      goal = g.target;
      speed = td > 34 ? DOG.runSpeed : 0;
      ignoreTrees = true;
      if (g.mode === "guard" && td < 90) {
        // WOOF! The bear runs off for a bit.
        g.target.scared = DOG.scare;
        g.barkCd = rand(...DOG.barkCd);
        addFloater(g.x, g.y - 22, "WOOF!");
        sfx.woof();
        g.target = null;
      } else if (g.mode === "hunt" && td < 40 && g.biteCd <= 0) {
        const b = g.target;
        g.biteCd = DOG.huntCd;
        b.hp -= DOG.huntBite;
        b.hurt = 0.25;
        const len = td || 1;
        b.kx = ((b.x - g.x) / len) * 200;
        b.ky = ((b.y - g.y) / len) * 200;
        sfx.hit();
        sfx.woof();
        if (b.hp <= 0) { killBear(b); g.target = null; }
      }
    } else {
      g.mode = "follow";
      const spot = { x: player.x - player.face.x * DOG.follow, y: player.y - player.face.y * DOG.follow };
      const sd = dist(g, spot);
      if (sd > 20) { goal = spot; speed = Math.min(DOG.runSpeed, sd * 4); }
      ignoreTrees = true;
    }
  }

  if (goal && speed > 0) g.angle = Math.atan2(goal.y - g.y, goal.x - g.x);
  else if (!goal && g.tame) g.angle = Math.atan2(player.y - g.y, player.x - g.x);
  if (speed > 0) g.walk += dt * speed * 0.07;
  const ox = g.x, oy = g.y;
  moveCircle(g, Math.cos(g.angle) * speed * dt, Math.sin(g.angle) * speed * dt, g.r, !g.tame, ignoreTrees);
  if (!g.tame && g.mode === "wander" && speed > 0 && Math.hypot(g.x - ox, g.y - oy) < speed * dt * 0.3) g.modeT = 0;
  g.moving = speed > 0;
}

function updateRaccoon(r, dt) {
  const d = dist(r, player);
  if (d < player.r + r.r + 6) {
    raccoon = null;
    player.coins += RACCOON.coins;
    addFloater(r.x, r.y - 10, `+${RACCOON.coins} 💎`);
    sfx.cheer();
    toast(`🦝 Gotcha! The raccoon gave you ${RACCOON.coins} diamonds 💎. Spend them in the shop!`, 3.5);
    return;
  }

  if (r.mode === "wander" && d < RACCOON.notice) {
    r.mode = r.stamina >= RACCOON.rested ? "sprint" : "tired";
    sfx.squeak();
  } else if (r.mode !== "wander" && d > RACCOON.calm) {
    r.mode = "wander"; // lost you, so he relaxes
  }

  let speed;
  if (r.mode === "wander") {
    r.stamina = Math.min(1, r.stamina + RACCOON.recover * 2 * dt);
    r.modeT -= dt;
    if (r.modeT <= 0) { r.angle = rand(0, Math.PI * 2); r.modeT = rand(1.5, 3.5); }
    speed = RACCOON.wander;
  } else {
    // Run away from the player, steering off the edges of the world.
    let ax = (r.x - player.x) / (d || 1), ay = (r.y - player.y) / (d || 1);
    const edge = 160;
    if (r.x < edge) ax += (edge - r.x) / edge * 1.5;
    if (r.x > WORLD.w - edge) ax -= (r.x - (WORLD.w - edge)) / edge * 1.5;
    if (r.y < edge) ay += (edge - r.y) / edge * 1.5;
    if (r.y > WORLD.h - edge) ay -= (r.y - (WORLD.h - edge)) / edge * 1.5;
    const want = Math.atan2(ay, ax);
    let diff = Math.atan2(Math.sin(want - r.angle), Math.cos(want - r.angle));
    r.angle += clamp(diff, -8 * dt, 8 * dt);

    if (r.mode === "sprint") {
      r.stamina -= RACCOON.drain * dt;
      speed = RACCOON.sprint;
      if (r.stamina <= 0) { r.stamina = 0; r.mode = "tired"; }
    } else {
      r.stamina += RACCOON.recover * dt;
      speed = RACCOON.tired;
      if (r.stamina >= RACCOON.rested) r.mode = "sprint";
    }
  }
  r.walk += dt * speed * 0.08;
  const ox = r.x, oy = r.y;
  moveCircle(r, Math.cos(r.angle) * speed * dt, Math.sin(r.angle) * speed * dt, r.r, true);
  // Stuck against a wall or a tree while wandering? Pick a new way.
  if (r.mode === "wander" && Math.hypot(r.x - ox, r.y - oy) < speed * dt * 0.3) r.modeT = 0;
}

function updateBear(b, dt, playerSafe) {
  if (b.dead) {
    b.respawn -= dt;
    if (b.respawn <= 0) Object.assign(b, spawnBear());
    return;
  }
  const night = isNight();
  const P = b.king ? KING : night ? BEAR_NIGHT : BEAR_DAY;
  b.hurt = Math.max(0, b.hurt - dt);
  b.attackCd -= dt;
  b.modeT -= dt;

  const d = dist(b, player);
  const scaryFire = litFireNear(b, b.king ? KING.fireFear : BEAR_FIRE_FEAR);

  b.scared = Math.max(0, (b.scared || 0) - dt);

  if (b.scared > 0) {
    // Chased off by your dog
    b.mode = "flee";
    b.angle = Math.atan2(b.y - player.y, b.x - player.x);
    b.speed = 150;
  } else if (scaryFire) {
    b.mode = "flee";
    b.angle = Math.atan2(b.y - scaryFire.y, b.x - scaryFire.x);
    b.speed = 110;
  } else if (!playerSafe && d < P.sight) {
    if (b.mode !== "chase") sfx.growl(b.king);
    b.mode = "chase";
    b.angle = Math.atan2(player.y - b.y, player.x - b.x);
    b.speed = P.speed;
  } else if (!playerSafe && (b.king || (night && d < BEAR_NIGHT.prowl))) {
    // Prowling: slowly hunting toward you, weaving a little.
    if (b.mode !== "prowl" || b.modeT <= 0) {
      b.mode = "prowl";
      b.modeT = rand(1, 2);
      b.angle = Math.atan2(player.y - b.y, player.x - b.x) + rand(-0.6, 0.6);
    }
    b.speed = b.king ? 95 : 75;
  } else if (b.mode !== "wander" || b.modeT <= 0) {
    b.mode = "wander";
    b.modeT = rand(2, 4);
    b.angle = rand(0, Math.PI * 2);
    b.speed = Math.random() < 0.3 ? 0 : 45;
  }

  const before = { x: b.x, y: b.y };
  const stagger = b.hurt > 0 ? 0.2 : 1;
  moveCircle(b,
    Math.cos(b.angle) * b.speed * stagger * dt + b.kx * dt,
    Math.sin(b.angle) * b.speed * stagger * dt + b.ky * dt,
    b.king ? 40 : 22, true, b.king);
  b.kx *= 0.85;
  b.ky *= 0.85;
  if (b.mode === "wander" && Math.hypot(b.x - before.x, b.y - before.y) < b.speed * dt * 0.3) b.modeT = 0;
  if (b.speed > 0) b.walk += dt * (b.king ? 6 : 8);

  const reach = b.king ? 58 : 30;
  if (b.mode === "chase" && !playerSafe && d < player.r + reach && b.attackCd <= 0) {
    b.attackCd = P.cooldown;
    const damage = Math.round(P.damage * (player.boosts.armor > 0 ? 0.5 : 1));
    player.health -= damage;
    player.hurt = 0.35;
    const len = d || 1;
    const push = b.king ? 500 : 350;
    player.kx = ((player.x - b.x) / len) * push;
    player.ky = ((player.y - b.y) / len) * push;
    addFloater(player.x, player.y - 20, `-${damage} ❤️${player.boosts.armor > 0 ? "🛡️" : ""}`);
    sfx.hurt();
    sfx.growl(b.king);
  }
}

function gameOver() {
  state = "over";
  const best = Math.max(day, Number(localStorage.getItem("woodsman-best") || 0));
  localStorage.setItem("woodsman-best", best);
  const reason = player.warmth <= 0 ? "You froze in the cold night 🥶" :
    player.food <= 0 ? "You ran out of food 😫" : "The bears got you 🐻";
  showPanel(`
    <h1>Game over</h1>
    <p>${reason}</p>
    <p style="font-size:1.3rem">You made it to <b>Day ${day}</b><br>
      Your village: <b>${homes.length} 🏠</b> and <b>${villagers.length + 1} 👥</b></p>
    <p>Best: Day ${best}</p>
    <button id="again">Play again</button>
  `);
  document.getElementById("again").onclick = () => newGame();
}

function showPanel(html) {
  ui.panel.innerHTML = html;
  ui.overlay.classList.remove("hidden");
}

// ---------- Drawing ----------
function drawGoldTree(t, now) {
  const sx = t.shake > 0 ? Math.sin(t.shake * 60) * 4 : 0;
  ctx.save();
  ctx.translate(t.x + sx, t.y);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(6, 8, t.size, t.size * 0.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#b8860b";
  ctx.beginPath(); ctx.arc(0, 0, t.size, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e6b422";
  ctx.beginPath(); ctx.arc(-5, -5, t.size * 0.72, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffe066";
  ctx.beginPath(); ctx.arc(-10, -11, t.size * 0.38, 0, Math.PI * 2); ctx.fill();
  // Sparkles
  ctx.fillStyle = "#fff";
  for (let i = 0; i < 5; i++) {
    const a = now * 0.8 + (i / 5) * Math.PI * 2;
    const r = t.size * (0.5 + 0.35 * Math.sin(now * 2 + i));
    const s = 2 + 2 * Math.abs(Math.sin(now * 3 + i * 1.7));
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    ctx.beginPath();
    ctx.moveTo(px, py - s * 2); ctx.lineTo(px + s * 0.5, py); ctx.lineTo(px, py + s * 2); ctx.lineTo(px - s * 0.5, py);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px - s * 2, py); ctx.lineTo(px, py + s * 0.5); ctx.lineTo(px + s * 2, py); ctx.lineTo(px, py - s * 0.5);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  if (t.hp < t.maxHp) {
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(t.x - 40, t.y - t.size - 16, 80, 7);
    ctx.fillStyle = "#ffd23f";
    ctx.fillRect(t.x - 40, t.y - t.size - 16, 80 * (t.hp / t.maxHp), 7);
  }
}

function drawTree(t, now) {
  if (t.golden) return drawGoldTree(t, now);
  const under = dist(t, player) < t.size;
  const sx = t.shake > 0 ? Math.sin(t.shake * 60) * 3 : 0;
  ctx.save();
  ctx.translate(t.x + sx, t.y);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.ellipse(6, 8, t.size, t.size * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = under ? 0.55 : 1;
  ctx.fillStyle = `hsl(${125 + t.hue}, 45%, 24%)`;
  ctx.beginPath(); ctx.arc(0, 0, t.size, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `hsl(${120 + t.hue}, 45%, 32%)`;
  ctx.beginPath(); ctx.arc(-4, -4, t.size * 0.72, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `hsl(${115 + t.hue}, 50%, 42%)`;
  ctx.beginPath(); ctx.arc(-8, -9, t.size * 0.38, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawStump(t) {
  ctx.fillStyle = "#6b4226";
  ctx.beginPath(); ctx.arc(t.x, t.y, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#c69c6d";
  ctx.beginPath(); ctx.arc(t.x, t.y, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#a07850";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(t.x, t.y, 5, 0, Math.PI * 2); ctx.stroke();
}

function drawFire(f, now) {
  ctx.save();
  ctx.translate(f.x, f.y);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.fillStyle = i % 2 ? "#8d8d8d" : "#a8a8a8";
    ctx.beginPath(); ctx.arc(Math.cos(a) * 18, Math.sin(a) * 18, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = f.fuel > 0 ? "#5b3a1e" : "#3a3a3a";
  ctx.save(); ctx.rotate(0.6); ctx.fillRect(-14, -4, 28, 8); ctx.restore();
  ctx.save(); ctx.rotate(-0.6); ctx.fillRect(-14, -4, 28, 8); ctx.restore();
  if (f.fuel > 0) {
    const size = 0.6 + Math.min(1, f.fuel / 60) * 0.5;
    const flick = (k) => 1 + Math.sin(now * 12 + k) * 0.15;
    ctx.fillStyle = "#e85d04";
    ctx.beginPath(); ctx.arc(0, 0, 14 * size * flick(0), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#faa307";
    ctx.beginPath(); ctx.arc(1, -2, 9 * size * flick(2), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffe066";
    ctx.beginPath(); ctx.arc(0, -3, 5 * size * flick(4), 0, Math.PI * 2); ctx.fill();
  }
  if (dist(f, player) < 120) {
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(-22, 28, 44, 6);
    ctx.fillStyle = "#ffb703";
    ctx.fillRect(-22, 28, 44 * (f.fuel / FIRE_MAX_FUEL), 6);
  }
  ctx.restore();
}

function drawHomeFloor(h) {
  const x = h.x - HOME_W / 2, y = h.y - HOME_H / 2;
  ctx.fillStyle = "#c69c6d";
  ctx.fillRect(x, y, HOME_W, HOME_H);
  ctx.strokeStyle = "#a9805a";
  ctx.lineWidth = 2;
  for (let py = y + 14; py < y + HOME_H; py += 14) {
    ctx.beginPath(); ctx.moveTo(x, py); ctx.lineTo(x + HOME_W, py); ctx.stroke();
  }
  ctx.strokeStyle = "#5b3a1e";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(h.x - 18, y + HOME_H);
  ctx.lineTo(x, y + HOME_H);
  ctx.lineTo(x, y);
  ctx.lineTo(x + HOME_W, y);
  ctx.lineTo(x + HOME_W, y + HOME_H);
  ctx.lineTo(h.x + 18, y + HOME_H);
  ctx.stroke();
  // Two cozy beds
  ctx.fillStyle = "#e63946";
  ctx.fillRect(x + 12, y + 12, 34, 50);
  ctx.fillStyle = "#2a6fdb";
  ctx.fillRect(x + HOME_W - 46, y + 12, 34, 50);
  ctx.fillStyle = "#fff";
  ctx.fillRect(x + 15, y + 15, 28, 12);
  ctx.fillRect(x + HOME_W - 43, y + 15, 28, 12);
}

function drawHomeRoof(h, inside, now) {
  const o = 10;
  const x = h.x - HOME_W / 2 - o, y = h.y - HOME_H / 2 - o;
  const w = HOME_W + o * 2, hh = HOME_H + o * 2;
  ctx.save();
  ctx.globalAlpha = inside ? 0.2 : 1;
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.fillRect(x + 8, y + 10, w, hh);
  ctx.fillStyle = "#8b4513";
  ctx.fillRect(x, y, w, hh / 2);
  ctx.fillStyle = "#7a3b10";
  ctx.fillRect(x, y + hh / 2, w, hh / 2);
  ctx.strokeStyle = "#5e2c0b";
  ctx.lineWidth = 2;
  for (let py = y + 12; py < y + hh; py += 12) {
    ctx.beginPath(); ctx.moveTo(x, py); ctx.lineTo(x + w, py); ctx.stroke();
  }
  ctx.strokeStyle = "#4a2208";
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x, y + hh / 2); ctx.lineTo(x + w, y + hh / 2); ctx.stroke();
  ctx.fillStyle = "#777";
  ctx.fillRect(x + w - 40, y + 12, 18, 18);
  ctx.fillStyle = "#444";
  ctx.fillRect(x + w - 37, y + 15, 12, 12);
  // Chimney smoke at night when someone is home
  if (isNight() && !inside) {
    ctx.fillStyle = "rgba(200,200,200,0.5)";
    for (let i = 0; i < 3; i++) {
      const p = (now * 0.6 + i / 3) % 1;
      ctx.beginPath();
      ctx.arc(x + w - 31 + Math.sin(now + i) * 4, y + 12 - p * 40, 4 + p * 6, 0, Math.PI * 2);
      ctx.globalAlpha = (1 - p) * 0.6;
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawWoodsman(p, now, shirt = ["#c0392b", "#7b1e16"], scale = 1.3) {
  const angle = Math.atan2(p.face.y, p.face.x);
  const boosts = p.boosts || {};
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(scale, scale);

  // Speed lines behind you with the speed boots on
  if (boosts.speed > 0 && p.moving) {
    ctx.save();
    ctx.rotate(angle);
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    for (const [oy, len] of [[-8, 14], [0, 20], [8, 14]]) {
      const wob = Math.sin(now * 30 + oy) * 3;
      ctx.beginPath(); ctx.moveTo(-16 + wob, oy); ctx.lineTo(-16 - len + wob, oy); ctx.stroke();
    }
    ctx.restore();
  }
  if (p.hurt > 0 && Math.floor(now * 20) % 2) ctx.globalAlpha = 0.5;

  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(3, 5, 16, 14, 0, 0, Math.PI * 2); ctx.fill();

  ctx.rotate(angle);

  // Axe
  let axeAngle = 0.5;
  if (p.swing > 0) axeAngle = 1.5 - (1 - p.swing / 0.25) * 2.4;
  ctx.save();
  ctx.translate(2, 11);
  ctx.rotate(-axeAngle);
  ctx.strokeStyle = "#8b5a2b";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(24, 0); ctx.stroke();
  ctx.fillStyle = boosts.axe > 0 ? "#ffd23f" : "#cfd8dc";
  ctx.strokeStyle = boosts.axe > 0 ? "#b8860b" : "#607d8b";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, -2); ctx.lineTo(28, -9); ctx.lineTo(30, 4); ctx.lineTo(18, 3);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();

  // Body (plaid shirt)
  ctx.fillStyle = shirt[0];
  ctx.beginPath(); ctx.ellipse(0, 0, 10, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = shirt[1];
  ctx.lineWidth = 2;
  for (const yy of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(-9, yy); ctx.lineTo(9, yy); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(0, 15); ctx.stroke();

  // Silver armor plate
  if (boosts.armor > 0) {
    ctx.fillStyle = "#c9d1d9";
    ctx.strokeStyle = "#6e7781";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(-1, 0, 8, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#6e7781";
    for (const [rx, ry] of [[-4, -8], [-4, 8], [3, -9], [3, 9]]) {
      ctx.beginPath(); ctx.arc(rx, ry, 1.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Hands
  ctx.fillStyle = "#f1c27d";
  ctx.beginPath(); ctx.arc(4, 12, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(4, -12, 4, 0, Math.PI * 2); ctx.fill();

  // Head, beard and hat
  ctx.fillStyle = "#f1c27d";
  ctx.beginPath(); ctx.arc(2, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#7a4a21";
  ctx.beginPath(); ctx.arc(6, 0, 6, -1.1, 1.1); ctx.fill();
  ctx.fillStyle = "#3e5c2e";
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2f4723";
  ctx.beginPath(); ctx.arc(-1, 0, 5, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

function drawVillager(v, now) {
  drawWoodsman(v, now, v.shirt, 1.1);
  if (v.hungry) {
    ctx.font = "16px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("🍖❓", v.x, v.y - 24);
  }
}

// Turns a point on the bear's body into a world position.
function bearPoint(b, px, py) {
  const s = b.king ? 2 : 1;
  const c = Math.cos(b.angle), si = Math.sin(b.angle);
  return { x: b.x + (px * c - py * si) * s, y: b.y + (px * si + py * c) * s };
}

function drawBear(b) {
  const s = b.king ? 2 : 1;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.scale(s, s);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(4, 6, 28, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(b.angle);
  const fur = b.hurt > 0 ? "#b5651d" : b.king ? "#3b2414" : "#6b4226";
  const bob = Math.sin(b.walk) * 2;

  ctx.fillStyle = b.king ? "#24160c" : "#4e2f1a";
  for (const [lx, ly] of [[12, 15], [12, -15], [-14, 15], [-14, -15]]) {
    ctx.beginPath(); ctx.arc(lx + (ly > 0 ? bob : -bob), ly, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(0, 0, 26, 18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(22, 0, 12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(17, 10, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(17, -10, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = b.king ? "#6b4a33" : "#a67b5b";
  ctx.beginPath(); ctx.arc(31, 0, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#111";
  ctx.beginPath(); ctx.arc(35, 0, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = b.king ? "#ff2020" : "#111";
  ctx.beginPath(); ctx.arc(26, 5, b.king ? 2.4 : 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(26, -5, b.king ? 2.4 : 1.8, 0, Math.PI * 2); ctx.fill();

  if (b.king) {
    // A little gold crown between the ears
    ctx.fillStyle = "#ffd23f";
    ctx.strokeStyle = "#b8860b";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(13, -7); ctx.lineTo(13, 7); ctx.lineTo(19, 7);
    ctx.lineTo(23, 4); ctx.lineTo(19, 2); ctx.lineTo(23, 0); ctx.lineTo(19, -2); ctx.lineTo(23, -4); ctx.lineTo(19, -7);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();

  if (b.hp < b.maxHp) {
    const w = b.king ? 90 : 38;
    const y = b.y - (b.king ? 64 : 36);
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(b.x - w / 2, y, w, 6);
    ctx.fillStyle = "#ef476f";
    ctx.fillRect(b.x - w / 2, y, w * (b.hp / b.maxHp), 6);
  }
}

function drawDog(g, now) {
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath(); ctx.ellipse(2, 5, 18, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(g.angle);
  const fur = g.tame ? "#c98b4a" : "#8a6a4a";
  const dark = g.tame ? "#8a5a2b" : "#5a4430";
  const bob = g.moving ? Math.sin(g.walk) * 2.5 : 0;
  ctx.fillStyle = dark;
  for (const [lx, ly] of [[8, 8], [8, -8], [-8, 8], [-8, -8]]) {
    ctx.beginPath(); ctx.arc(lx + (ly > 0 ? bob : -bob), ly, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  // wagging tail: happy dogs wag fast
  const wag = Math.sin(now * (g.tame ? 16 : 5)) * (g.tame ? 0.6 : 0.25);
  ctx.save();
  ctx.translate(-13, 0);
  ctx.rotate(Math.PI + wag);
  ctx.strokeStyle = fur; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(8, 3, 13, -2); ctx.stroke();
  ctx.restore();
  // body
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(0, 0, 14, 9.5, 0, 0, Math.PI * 2); ctx.fill();
  if (!g.tame) { // scruffy patches
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(-3, 3, 5, 3.5, 0.5, 0, Math.PI * 2); ctx.fill();
  }
  // collar or hunting bandana
  if (g.tame) {
    ctx.fillStyle = player.skills.hunt ? "#2f6fdc" : "#e63946";
    ctx.beginPath(); ctx.ellipse(10, 0, 3, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    if (player.skills.hunt) { ctx.beginPath(); ctx.moveTo(9, -4); ctx.lineTo(3, 0); ctx.lineTo(9, 4); ctx.fill(); }
    else { ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.arc(11, 0, 1.8, 0, Math.PI * 2); ctx.fill(); }
  }
  // head, floppy ears and snout
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.arc(16, 0, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.ellipse(13, 7, 4.5, 2.6, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(13, -7, 4.5, 2.6, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = g.tame ? "#e0b07a" : "#a88a6a";
  ctx.beginPath(); ctx.ellipse(22, 0, 4.5, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#111";
  ctx.beginPath(); ctx.arc(26, 0, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(18, 3.3, 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(18, -3.3, 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  if (!g.tame && g.mode === "chase") {
    ctx.font = "15px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("💢", g.x + 12, g.y - 18);
  }
}

function drawRaccoon(r, now) {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath(); ctx.ellipse(2, 5, 18, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(r.angle);
  const bob = Math.sin(r.walk) * 2.5;
  // feet
  ctx.fillStyle = "#3a3a3a";
  for (const [lx, ly] of [[7, 8], [7, -8], [-7, 8], [-7, -8]]) {
    ctx.beginPath(); ctx.arc(lx + (ly > 0 ? bob : -bob), ly, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  // ringed tail
  const wag = Math.sin(now * (r.mode === "sprint" ? 18 : 6)) * 0.35;
  ctx.save();
  ctx.translate(-12, 0);
  ctx.rotate(Math.PI + wag);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? "#2b2b2b" : "#9e9e9e";
    ctx.beginPath(); ctx.ellipse(3 + i * 4.5, 0, 3.6, 5 - i * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // body and head
  ctx.fillStyle = "#8d8d8d";
  ctx.beginPath(); ctx.ellipse(0, 0, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(13, 0, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(10, 6.5, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(10, -6.5, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#eeeeee";
  ctx.beginPath(); ctx.ellipse(17, 0, 4.5, 6, 0, 0, Math.PI * 2); ctx.fill();
  // bandit mask
  ctx.fillStyle = "#1c1c1c";
  ctx.beginPath(); ctx.ellipse(15, 3.4, 2.8, 2.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(15, -3.4, 2.8, 2.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(15.5, 3.4, 0.9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(15.5, -3.4, 0.9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#111";
  ctx.beginPath(); ctx.arc(21.5, 0, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  if (r.mode === "tired") {
    ctx.font = "16px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("💦", r.x + 14, r.y - 18 + Math.sin(now * 6) * 2);
  } else if (r.mode === "sprint") {
    ctx.fillStyle = "rgba(200, 180, 140, 0.5)";
    for (let i = 1; i <= 3; i++) {
      const bx = r.x - Math.cos(r.angle) * (14 + i * 7), by = r.y - Math.sin(r.angle) * (14 + i * 7);
      ctx.beginPath(); ctx.arc(bx + Math.sin(now * 20 + i) * 2, by, 4 - i, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawDarkness(now, cam) {
  const level = darkness();
  if (level <= 0) return;
  dctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  dctx.globalCompositeOperation = "source-over";
  dctx.clearRect(0, 0, W, H);
  dctx.fillStyle = `rgba(8, 12, 40, ${level})`;
  dctx.fillRect(0, 0, W, H);
  dctx.globalCompositeOperation = "destination-out";

  const light = (x, y, r) => {
    const g = dctx.createRadialGradient(x - cam.x, y - cam.y, 0, x - cam.x, y - cam.y, r);
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(0.5, "rgba(0,0,0,0.7)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    dctx.fillStyle = g;
    dctx.beginPath(); dctx.arc(x - cam.x, y - cam.y, r, 0, Math.PI * 2); dctx.fill();
  };

  light(player.x, player.y, 100);
  for (const f of fires) {
    if (f.fuel > 0) light(f.x, f.y, (170 + Math.min(1, f.fuel / 60) * 60) * (1 + Math.sin(now * 9) * 0.04));
  }
  for (const h of homes) light(h.x, h.y, 95);
  if (goldTree) light(goldTree.x, goldTree.y, 150 * (1 + Math.sin(now * 3) * 0.06));

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(dark, 0, 0);

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalCompositeOperation = "lighter";
  const glow = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x - cam.x, y - cam.y, 0, x - cam.x, y - cam.y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x - cam.x, y - cam.y, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const f of fires) if (f.fuel > 0) glow(f.x, f.y, 140, `rgba(255, 140, 40, ${0.25 * level})`);
  for (const h of homes) glow(h.x, h.y, 100, `rgba(255, 190, 90, ${0.18 * level})`);
  if (goldTree) glow(goldTree.x, goldTree.y, 130, `rgba(255, 215, 80, ${0.35 * level})`);

  // The King Bear's glowing red eyes
  if (king && !king.dead) {
    const pulse = 0.8 + Math.sin(now * 4) * 0.2;
    for (const side of [5, -5]) {
      const e = bearPoint(king, 26, side);
      glow(e.x, e.y, 16 * pulse, "rgba(255, 30, 30, 0.9)");
      glow(e.x, e.y, 5, "rgba(255, 200, 200, 1)");
    }
  }
  ctx.globalCompositeOperation = "source-over";
}

function render(now) {
  const cam = {
    x: W > WORLD.w ? (WORLD.w - W) / 2 : clamp(player.x - W / 2, 0, WORLD.w - W),
    y: H > WORLD.h ? (WORLD.h - H) / 2 : clamp(player.y - H / 2, 0, WORLD.h - H),
  };

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = "#1f3d1f";
  ctx.fillRect(0, 0, W, H);
  ctx.translate(-cam.x, -cam.y);

  ctx.fillStyle = grass;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.strokeStyle = "#2e5a22";
  ctx.lineWidth = 8;
  ctx.strokeRect(0, 0, WORLD.w, WORLD.h);

  const inView = (o, m = 100) =>
    o.x > cam.x - m && o.x < cam.x + W + m && o.y > cam.y - m && o.y < cam.y + H + m;

  const inside = insideHome(player);
  for (const h of homes) if (inView(h, 120)) drawHomeFloor(h);
  for (const t of trees) if (!t.alive && inView(t)) drawStump(t);
  for (const f of fires) if (inView(f)) drawFire(f, now);

  // Things that stand up, drawn from top to bottom so nearer ones overlap.
  const things = [];
  for (const t of trees) if (t.alive && inView(t)) things.push({ y: t.y, draw: () => drawTree(t, now) });
  for (const b of allBears()) if (!b.dead && inView(b)) things.push({ y: b.y, draw: () => drawBear(b) });
  if (dog && inView(dog)) things.push({ y: dog.y, draw: () => drawDog(dog, now) });
  if (raccoon && inView(raccoon)) things.push({ y: raccoon.y, draw: () => drawRaccoon(raccoon, now) });
  for (const v of villagers) if (v.mode !== "sleep" && inView(v)) things.push({ y: v.y, draw: () => drawVillager(v, now) });
  things.push({ y: player.y, draw: () => drawWoodsman(player, now) });
  things.sort((a, b) => a.y - b.y);
  for (const t of things) t.draw();

  for (const h of homes) if (inView(h, 120)) drawHomeRoof(h, h === inside, now);

  ctx.font = "bold 18px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  for (const f of floaters) {
    ctx.globalAlpha = Math.min(1, f.t * 2);
    ctx.fillStyle = "#000";
    ctx.fillText(f.text, f.x + 1, f.y + 1);
    ctx.fillStyle = "#fff";
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  drawDarkness(now, cam);
  drawGoldArrow(now, cam);
}

// An arrow at the edge of the screen pointing to the golden tree when it's off-screen.
function drawGoldArrow(now, cam) {
  if (!goldTree) return;
  const sx = goldTree.x - cam.x, sy = goldTree.y - cam.y;
  if (sx > 0 && sx < W && sy > 0 && sy < H) return;
  const cx = W / 2, cy = H / 2;
  const a = Math.atan2(sy - cy, sx - cx);
  const mx = 60, my = 120; // keep clear of the buttons at the bottom
  const scale = Math.min(
    Math.abs(Math.cos(a)) > 0.001 ? (W / 2 - mx) / Math.abs(Math.cos(a)) : Infinity,
    Math.abs(Math.sin(a)) > 0.001 ? (H / 2 - my) / Math.abs(Math.sin(a)) : Infinity
  );
  const px = cx + Math.cos(a) * scale, py = cy + Math.sin(a) * scale;
  const pulse = 1 + Math.sin(now * 5) * 0.1;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = "rgba(40, 30, 0, 0.7)";
  ctx.strokeStyle = "#ffd23f";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.font = "20px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("✨", 0, 1);
  ctx.rotate(a);
  ctx.fillStyle = "#ffd23f";
  ctx.beginPath(); ctx.moveTo(36, 0); ctx.lineTo(25, -9); ctx.lineTo(25, 9); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.textBaseline = "alphabetic";
}

// ---------- HUD ----------
function setBar(el, value) {
  el.querySelector(".fill").style.width = `${value}%`;
  el.classList.toggle("low", value < 25);
}

let lastPrompts = "";
function updateHud() {
  setBar(ui.health, player.health);
  setBar(ui.food, player.food);
  setBar(ui.warmth, player.warmth);
  ui.lumber.textContent = player.lumber;
  ui.meat.textContent = player.meat;
  ui.coins.textContent = player.coins;
  ui.goal.textContent = GOAL_HOMES;
  ui.shopBtn.classList.toggle("can", SHOP.some((item) => player.coins >= item.cost && !isMaxed(item.id)) ||
    SKILLS.some((skill) => skillAvailable(skill) && !player.skills[skill.id] && player.coins >= skill.cost));
  const boosts = SHOP.filter((item) => player.boosts[item.id] > 0)
    .map((item) => `<span title="${item.name}">${item.icon} ${daysLeft(item.id)}d</span>`).join("");
  if (ui.boosts.innerHTML !== boosts) ui.boosts.innerHTML = boosts;
  ui.day.textContent = day;
  ui.homes.textContent = homes.length;
  ui.people.textContent = villagers.length + 1;
  ui.crown.textContent = player.kingsDefeated > 0 ? "👑✅" : "👑❌";
  ui.clockIcon.textContent = time < DUSK ? "☀️" : time < NIGHT_START ? "🌅" : time < DAWN ? "🌙" : "🌄";

  const chips = [];
  const bear = bearInFront();
  if (bear) chips.push(["Space", bear.king ? "fight the King Bear! 👑" : "fight the bear! 🐻"]);
  else if (treeInFront()) chips.push(["Space", treeInFront().golden ? "chop the golden tree ✨" : "chop 🪓"]);
  if (wildDogNearby()) chips.push(["E", "give the dog meat 🍖", player.meat <= 0]);
  else if (hungryNearby()) chips.push(["E", "feed woodsman 🍖", player.meat <= 0]);
  else if (player.meat > 0 && player.food < 90) chips.push(["E", "eat 🍖"]);
  if (fires.some((f) => dist(f, player) < 70)) chips.push(["F", `add wood (${COST.fuel} 🪵)`, player.lumber < COST.fuel]);
  chips.push(["B", `build fire (${COST.fire} 🪵)`, player.lumber < COST.fire]);
  chips.push(["H", `build home (${homeCost()} 🪵)`, player.lumber < homeCost()]);

  const html = chips.map(([key, text, off]) =>
    `<button class="chip${off ? " disabled" : ""}" data-key="${key === "Space" ? " " : key.toLowerCase()}"><kbd>${key}</kbd>${text}</button>`).join("");
  if (html !== lastPrompts) {
    ui.prompts.innerHTML = html;
    lastPrompts = html;
  }
}

// ---------- Main loop ----------
let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (state === "playing") update(dt);
  render(nowMs / 1000);
  updateHud();
  requestAnimationFrame(frame);
}

function showStart() {
  state = "start";
  showPanel(`
    <h1>🪓 Woodsman</h1>
    <p><b>Goal:</b> build a village of ${GOAL_HOMES} homes 🏠 and defeat the 👑 King Bear at least once. Every home brings a new woodsman who chops wood for you!</p>
    <p>✨ A <b>golden tree</b> appears every night. Chop it down for 💎 <b>diamonds</b> and spend them in the 🛒 <b>shop</b> (<kbd>Q</kbd>) on powerups.</p>
    <p>🦝 Every ${RACCOON.every} days a <b>pesky raccoon</b> hides in the woods in the daytime. He's fast but gets tired, so stay on his tail and catch him for ${RACCOON.coins} 💎. Buying a powerup again stacks up more days.</p>
    <p class="touch-only">📱 <b>On a tablet:</b> drag the joystick to walk, hold 🪓 to swing, and tap the buttons to eat, build and shop.</p>
    <ul>
      <li><kbd>WASD</kbd> or arrows: walk</li>
      <li><kbd>Space</kbd> swing your axe: chop trees for 🪵, fight bears for 🍖</li>
      <li><kbd>E</kbd> eat meat (at least once a day!) or feed a hungry woodsman</li>
      <li><kbd>B</kbd> build a fire. Nights are cold, and bears fear fire</li>
      <li><kbd>F</kbd> add wood to a fire &nbsp; <kbd>H</kbd> build a home</li>
      <li><kbd>Q</kbd> shop &nbsp; <kbd>P</kbd> pause &nbsp; <kbd>M</kbd> sound on/off</li>
    </ul>
    <p>Each woodsman eats 1 🍖 every morning. Bears get bolder at night, and
      the 👑 <b>King Bear</b> with glowing red eyes only comes out after dark. Stay safe!</p>
    <button id="start">Start</button>
  `);
  document.getElementById("start").onclick = () => newGame();
}

newGame(true);
showStart();
requestAnimationFrame(frame);
