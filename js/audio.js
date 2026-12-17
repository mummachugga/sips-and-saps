"use strict";
// Short, enveloped voices make repeated station sounds stop naturally when Work is released.
const FX = {
  ui_move: ["triangle", [610], .055],
  ui_confirm: ["sine", [520, 780], .075],
  ui_back: ["sine", [620, 420], .075],
  boop: ["sweep", [190, 93], .12],
  bump: ["sweep", [143, 75], .1],
  grab: ["sweep", [340, 760], .09],
  drop: ["sweep", [490, 230], .09],
  step_p1: ["noise", [1050], .04],
  step_p2: ["noise", [770], .045],
  cup_take: ["clack", [720, 410], .06],
  kettle_fill: ["noise", [420], .28],
  espresso_grind: ["sawtooth", [78, 85], .14],
  espresso_hiss: ["noise", [2400], .24],
  steam_hiss: ["noise", [2900], .31],
  ding: ["bell", [880, 1320], .16],
  topping: ["sine", [950, 1240, 1480], .045],
  milk_pour: ["sweep", [230, 590], .22],
  serve_ok: ["bell", [784, 1175, 1568], .075],
  ticket_new: ["bell", [659, 880], .1],
  ticket_warn: ["triangle", [490], .035],
  ticket_lost: ["triangle", [392, 330, 294], .12],
  coin: ["bell", [1320], .09],
  streak_up: ["sine", [660, 825, 990], .06],
  seed_take: ["sine", [870], .075],
  plant: ["clack", [143, 90], .09],
  water_loop: ["noise", [1800], .24],
  water_done: ["sweep", [440, 990], .18],
  grow: ["bell", [392, 494, 587, 784, 988, 1175], .12],
  chop: ["clack", [160, 85], .095],
  chop_done: ["sweep", [190, 66], .17],
  tree_pickup: ["noise", [870], .1],
  ornament: ["bell", [1047, 1397], .08],
  deliver_tree: ["bell", [660, 990, 880, 1320], .08],
  combo: ["bell", [523, 659, 784, 1047, 1319], .08],
  wind_warn: ["sweep", [540, 860], .48],
  wind_gust: ["noise", [1250], .68],
  ice_slide: ["sweep", [900, 650], .18],
  countdown: ["triangle", [574], .13],
  timer_tick: ["clack", [590, 290], .055],
  day_end: ["bell", [523, 659, 784, 1047], .15],
  star: ["bell", [784, 1175], .12],
  gift_reveal: ["bell", [523, 784, 988, 1175, 1319, 1568], .14],
  finale: ["bell", [392, 494, 587, 784, 988, 1175, 1568], .15],
  pause: ["sweep", [450, 280], .16],
  resume: ["sweep", [280, 450], .16],
  call: ["bell", [950, 760, 950, 760], .07],
  firework: ["noise", [2400], .16]
};
const AudioEngine = {
  context: null,
  master: null,
  sfx: null,
  voices: 0,
  last: new Map(),
  noiseBuffer: null,
  unlocked: false,
  wanted: null,
  players: [],
  missing: new Set(),
  prime() {
    this.available = !!(window.AudioContext || window.webkitAudioContext)
  },
  unlock() {
    if (!this.context) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          const ac = this.context = new AC();
          this.master = ac.createGain();
          this.sfx = ac.createGain();
          this.sfx.connect(this.master);
          this.master.connect(ac.destination);
          const buffer = this.noiseBuffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate),
                wave = buffer.getChannelData(0);
          for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
        }
      } catch {
        this.available = false
      }
    }
    if (this.context?.state === "suspended")
      this.context.resume().catch(() => {});
    this.unlocked = true;
    this.volume();
    this.startWanted();
  },
  volume() {
    const s = Save.data.settings, master = s.muted ? 0 : s.master;
    if (this.master && this.lastMaster !== master) {
      this.master.gain.value = master;
      this.lastMaster = master
    }
    if (this.sfx && this.lastSfx !== s.sfx) {
      this.sfx.gain.value = s.sfx * .58;
      this.lastSfx = s.sfx
    }
    for (const p of this.players) {
      const level = s.muted ? 0 : clamp(p.level * s.music * s.master, 0, 1);
      if (p.volume !== level) {
        p.audio.volume = level;
        p.volume = level
      }
    }
  },
  voice(type, freq, endFreq, start, duration, volume) {
    if (this.voices >= 24)
      return;
    const ac = this.context, env = ac.createGain(), noise = type === "noise",
          source = noise ? ac.createBufferSource() : ac.createOscillator();
    let filter;
    if (noise) {
      source.buffer = this.noiseBuffer;
      filter = ac.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = freq;
      filter.Q.value = .8;
      source.connect(filter);
      filter.connect(env)
    } else {
      source.type = type === "sweep" || type === "bell" ? "sine" : type;
      source.frequency.setValueAtTime(freq, start);
      if (endFreq)
        source.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
      source.connect(env)
    }
    env.connect(this.sfx);
    env.gain.setValueAtTime(.0001, start);
    env.gain.exponentialRampToValueAtTime(volume, start + Math.min(.012, duration / 4));
    env.gain.exponentialRampToValueAtTime(.0001, start + duration);
    this.voices++;
    source.onended = () => {
      source.disconnect();
      filter?.disconnect();
      env.disconnect();
      this.voices--
    };
    source.start(start);
    source.stop(start + duration + .01);
  },
  play(id, pitch = 1) {
    const ac = this.context, fx = FX[id];
    if (!ac || ac.state !== "running" || !fx || Save.data.settings.muted)
      return;
    const now = ac.currentTime,
          repeat = id.includes("step") ||
        ["kettle_fill", "steam_hiss", "water_loop", "ticket_warn", "bump"].includes(id);
    if (now - (this.last.get(id) ?? -10) < (repeat ? .14 : .035))
      return;
    this.last.set(id, now);
    const [type, notes, dur] = fx, scale = pitch * (repeat ? rand(.96, 1.04) : 1);
    if (type === "sweep" || type === "clack") {
      this.voice("sweep", notes[0] * scale, notes[1] * scale, now, dur, .14);
      if (type === "clack")
        this.voice("noise", 1200, 0, now, dur * .65, .12);
      return
    }
    notes.forEach((note, i) => {
      const when = now + i * dur * .84;
      this.voice(
          type, note * scale, 0, when, dur * (type === "bell" ? 2.7 : 1.25),
          type === "sawtooth"  ? .045 :
              type === "noise" ? .11 :
                                 .12);
      if (type === "bell")
        this.voice("sine", note * scale * 2, 0, when, dur * 1.2, .035)
    });
  },
  track(name, onEnded = null) {
    // A scene can keep a one-shot song as its looping background music.
    if (name && name === this.wanted && !onEnded && this.onTrackEnded) {
      const current = this.players.find(p => p.goal && p.src === MUSIC[name]);
      if (current) {
        current.onEnded = null;
        current.audio.onended = null;
        current.audio.loop = true
      }
    }
    this.wanted = name;
    this.onTrackEnded = onEnded;
    this.startWanted()
  },
  startWanted() {
    if (!this.unlocked)
      return;
    const src = MUSIC[this.wanted], onEnded = this.onTrackEnded;
    const active = this.players.find(p => p.src === src && p.onEnded === onEnded && !this.missing.has(src));
    for (const p of this.players) p.goal = Number(p === active);
    if (!src || this.missing.has(src) || active)
      return;
    const audio = new Audio();
    audio.loop = !onEnded;
    audio.volume = 0;
    const player = {src, audio, onEnded, level: 0, goal: 1};
    this.players.push(player);
    if (onEnded)
      audio.onended = () => {
        if (player.goal) onEnded()
      };
    audio.onerror = () => {
      this.missing.add(src);
      player.goal = 0
    };
    audio.src = src;
    audio.play().catch(e => {
      if (e.name === "NotAllowedError") {
        this.players = this.players.filter(p => p !== player)
      } else if (e.name !== "AbortError") {
        this.missing.add(src);
        player.goal = 0
      }
    });
  },
  update(dt) {
    for (const p of this.players) {
      p.level =
          clamp(p.level + Math.sign(p.goal - p.level) * Math.min(dt, Math.abs(p.goal - p.level)), 0, 1)
    }
    this.volume();
    this.players = this.players.filter(p => {
      if (!p.goal && p.level <= 0) {
        p.audio.pause();
        return false
      }
      return true
    })
  }
};
addEventListener("pointerdown", () => AudioEngine.unlock(), {capture: true});
addEventListener("keydown", () => AudioEngine.unlock(), {capture: true});
