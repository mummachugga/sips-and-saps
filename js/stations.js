"use strict";
const cup = () => ({kind: "cup", steps: []});
const seed = color => ({kind: "seed", color});
const tree = (color, ornament = false) => ({kind: "tree", color, ornament});
function drinkId(item) {
  return item?.kind === "cup" &&
      Object.keys(DRINKS).find(k => DRINKS[k].steps.join("|") === item.steps.join("|"))
}
function nextIngredient(item, drink) {
  const recipe = DRINKS[drink].steps;
  if (item.steps.every((step, i) => step === recipe[i]))
    return recipe[item.steps.length];
}
function canAdd(day, item, step) {
  return item?.kind === "cup" && day.drinks.some(k => nextIngredient(item, k) === step);
}
function itemName(item) {
  if (!item)
    return "Empty hands";
  if (item.kind === "cup")
    return DRINKS[drinkId(item)]?.name || INGREDIENTS[item.steps.at(-1)] || "Empty cup";
  if (item.kind === "jug")
    return "Milk jug";
  return (item.ornament ? "Star " : "") + TREES[item.color].name + (item.kind === "seed" ? " seed" : "");
}
const heldActions = new Set(["Grind", "Water", "Chop", "Decorate"]);
class Station {
  constructor(world, x, y, type, arg) {
    Object.assign(this, {
      world,
      x,
      y,
      type,
      arg,
      item: null,
      state: "empty",
      progress: 0,
      duration: 0,
      milk: 3,
      pulse: 0,
      beat: 0
    });
    this.def = STATIONS[type];
  }
  get name() {
    return this.def.label?.(this) || this.def.name
  }
  action(p) {
    return this.def.action(this, p);
  }
  prompt(p) {
    const action = this.action(p);
    // Players may still prep ahead, but don't nudge them to alter a ready order.
    if (action === "Add" && this.world.orders.matchingTicket("window", p.held)) {
      const wanted = this.world.orders.rail.some(t =>
        t.drink && !t.gotDrink && nextIngredient(p.held, t.drink) === this.arg);
      if (!wanted) return;
    }
    return action;
  }
  grab(p) {
    const result = this.def.grab(this, p);
    if (result) {
      p.pop = .24;
      this.pulse = .25
    } else
      this.world.invalid(p, this.hint(p));
    return result;
  }
  work(p, dt, edge) {
    if (!this.def.work?.(this, p, dt, edge) && edge)
      this.world.invalid(p, this.hint(p));
  }
  update(dt) {
    this.pulse = Math.max(0, this.pulse - dt);
    this.def.update?.(this, dt)
  }
  hint(p) {
    return this.def.hint?.(this, p) || this.name
  }
  supply(p, item, sound) {
    if (p.held)
      return false;
    p.held = item;
    this.world.sound(sound);
    return true
  }
  take(p) {
    if (p.held || !this.item)
      return false;
    p.held = this.item;
    this.item = null;
    this.state = "empty";
    this.progress = 0;
    this.world.sound("grab");
    return true
  }
  put(p) {
    if (!p.held || this.item)
      return false;
    this.item = p.held;
    p.held = null;
    this.world.sound("drop");
    return true
  }
  start(state, duration) {
    this.state = state;
    this.duration = duration;
    this.progress = 0;
    this.beat = 0
  }
  advance(dt, sound, interval = .5) {
    this.progress = Math.min(this.duration, this.progress + dt);
    this.beat -= dt;
    if (this.beat <= 0) {
      this.beat = interval;
      this.world.sound(sound);
      if (sound === "chop" || sound === "water_loop")
        this.world.fx(sound === "chop" ? "chip" : "drop", this.x + .5, this.y + .4)
    }
    return this.progress + 1e-7 >= this.duration;
  }
  sparkle() {
    this.pulse = .35;
    this.world.fx("spark", this.x + .5, this.y + .3)
  }
}
const counterDef = {
  name: "Counter",
  action: (s, p) => s.item ? (!p.held && "Take") : (p.held && "Place"),
  grab: (s, p) => s.item ? s.take(p) : s.put(p),
  hint: (s, p) => s.item && p.held ? "Counter occupied · Free your hands" :
      s.item             ? "Grab " + itemName(s.item) :
      p.held             ? "Set down " + itemName(p.held) :
                           "Rest an item here"
};
function supplyDef(name, item, sound) {
  return {
    name, action: (s, p) => !p.held && "Take",
    grab: (s, p) => s.supply(p, item(s), sound),
    hint: (s, p) => p.held ? "Free your hands first" : "Take " + itemName(item(s))
  }
}
function drinkHint(w, item) {
  if (item?.kind !== "cup")
    return "Bring a filled cup first";
  if (!item.steps.length)
    return "Fill the cup first · R for recipes";
  // A finished drink can also be the start of a longer recipe.
  const next = w.orders.rail.filter(t => t.drink && !t.gotDrink)
      .map(t => nextIngredient(item, t.drink)).filter(Boolean);
  if (w.orders.matchingTicket("window", item)) {
    if (next.length)
      return "Serve at window or add " + INGREDIENTS[next[0]].toLowerCase();
    return "Take it to the café window";
  }
  if (!next.length && w.day.drinks.includes(drinkId(item)))
    return "No open ticket for this drink";
  const choices = new Set(next.length ? next : w.day.drinks.map(k => nextIngredient(item, k)).filter(Boolean));
  if (!choices.size)
    return "Check the recipe with R";
  if (choices.has("cinnamon"))
    return "Add cinnamon at the bottom counter";
  const names = [...choices].map(step => INGREDIENTS[step].toLowerCase());
  return "Add " + names.join(" or ") + " next";
}
function serveHint(s, p) {
  if (!p.held)
    return s.type === "window" ? "Bring a finished drink" : "Bring a tree or combo drink";
  if (p.held.kind === "seed")
    return "Plant the seed in an empty pot";
  if (p.held.kind === "jug")
    return "Milk goes to the steamer or eggnog tap";
  if (p.held?.kind === "cup" && !s.action(p))
    return drinkHint(s.world, p.held);
  if (p.held?.kind === "tree") {
    if (s.type === "window")
      return "Take the tree to the sleigh dock";
    if (!s.action(p)) {
      const sameTree = s.world.orders.rail.some(t => !t.gotTree && t.tree === p.held.color);
      if (!sameTree) return "No open ticket for this tree";
      return p.held.ornament ? "This order needs a plain tree" : "Add a star at the ornament bench";
    }
  }
  return s.type === "window" ? "Serve a drink" : "Deliver to the sleigh";
}
const STATIONS = {
  counter: counterDef,
  floor: {
    ...counterDef,
    name: "Floor",
    action: (s, p) => s.item ? (!p.held && "Pick up") : (p.held && "Drop"),
    hint: (s, p) => s.item && p.held ? "Choose an empty floor tile" :
        s.item ? "Pick up " + itemName(s.item) : "Drop " + itemName(p.held) + " on the floor"
  },
  pass: {...counterDef, name: "The Pass"},
  cups: supplyDef("Cup stack", cup, "cup_take"),
  seeds: {
    ...supplyDef("Seed bin", s => seed(s.arg), "seed_take"),
    label: s => TREES[s.arg].name + " seeds"
  },
  cart: supplyDef("Milk cart", () => ({kind: "jug"}), "grab"),
  trash: {
    name: "Trash",
    action: (s, p) => p.held && (p.held.kind === "cup" && p.held.steps.length ? "Empty" : "Toss"),
    grab(s, p) {
      if (!p.held)
        return false;
      p.held = p.held.kind === "cup" && p.held.steps.length ? cup() : null;
      s.world.sound("drop");
      return true
    },
    hint: (s, p) => !p.held ? "Trash · Bring an unwanted item" :
        p.held.kind === "cup" && p.held.steps.length ? "Empty the cup" : "Discard " + itemName(p.held)
  },
  window: {
    name: "Serve window",
    action: (s, p) => s.world.orders.matchingTicket(s.type, p.held) && "Serve",
    grab: (s, p) => s.world.orders?.deliver("window", p),
    hint: serveHint
  },
  dock: {
    name: "Sleigh dock",
    action: (s, p) => s.world.orders.matchingTicket(s.type, p.held) && "Deliver",
    grab: (s, p) => s.world.orders?.deliver("dock", p),
    hint: serveHint
  },
  topping: {
    label: s => INGREDIENTS[s.arg],
    action: (s, p) => canAdd(s.world.day, p.held, s.arg) && "Add",
    grab: () => false,
    hint(s, p) {
      if (s.action(p) && !s.world.orders.matchingTicket("window", p.held))
        return "Add " + s.name;
      return drinkHint(s.world, p.held);
    },
    work(s, p, dt, edge) {
      if (!canAdd(s.world.day, p.held, s.arg))
        return false;
      if (edge) {
        p.held.steps.push(s.arg);
        p.pop = .24;
        s.sparkle();
        s.world.sound("topping")
      }
      return true;
    }
  }
};
const machineSpecs = {
  cocoa: ["Cocoa kettle", "kettle_fill"],
  espresso: ["Espresso machine", "espresso_grind"],
  steamedMilk: ["Milk steamer", "steam_hiss"],
  eggnog: ["Eggnog tap", "milk_pour"]
};
function usesMilk(s) {
  return s.world.day.milk && ["steamedMilk", "eggnog"].includes(s.type)
}
function startBrew(s) {
  if (usesMilk(s))
    s.milk--;
  s.start("brewing", TIMINGS[s.type]);
}
function brew(s, dt) {
  if (s.advance(dt, machineSpecs[s.type][1], .52)) {
    s.item.steps.push(s.type);
    s.state = "ready";
    s.sparkle();
    s.world.sound("ding");
    if (s.type === "espresso")
      s.world.sound("espresso_hiss");
  }
}
for (const [type, [name]] of Object.entries(machineSpecs)) {
  STATIONS[type] = {
    name,
    action(s, p) {
      if (usesMilk(s) && p.held?.kind === "jug" && s.milk < 3) return "Refill";
      if (s.state === "waitingForMilk") return !p.held && "Take cup back";
      if (s.state === "ready") return !p.held && "Take";
      if (s.state === "brewing") return type === "espresso" && "Grind";
      return canAdd(s.world.day, p.held, type) && "Place";
    },
    grab(s, p) {
      if (usesMilk(s) && p.held?.kind === "jug" && s.milk < 3) {
        p.held = null;
        s.milk = 3;
        s.world.sound("milk_pour");
        if (s.state === "waitingForMilk")
          startBrew(s);
        return true
      }
      if (s.state === "ready" || s.state === "waitingForMilk")
        return s.take(p);
      if (s.state !== "empty" || !canAdd(s.world.day, p.held, s.type) || !s.put(p))
        return false;
      if (usesMilk(s) && !s.milk) {
        s.state = "waitingForMilk";
        s.world.say(p, s.hint(p), true);
      } else
        startBrew(s);
      return true;
    },
    work(s, p, dt) {
      if (type !== "espresso" || s.state !== "brewing")
        return false;
      p.tool = "espresso";
      brew(s, dt);
      return true
    },
    update(s, dt) {
      if (type !== "espresso" && s.state === "brewing")
        brew(s, dt)
    },
    hint(s, p) {
      if (usesMilk(s) && p.held?.kind === "jug")
        return s.milk < 3 ? "Refill the " + name.toLowerCase() : "Milk already full";
      if (s.state === "waitingForMilk")
        return "Bring a milk jug from " + TREE_SHOP_NAME;
      if (s.state === "ready" && p.held)
        return "Cup ready · Free your hands to take it";
      if (s.state === "ready")
        return type === "eggnog" ? "Pick up, then add cinnamon" : "Pick up cup";
      if (s.state === "brewing")
        return type === "espresso" ? "Hold to grind" : "Brewing…";
      if (p.held && p.held.kind !== "cup")
        return "Bring a cup first";
      if (type === "steamedMilk" && !p.held?.steps.length)
        return "Start with a cup of espresso";
      if (p.held && !s.action(p))
        return drinkHint(s.world, p.held);
      if (usesMilk(s) && !s.milk)
        return "Place cup, then fetch a milk jug";
      return type === "eggnog" ? "Eggnog tap · Place an empty cup" : "Place a cup";
    }
  };
}
function harvestTree(s, p) {
  p.held = tree(s.item.color);
  p.pop = .35;
  p.chopTap = null;
  s.item = null;
  s.state = "empty";
  s.progress = 0;
  s.sparkle();
  s.world.sound("chop_done");
  s.world.sound("tree_pickup");
}

