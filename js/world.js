"use strict";
const TILE = 48, TOP = 96, RADIUS = .34;
const CORNER_MARGIN = .10; // How far the elf's center may be inside the tile's edge.
const stationKey = (x, y) => x + "," + y;
const tileOf = (x, y) => MAP[y]?.[x] || "#";
const floorAt = (x, y) => tileOf(x, y) === ".";
function blockingTile(x, y) {
  for (let row = Math.floor(y - RADIUS); row <= Math.floor(y + RADIUS); row++) {
    for (let col = Math.floor(x - RADIUS); col <= Math.floor(x + RADIUS); col++) {
      if (floorAt(col, row))
        continue;
      const dx = x - clamp(x, col, col + 1), dy = y - clamp(y, row, row + 1);
      if (dx * dx + dy * dy < RADIUS * RADIUS)
        return {x: col, y: row};
    }
  }
  return null;
}
function moveAxis(p, dx, dy, allowSlide) {
  if (!dx && !dy)
    return;
  const tile = blockingTile(p.x + dx, p.y + dy);
  if (!tile) {
    p.x += dx;
    p.y += dy;
    return;
  }
  if (allowSlide) {
    const offset = dx ? p.y - (tile.y + .5) : p.x - (tile.x + .5);
    const side = Math.sign(offset);
    if (Math.abs(offset) >= .5 - CORNER_MARGIN &&
        floorAt(tile.x + (dy ? side : 0), tile.y + (dx ? side : 0))) {
      // Spend this frame's movement on clearing the exposed edge.
      const nudge = side * Math.min(Math.abs(dx || dy), .5 + RADIUS + 1e-6 - Math.abs(offset));
      const x = p.x + (dy ? nudge : 0), y = p.y + (dx ? nudge : 0);
      if (!blockingTile(x, y)) {
        p.x = x;
        p.y = y;
        return;
      }
    }
  }
  if (dx)
    p.vx = 0;
  else
    p.vy = 0;
}
function displace(p, dx, dy, steerX = 0, steerY = 0) {
  moveAxis(p, dx, 0, dx * steerX > 0 && !steerY);
  moveAxis(p, 0, dy, dy * steerY > 0 && !steerX);
}
class Elf {
  constructor(id, side) {
    Object.assign(this, {
      id,
      side,
      x: side ? 17.5 : 3.5,
      y: 6.5,
      fx: side ? -1 : 1,
      fy: 0,
      vx: 0,
      vy: 0,
      held: null,
      pop: 0,
      shake: 0,
      step: 0,
      walk: 0,
      tool: null,
      holdStation: null,
      holdAction: null,
      chopTap: null,
      axeSwingUntil: 0,
      ice: false
    });
  }
  target() {
    return [Math.floor(this.x) + this.fx, Math.floor(this.y) + this.fy]
  }
  interact(world, dt) {
    const key = CONTROLS[this.id].action, station = world.station(this);
    const pressed = input.pressed.has(key), held = input.held.has(key);
    if (pressed) {
      this.holdStation = null;
      this.chopTap = null;
      if (!station) {
        world.invalid(this, "Face a station");
      } else {
        world.feedbackTime[this.id] = 0;
        let action = station.action(this);
        if (action === "Add") {
          station.work(this, 0, true);
        } else if (!heldActions.has(action)) {
          // Placing an item can start a held task on the same press.
          action = station.grab(this) ? station.action(this) : null;
        }
        if (heldActions.has(action)) {
          this.holdStation = station;
          this.holdAction = action;
        }
      }
    }
    if (this.holdStation && station === this.holdStation &&
        station.action(this) === this.holdAction && (held || pressed)) {
      station.work(this, held ? dt : 0, pressed);
    } else {
      this.holdStation = null;
    }
    if (this.chopTap && (!held || this.chopTap.pot !== station)) {
      if (input.released.has(key) && this.chopTap.pot === station)
        finishChopTap(station, this, this.chopTap.at);
      this.chopTap = null;
    }
  }
  move(world, dt) {
    const keys = CONTROLS[this.id], down = k => Number(input.held.has(keys[k]));
    const dx = down("right") - down("left"), dy = down("down") - down("up"), length = Math.hypot(dx, dy);
    if (length) {
      const verticalTurn = input.pressed.has(keys.up) || input.pressed.has(keys.down);
      if (!dy ||
          (dx && !verticalTurn &&
           (input.pressed.has(keys.left) || input.pressed.has(keys.right) || this.fx))) {
        this.fx = dx;
        this.fy = 0
      } else {
        this.fx = 0;
        this.fy = dy
      }
    }
    const icy = world.isIce(Math.floor(this.x), Math.floor(this.y));
    if (icy && !this.ice)
      world.sound("ice_slide");
    this.ice = icy;
    const carryingSpeed = this.held?.kind === "tree" ? 0.6 : this.held ? 0.95 : 1;
    const speed = 4.5 * carryingSpeed;
    const smooth = 1 - Math.exp(-(icy ? (length ? 4.5 : 1.8) : length ? 20 : 24) * dt);
    this.vx += ((dx / (length || 1)) * speed - this.vx) * smooth;
    this.vy += ((dy / (length || 1)) * speed - this.vy) * smooth;
    const x = this.x, y = this.y;
    displace(this, (this.vx + world.gust) * dt, this.vy * dt, dx, dy);
    const distance = Math.hypot(this.x - x, this.y - y);
    this.walk += distance * 6;
    this.step += distance;
    if (this.step > .95) {
      this.step = 0;
      world.sound("step_p" + (this.id + 1));
      if (this.held?.kind === "tree")
        world.fx("needle", this.x, this.y)
    }
    if (length && distance < dt * .15 && !this.bumped) {
      this.shake = .15;
      world.sound("bump");
      this.bumped = true
    }
    if (!length || distance > dt * .35)
      this.bumped = false;
    this.pop = Math.max(0, this.pop - dt);
    this.shake = Math.max(0, this.shake - dt);
    this.tool = null;
  }
}
class World {
  constructor(day, swap = false, chickenHats = false) {
    this.day = day;
    this.chickenHats = chickenHats;
    this.goals = chickenHats ? [hatGoal(day), ...day.stars.slice(1)] : day.stars;
    this.players = [new Elf(0, Number(swap)), new Elf(1, Number(!swap))];
    this.stations = new Map();
    this.floor = new Map();
    this.events = [];
    this.particles = [];
    this.departures = [];
    this.guests = [];
    this.doorOpen = 0;
    this.elapsed = 0;
    this.left = day.time;
    this.coins = 0;
    this.streak = 0;
    this.served = [];
    this.gust = 0;
    this.windAt = 18;
    this.windSign = 1;
    this.orders = null;
    this.feedback = ["", ""];
    this.feedbackTime = [0, 0];
    this.feedbackIsHint = [false, false];
    if (typeof buildStations === "function")
      buildStations(this);
    if (typeof TicketManager !== "undefined")
      this.orders = new TicketManager(this);
  }
  sound(id, pitch = 1) {
    if (typeof AudioEngine !== "undefined")
      AudioEngine.play(id, pitch)
  }
  fx(type, x, y, text) {
    this.events.push({type, x, y, text});
    if (this.events.length > 80)
      this.events.shift()
  }
  say(p, message, isHint = false) {
    this.feedback[p.id] = message;
    this.feedbackTime[p.id] = 2;
    this.feedbackIsHint[p.id] = isHint;
  }
  invalid(p, msg) {
    this.sound("boop");
    p.shake = .2;
    if (msg)
      this.say(p, msg, true);
    return false
  }
  isIce(x, y) {
    return this.day.ice && ((x === 8 || x === 9) && y === 5 || (x === 11 || x === 12) && y === 7)
  }
  station(p) {
    const key = stationKey(...p.target()), station = this.stations.get(key);
    const tile = this.floor.get(key);
    if (p.held || tile?.item)
      return station || tile;
    // A usable station ahead takes priority over an item at the elf's feet.
    const underfoot = this.floor.get(stationKey(Math.floor(p.x), Math.floor(p.y)));
    if (underfoot?.item && !station?.action(p))
      return underfoot;
    return station;
  }
  tick(dt) {
    this.elapsed += dt;
    this.left = Math.max(0, this.day.time - this.elapsed);
    this.gust = 0;
    if (this.day.wind) {
      const until = this.windAt - this.elapsed;
      if (until <= WIND_WARNING_SECONDS && !this.windWarned) {
        this.sound("wind_warn");
        this.windWarned = true
      }
      if (until <= 0 && until > -.85) {
        if (!this.blowing)
          this.sound("wind_gust");
        this.blowing = true;
        this.gust = 2.2 * this.windSign
      }
      if (until <= -.85) {
        this.windAt += rand(16, 23);
        this.windWarned = false;
        this.blowing = false;
        this.windSign *= -1
      }
    }
    for (const p of this.players) p.move(this, dt);
    const [a, b] = this.players, dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
    if (d < 2 * RADIUS) {
      const push = (2 * RADIUS - d) * .48, ux = d ? dx / d : 1, uy = d ? dy / d : 0;
      displace(a, ux * push, uy * push);
      displace(b, -ux * push, -uy * push)
    }
    for (const p of this.players) {
      p.interact(this, dt);
      this.feedbackTime[p.id] -= dt;
    }
    for (const s of this.stations.values()) s.update(dt);
    this.orders?.update(dt);
    // A gust or a partner's action can make a hint obsolete before it fades.
    for (const p of this.players) {
      if (this.feedbackTime[p.id] > 0 && this.feedbackIsHint[p.id]) {
        const s = this.station(p);
        if (s && s.hint(p) !== this.feedback[p.id])
          this.feedbackTime[p.id] = 0;
      }
    }
    if (this.left <= 10 && Math.ceil(this.left) !== this.lastSecond && this.left > 0) {
      this.lastSecond = Math.ceil(this.left);
      this.sound("timer_tick", this.left < 3 ? 1.3 : 1)
    }
  }
  stars() {
    return this.goals.filter(n => this.coins >= n).length
  }
}
