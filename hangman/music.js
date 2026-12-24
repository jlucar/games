// Original music, generated live with the Web Audio API (no audio files).
// - Thinking music: a soft marimba arpeggio, gentle bass and a quiet clock tick (loops).
// - Celebration song: an upbeat tune that plays once when you guess the word.
const Music = (() => {
  const VOLUME = 0.18;

  let ctx, master, noise, timer;
  let loopOn = false; // the player wants the thinking music on
  let celebrating = false; // the celebration song is playing (thinking music pauses)
  let celebGain = null;
  let celebTimer = null;

  const freq = (midi) => 440 * 2 ** ((midi - 69) / 12);

  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 2800;
    master = ctx.createGain();
    master.gain.value = VOLUME;
    master.connect(filter).connect(ctx.destination);

    noise = ctx.createBuffer(1, ctx.sampleRate * 0.1, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  // ---- Instruments ----

  function tone(midi, t, dur, vol, type = "sine", out = master) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq(midi);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function marimba(midi, t, vol, out = master) {
    tone(midi, t, 0.6, vol, "sine", out);
    tone(midi + 12, t, 0.15, vol * 0.3, "triangle", out);
  }

  function hiss(t, vol, filterType, filterFreq, dur, out = master) {
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    src.buffer = noise;
    filter.type = filterType;
    filter.frequency.value = filterFreq;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(out);
    src.start(t);
  }

  // ---- Thinking music (loop) ----

  const BPM = 92;
  const EIGHTH = 60 / BPM / 2;
  const CHORDS = [
    { bass: 48, notes: [60, 64, 67, 71] }, // Cmaj7
    { bass: 45, notes: [57, 60, 64, 67] }, // Am7
    { bass: 41, notes: [57, 60, 65, 69] }, // Fmaj7
    { bass: 43, notes: [59, 62, 67, 69] }, // G6
  ];
  const ARP = [0, 2, 1, 3, 2, 1, 3, 2];
  const MELODY = [null, null, null, null, null, 76, null, 74];

  let nextTime = 0;
  let step = 0;

  function playStep(t) {
    const bar = Math.floor(step / 8);
    const beat = step % 8;
    const chord = CHORDS[bar % CHORDS.length];

    marimba(chord.notes[ARP[beat]], t, beat % 2 === 0 ? 0.5 : 0.35);
    if (beat === 0) tone(chord.bass, t, 1.6, 0.6, "triangle");
    if (beat === 4) tone(chord.bass + 7, t, 0.9, 0.35, "triangle");
    hiss(t, beat % 2 === 0 ? 0.25 : 0.12, "highpass", 5000, 0.04);

    const lap = Math.floor(bar / CHORDS.length);
    const melodyNote = MELODY[beat];
    if (lap % 2 === 1 && melodyNote && bar % 2 === 1) marimba(melodyNote, t, 0.4);

    step++;
  }

  function schedule() {
    while (nextTime < ctx.currentTime + 0.12) {
      playStep(nextTime);
      nextTime += EIGHTH;
    }
  }

  // Runs or pauses the loop and the audio engine to match the current state.
  function refresh() {
    const runLoop = loopOn && !celebrating;
    if (runLoop && !timer) {
      nextTime = ctx.currentTime + 0.05;
      timer = setInterval(schedule, 25);
    } else if (!runLoop && timer) {
      clearInterval(timer);
      timer = null;
    }
    if (loopOn || celebrating) ctx.resume();
    else ctx.suspend();
  }

  function start() {
    if (!ctx) init();
    loopOn = true;
    refresh();
  }

  function stop() {
    loopOn = false;
    if (ctx) refresh();
  }

  // ---- Celebration song (plays once) ----

  const SONG_BEAT = 60 / 150;
  const SONG_EIGHTH = SONG_BEAT / 2;
  const SONG_CHORDS = [
    { bass: 48, stab: [64, 67, 72] }, // C
    { bass: 53, stab: [65, 69, 72] }, // F
    { bass: 55, stab: [62, 67, 71] }, // G
    { bass: 48, stab: [64, 67, 72] }, // C
  ];
  const SONG_MELODY = [
    [72, 76, 79, 76, 84, 79, 76, 79],
    [77, 81, 84, 81, 77, 76, 74, 72],
    [74, 79, 83, 79, 86, 83, 79, 74],
    [76, 79, 84, null, 84, 83, 84, null],
    [72, 76, 79, 76, 84, 79, 76, 79],
    [77, 81, 84, 81, 77, 76, 74, 72],
    [74, 79, 83, 79, 86, 83, 86, 89],
    [88, 86, 84, 79, 76, 79, 84, null],
  ];
  const SONG_LENGTH = SONG_MELODY.length * 4 * SONG_BEAT + 1.8; // seconds

  function celebrate(onDone) {
    if (!ctx) init();
    endCelebration();
    celebrating = true;
    refresh();

    celebGain = ctx.createGain();
    celebGain.gain.value = 1.4;
    celebGain.connect(master);
    const out = celebGain;
    const t0 = ctx.currentTime + 0.1;

    SONG_MELODY.forEach((bar, b) => {
      const chord = SONG_CHORDS[b % SONG_CHORDS.length];
      const barStart = t0 + b * 4 * SONG_BEAT;

      bar.forEach((note, i) => {
        if (note === null) return;
        const t = barStart + i * SONG_EIGHTH;
        tone(note, t, SONG_EIGHTH * 0.9, 0.22, "square", out);
        marimba(note, t, 0.35, out);
      });

      for (let beat = 0; beat < 4; beat++) {
        const t = barStart + beat * SONG_BEAT;
        if (beat % 2 === 0) {
          tone(chord.bass - 12, t, SONG_BEAT * 0.9, 0.7, "triangle", out); // oom
        } else {
          chord.stab.forEach((n) => marimba(n - 12, t, 0.25, out)); // pah
          hiss(t, 0.5, "bandpass", 1800, 0.1, out); // clap
        }
        hiss(t + SONG_EIGHTH, 0.15, "highpass", 6000, 0.03, out); // hi-hat
      }
    });

    // Big finishing chord.
    const end = t0 + SONG_MELODY.length * 4 * SONG_BEAT;
    [60, 64, 67, 72, 76].forEach((n) => {
      tone(n, end, 1.6, 0.18, "triangle", out);
      marimba(n, end, 0.3, out);
    });
    tone(36, end, 1.6, 0.7, "triangle", out);
    hiss(end, 0.6, "bandpass", 1800, 0.3, out);

    celebTimer = setTimeout(() => {
      endCelebration();
      if (onDone) onDone();
    }, SONG_LENGTH * 1000);
  }

  // Stops the song early (or tidies up after it ends) and lets the thinking music resume.
  function endCelebration() {
    if (!celebrating) return;
    clearTimeout(celebTimer);
    const g = celebGain;
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    setTimeout(() => g.disconnect(), 400);
    celebGain = null;
    celebrating = false;
    refresh();
  }

  return { start, stop, celebrate, endCelebration, isPlaying: () => loopOn };
})();

// Music button + autostart on the first click or key press (browsers require one).
(() => {
  const btn = document.getElementById("music-toggle");
  const PREF = "hangman-music";
  let wanted = localStorage.getItem(PREF) !== "off";

  const update = () => {
    btn.textContent = wanted ? "🎵 Music on" : "🔇 Music off";
    btn.setAttribute("aria-pressed", String(wanted));
  };

  btn.addEventListener("click", () => {
    wanted = !Music.isPlaying();
    localStorage.setItem(PREF, wanted ? "on" : "off");
    wanted ? Music.start() : Music.stop();
    update();
  });

  const autostart = (e) => {
    if (e.target.closest && e.target.closest("#music-toggle")) return;
    if (wanted) Music.start();
    document.removeEventListener("pointerdown", autostart, true);
    document.removeEventListener("keydown", autostart, true);
  };
  document.addEventListener("pointerdown", autostart, true);
  document.addEventListener("keydown", autostart, true);

  update();
})();
