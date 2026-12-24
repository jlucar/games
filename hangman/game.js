const parts = document.querySelectorAll("#gallows .part");
const MAX_WRONG = parts.length;
const HINT_AT_GUESSES_LEFT = 3;
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const SVG_NS = "http://www.w3.org/2000/svg";

const els = {
  themeSelect: document.getElementById("theme-select"),
  themeLabel: document.getElementById("theme-label"),
  word: document.getElementById("word"),
  lives: document.getElementById("lives"),
  hint: document.getElementById("hint"),
  message: document.getElementById("message"),
  keyboard: document.getElementById("keyboard"),
  newGame: document.getElementById("new-game"),
  board: document.querySelector(".board"),
  boom: document.getElementById("boom"),
  debris: document.getElementById("debris"),
  puffs: document.getElementById("puffs"),
};

const state = {
  themeKey: Object.keys(THEMES)[0],
  answer: "",
  hint: "",
  guessed: new Set(),
  wrong: 0,
  over: false,
  lastAnswer: null,
};

const isLetter = (ch) => LETTERS.includes(ch.toUpperCase());

function setupThemes() {
  for (const [key, theme] of Object.entries(THEMES)) {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = `${theme.emoji} ${theme.name}`;
    els.themeSelect.appendChild(opt);
  }
  els.themeSelect.addEventListener("change", () => {
    state.themeKey = els.themeSelect.value;
    newGame();
  });
}

function setupKeyboard() {
  for (const letter of LETTERS) {
    const btn = document.createElement("button");
    btn.textContent = letter;
    btn.dataset.letter = letter;
    btn.addEventListener("click", () => guess(letter));
    els.keyboard.appendChild(btn);
  }
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Enter" && state.over) return newGame();
    if (e.key.length === 1 && isLetter(e.key)) guess(e.key.toUpperCase());
  });
}

function pickWord() {
  const words = THEMES[state.themeKey].words;
  let entry;
  do {
    entry = words[Math.floor(Math.random() * words.length)];
  } while (words.length > 1 && entry.word === state.lastAnswer);
  state.lastAnswer = entry.word;
  return entry;
}

function newGame() {
  const entry = pickWord();
  state.answer = entry.word;
  state.hint = entry.hint || "";
  state.guessed = new Set();
  state.wrong = 0;
  state.over = false;
  els.message.textContent = "";
  els.message.className = "message";
  resetExplosion();
  endParty();
  Music.endCelebration();
  for (const btn of els.keyboard.children) {
    btn.disabled = false;
    btn.className = "";
  }
  render();
}

function guess(letter) {
  if (state.over || state.guessed.has(letter)) return;
  state.guessed.add(letter);

  const btn = els.keyboard.querySelector(`[data-letter="${letter}"]`);
  btn.disabled = true;

  if (state.answer.toUpperCase().includes(letter)) {
    btn.classList.add("hit");
  } else {
    btn.classList.add("miss");
    state.wrong++;
    if (state.wrong < MAX_WRONG) fart();
  }

  checkEnd();
  render();
}

function checkEnd() {
  const solved = [...state.answer].every(
    (ch) => !isLetter(ch) || state.guessed.has(ch.toUpperCase())
  );
  if (solved) {
    state.over = true;
    els.message.textContent = "🎉 You got it!";
    els.message.classList.add("win");
    startParty();
  } else if (state.wrong >= MAX_WRONG) {
    state.over = true;
    els.message.innerHTML = `Oh no! The answer was <strong>${state.answer}</strong>`;
    els.message.classList.add("lose");
    explode();
  }
  if (state.over) {
    for (const btn of els.keyboard.children) btn.disabled = true;
  }
}