// The axe lands on each whole beat. Rendering and scoring use the same simulation clock.
function chopBeatDistance(s, time) {
  const beats = (time - s.chopBeatOrigin) / CHOP_RHYTHM.beat;
  return Math.abs(beats - Math.round(beats)) * CHOP_RHYTHM.beat;
}

function finishChopTap(s, p, pressedAt) {
  const heldTime = s.world.elapsed - pressedAt;
  if (p.held || s.state !== "grown" || heldTime > CHOP_RHYTHM.maxTap + 1e-7) return;
  const {beat, tolerance, swings} = CHOP_RHYTHM;
  const gap = pressedAt - s.lastChopTap;
  s.lastChopTap = pressedAt;
  if (gap >= 2 * beat - 1e-7)
    s.chopBeatOrigin = pressedAt; // First tap, or starting again after a rest.
  else if (gap < beat - 2 * tolerance || chopBeatDistance(s, pressedAt) > tolerance)
    return;

  // Held frames have already advanced the pot. A timed swing earns one quarter in total.
  s.progress = Math.min(s.duration, s.progress + Math.max(0, s.duration / swings - heldTime));
  s.pulse = .25;
  if (s.progress + 1e-7 >= s.duration) harvestTree(s, p);
}

STATIONS.pot = {
  name: "Tree pot",
  action(s, p) {
    if (s.state === "empty") return p.held?.kind === "seed" && "Plant";
    return !p.held && ({seeded: "Water", grown: "Chop"})[s.state];
  },
  grab(s, p) {
    if (s.state !== "empty" || p.held?.kind !== "seed")
      return false;
    s.item = p.held;
    p.held = null;
    s.start("seeded", TIMINGS.water);
    s.world.sound("plant");
    return true;
  },
  work(s, p, dt, pressed) {
    if (p.held)
      return false;
    if (s.state === "seeded") {
      p.tool = "water";
      if (s.advance(dt, "water_loop", .4)) {
        s.start("growing", TIMINGS.grow);
        s.world.sound("water_done");
        s.world.sound("grow");
        s.sparkle()
      }
      return true;
    }
    if (s.state === "grown") {
      p.tool = "axe";
      if (pressed) {
        p.chopTap = {pot: s, at: s.world.elapsed};
        s.beat = 0;
      }
      if (s.beat <= dt) p.axeSwingUntil = s.world.elapsed + .18;
      if (s.advance(dt, "chop", CHOP_RHYTHM.beat)) harvestTree(s, p);
      return true;
    }
    return false;
  },
  update(s, dt) {
    if (s.state === "growing") {
      s.progress += dt;
      if (s.progress >= s.duration) {
        s.start("grown", TIMINGS.chop);
        s.chopBeatOrigin = s.world.elapsed;
        s.lastChopTap = -Infinity;
        s.sparkle();
        s.world.sound("ding")
      }
    }
  },
  hint: (s, p) => p.held && (s.state === "seeded" || s.state === "grown") ? "Free your hands first" : ({
    empty: "Plant a seed",
    seeded: "Hold to water",
    growing: "Growing…",
    grown: "Hold or tap with the axe"
  })[s.state]
};
STATIONS.bench = {
  name: "Ornament bench",
  action(s, p) {
    if (s.state === "decorating") return "Decorate";
    if (s.state === "ready") return !p.held && "Take";
    return p.held?.kind === "tree" && !p.held.ornament && "Place";
  },
  grab(s, p) {
    if (s.state === "ready")
      return s.take(p);
    if (p.held?.kind !== "tree" || p.held.ornament || !s.put(p))
      return false;
    s.start("decorating", TIMINGS.ornament);
    return true;
  },
  work(s, p, dt) {
    if (s.state !== "decorating")
      return false;
    p.tool = "ornament";
    if (s.advance(dt, "ornament")) {
      s.item.ornament = true;
      s.state = "ready";
      s.sparkle();
      s.world.sound("ding")
    }
    return true;
  },
  hint: (s, p) => s.state === "ready" ? (p.held ? "Free your hands to take the tree" : "Pick up star tree") :
      s.state === "decorating"         ? "Hold to decorate" :
      p.held?.ornament                 ? "This tree already has a star" :
                                         "Place a plain tree"
};
function buildStations(world) {
  const d = world.day, required = new Set(d.drinks.flatMap(k => DRINKS[k].steps));
  let potCount = 0;
  const extras = new Map();
  function add(x, y, type, arg) {
    extras.set(stationKey(x, y), [type, arg])
  }
  // DECISION: extend the corner cup stack one counter so it has a reachable front edge.
  add(2, 1, "cups");
  if (required.has("eggnog"))
    add(9, 1, "eggnog");
  // Extra counter slots keep every earlier recipe available as the pantry grows.
  for (const [ingredient, x, y] of [
           ["marshmallow", 1, 2], ["gingerbread", 1, 3], ["peppermint", 2, 10], ["whip", 3, 10],
           ["cinnamon", 5, 10]]) {
    if (required.has(ingredient))
      add(x, y, "topping", ingredient);
  }
  d.trees.forEach((color, i) => add(12 + 2 * i, 1, "seeds", color));
  if (d.ornaments)
    add(14, 10, "bench");
  if (d.milk)
    add(12, 10, "cart");
  MAP.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === ".") {
      world.floor.set(stationKey(x, y), new Station(world, x, y, "floor"));
      return;
    }
    if (ch === "#")
      return;
    let type = ({
                 U: "cups",
                 K: "cocoa",
                 E: required.has("espresso") ? "espresso" : "counter",
                 M: required.has("steamedMilk") ? "steamedMilk" : "counter",
                 S: "window",
                 D: "dock",
                 "@": "pass",
                 X: "trash"
               })[ch] ||
        "counter";
    if (ch === "P") {
      if (potCount++ >= d.pots) {
        world.stations.set(stationKey(x, y), new Station(world, x, y, "idlePot"));
        return
      }
      type = "pot"
    }
    const [actual, arg] = extras.get(stationKey(x, y)) || [type];
    world.stations.set(stationKey(x, y), new Station(world, x, y, actual, arg));
  }));
}
STATIONS.idlePot = {
  ...counterDef,
  name: "Potting table"
};
