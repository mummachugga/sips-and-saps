"use strict";
const SAVE_KEY = "sipsAndSaps.save.v1";
const DEFAULT_SETTINGS = {
  master: 1,
  music: .7,
  sfx: .9,
  muted: false,
  swapSides: false,
  reduceMotion: matchMedia("(prefers-reduced-motion: reduce)").matches
};
function freshSave(settings = {}) {
  return {
    version: 1, updatedAt: null, started: false, nextDay: 1, days: {}, gifts: [], failures: {},
        settings: {...DEFAULT_SETTINGS, ...settings}
  }
}
const Save = {
  data: freshSave(),
  unavailable: false,
  bad: false,
  read() {
    let raw;
    try {
      raw = localStorage.getItem(SAVE_KEY)
    } catch {
      this.unavailable = true;
      return
    }
    if (!raw)
      return;
    try {
      const obj = JSON.parse(raw);
      if (obj?.version !== 1 || !obj.days || typeof obj.days !== "object" || Array.isArray(obj.days) ||
          !Array.isArray(obj.gifts))
        throw Error();
      const data = freshSave();
      for (const [key, def] of Object.entries(DEFAULT_SETTINGS)) {
        const val = obj.settings?.[key];
        if (typeof val === typeof def)
          data.settings[key] = typeof val === "number" ? clamp(val, 0, 1) : val;
      }
      for (const day of DAYS) {
        const rec = obj.days[day.day];
        if (!rec)
          break;
        if (!Number.isInteger(rec.stars) || rec.stars < 1 || rec.stars > 3 ||
            !Number.isFinite(rec.best) || rec.best < 0)
          throw Error();
        // Older saves only reveal an assisted win below the normal goal.
        const chickenHats = rec.stars === 1 &&
            (rec.chickenHats === true || (rec.chickenHats === undefined && rec.best < day.stars[0]));
        data.days[day.day] = {stars: rec.stars, best: rec.best, chickenHats};
        data.gifts.push(day.gift);
        data.nextDay++;
      }
      data.started = typeof obj.started === "boolean" ? obj.started : true;
      for (const {day} of DAYS) {
        const count = obj.failures?.[day];
        if (data.started && day <= data.nextDay && Number.isInteger(count) && count > 0)
          data.failures[day] = Math.min(count, HAT_FAILURES);
      }
      data.updatedAt = obj.updatedAt;
      this.data = data;
    } catch {
      this.bad = true
    }
  },
  write() {
    this.data.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
      this.bad = false
    } catch {
      this.unavailable = true;
      notice("Saving unavailable · progress stays in this tab")
    }
  },
  start(swapSides) {
    this.data = freshSave({...this.data.settings, swapSides});
    this.data.started = true;
    this.write()
  },
  setting(key, value) {
    this.data.settings[key] = value;
    this.write();
    if (typeof AudioEngine !== "undefined")
      AudioEngine.volume()
  },
  canWearHats(day) {
    return this.data.failures[day.day] >= HAT_FAILURES;
  },
  recordResult(day, coins, stars, chickenHats = false) {
    if (day.day > this.data.nextDay)
      return;
    const d = this.data, old = d.days[day.day];
    if (stars < 1) {
      if (!this.canWearHats(day)) {
        d.failures[day.day] = (d.failures[day.day] || 0) + 1;
        this.write();
      }
      return;
    }
    delete d.failures[day.day];
    d.started = true;
    d.days[day.day] = {
      best: Math.max(old?.best || 0, coins),
      stars: Math.max(old?.stars || 0, stars),
      // Replaying with hats can't downgrade a previous unassisted win.
      chickenHats: chickenHats && stars === 1 && (!old || old.chickenHats)
    };
    if (!d.gifts.includes(day.gift))
      d.gifts.push(day.gift);
    d.nextDay = Math.max(d.nextDay, day.day + 1);
    this.write();
  }
};
Save.read();