function render() {
  const theme = THEMES[state.themeKey];
  els.themeLabel.textContent = `${theme.emoji} ${theme.name}`;

  // Show the word, one group per word so lines wrap between words.
  // When the game is lost, fill in the missing letters in red.
  els.word.innerHTML = "";
  const lost = state.over && state.wrong >= MAX_WRONG;
  for (const w of state.answer.split(" ")) {
    const group = document.createElement("span");
    group.className = "word-group";
    for (const ch of w) {
      const slot = document.createElement("span");
      if (!isLetter(ch)) {
        slot.className = "slot symbol";
        slot.textContent = ch;
      } else if (state.guessed.has(ch.toUpperCase())) {
        slot.className = "slot";
        slot.textContent = ch.toUpperCase();
      } else {
        slot.className = lost ? "slot revealed" : "slot";
        slot.textContent = lost ? ch.toUpperCase() : "";
      }
      group.appendChild(slot);
    }
    els.word.appendChild(group);
  }

  parts.forEach((part, i) => part.classList.toggle("shown", i < state.wrong));

  const left = MAX_WRONG - state.wrong;
  els.lives.textContent = `${left} ${left === 1 ? "guess" : "guesses"} left`;
  const showHint = state.hint && left <= HINT_AT_GUESSES_LEFT && !state.over;
  els.hint.hidden = !showHint;
  els.hint.textContent = showHint ? `💡 Hint: ${state.hint}` : "";

  els.newGame.textContent = state.over ? "Play again" : "New word";
}

// ---- Explosion when you lose ----

const rand = (min, max) => min + Math.random() * (max - min);
let sfxAudio;

function getAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  sfxAudio = sfxAudio || new AC();
  sfxAudio.resume();
  return sfxAudio;
}

function drawStar() {
  const points = [];
  for (let i = 0; i < 24; i++) {
    const r = i % 2 === 0 ? 70 : 38;
    const a = (Math.PI * 2 * i) / 24;
    points.push(`${140 + r * Math.cos(a)},${122 + r * Math.sin(a)}`);
  }
  document.getElementById("boom-star").setAttribute("points", points.join(" "));
}

function fling(el, distance) {
  const angle = rand(0, Math.PI * 2);
  el.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
  el.style.setProperty("--dy", `${Math.sin(angle) * distance - 40}px`);
  el.style.setProperty("--rot", `${rand(-540, 540)}deg`);
}

function explode() {
  parts.forEach((part) => {
    fling(part, rand(120, 220));
    part.classList.add("blown");
  });

  const colors = ["#ffb703", "#fb8500", "#e63946", "#f582ae", "#8bd3dd"];
  for (let i = 0; i < 18; i++) {
    const spark = document.createElementNS(SVG_NS, "circle");
    spark.setAttribute("cx", 140);
    spark.setAttribute("cy", 122);
    spark.setAttribute("r", rand(3, 7));
    spark.setAttribute("class", "spark");
    spark.style.fill = colors[i % colors.length];
    fling(spark, rand(80, 180));
    els.debris.appendChild(spark);
  }

  els.boom.classList.add("go");
  els.board.classList.add("shake");
  playBoom();
}

function resetExplosion() {
  parts.forEach((part) => part.classList.remove("blown"));
  els.debris.innerHTML = "";
  els.boom.classList.remove("go");
  els.board.classList.remove("shake");
}

function playBoom() {
  const ctx = getAudio();
  if (!ctx) return;
  const t = ctx.currentTime;

  // Rumbling noise that gets darker as it fades.
  const len = ctx.sampleRate * 1.2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(3000, t);
  filter.frequency.exponentialRampToValueAtTime(120, t + 1);
  const noiseGain = ctx.createGain();
  noiseGain.gain.value = 0.7;
  noise.connect(filter).connect(noiseGain).connect(ctx.destination);
  noise.start(t);

  // Deep thump.
  const osc = ctx.createOscillator();
  const thump = ctx.createGain();
  osc.frequency.setValueAtTime(140, t);
  osc.frequency.exponentialRampToValueAtTime(35, t + 0.5);
  thump.gain.setValueAtTime(0.9, t);
  thump.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
  osc.connect(thump).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.7);
}

// ---- Fart on every wrong guess ----

function fart() {
  playFart();
  for (let i = 0; i < 4; i++) {
    const puff = document.createElementNS(SVG_NS, "circle");
    puff.setAttribute("cx", 128 - i * 7);
    puff.setAttribute("cy", 168 + rand(-5, 5));
    puff.setAttribute("r", rand(7, 12));
    puff.setAttribute("class", "puff");
    puff.style.animationDelay = `${i * 0.08}s`;
    puff.style.setProperty("--dx", `${-25 - i * 12}px`);
    puff.style.setProperty("--dy", `${rand(-25, 5)}px`);
    puff.addEventListener("animationend", () => puff.remove());
    els.puffs.appendChild(puff);
  }
}

function playFart() {
  const ctx = getAudio();
  if (!ctx) return;
  const t = ctx.currentTime;
  const dur = rand(0.35, 0.9);
  const pitch = rand(70, 130);

  // A buzzy low tone whose pitch wobbles and droops.
  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(pitch, t);
  osc.frequency.exponentialRampToValueAtTime(pitch * rand(0.5, 0.8), t + dur);

  const wobble = ctx.createOscillator();
  const wobbleAmount = ctx.createGain();
  wobble.frequency.value = rand(12, 28);
  wobbleAmount.gain.value = pitch * 0.35;
  wobble.connect(wobbleAmount).connect(osc.frequency);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = rand(350, 700);
  filter.Q.value = 4;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.6, t + 0.03);
  gain.gain.setValueAtTime(0.6, t + dur * 0.6);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  osc.connect(filter).connect(gain).connect(ctx.destination);
  osc.start(t);
  wobble.start(t);
  osc.stop(t + dur + 0.05);
  wobble.stop(t + dur + 0.05);
}

// ---- Party when you guess the word: song, confetti and dancing llamas ----

let party = null;

function startParty() {
  endParty();
  party = document.createElement("div");
  party.className = "party";
  party.setAttribute("aria-hidden", "true");

  const colors = ["#f582ae", "#8bd3dd", "#ffd23f", "#b8f2c4", "#fb8500", "#a78bfa", "#e63946"];
  for (let i = 0; i < 160; i++) {
    const bit = document.createElement("i");
    bit.className = "confetti";
    const dur = rand(2.5, 5);
    bit.style.left = `${rand(0, 100)}vw`;
    bit.style.setProperty("--c", colors[i % colors.length]);
    bit.style.setProperty("--w", `${rand(6, 12)}px`);
    bit.style.setProperty("--h", `${rand(10, 18)}px`);
    bit.style.setProperty("--dur", `${dur}s`);
    bit.style.setProperty("--delay", `${rand(-dur, 1.5)}s`);
    bit.style.setProperty("--sway", `${rand(-120, 120)}px`);
    bit.style.setProperty("--spin", `${rand(360, 1440) * (Math.random() < 0.5 ? -1 : 1)}deg`);
    if (Math.random() < 0.3) bit.style.borderRadius = "50%";
    party.appendChild(bit);
  }

  const llamas = document.createElement("div");
  llamas.className = "llamas";
  for (let i = 0; i < 5; i++) {
    const llama = document.createElement("div");
    llama.className = i % 2 ? "llama flip" : "llama";
    llama.style.setProperty("--delay", `${(i % 2) * -0.4}s`);
    llama.innerHTML = "<span>🦙</span>";
    llamas.appendChild(llama);
  }
  party.appendChild(llamas);
  document.body.appendChild(party);

  Music.celebrate(() => {
    if (!party) return;
    const ending = party;
    ending.classList.add("fading");
    setTimeout(() => {
      ending.remove();
      if (party === ending) party = null;
    }, 900);
  });
}

function endParty() {
  if (party) party.remove();
  party = null;
}

drawStar();
els.newGame.addEventListener("click", newGame);
setupThemes();
setupKeyboard();
newGame();
