"use strict";
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const {test} = require("node:test");
const vm = require("node:vm");

// Load the browser scripts in their usual order, without starting the render loop.
const source = ["config", "core", "world", "stations", "orders", "guests", "scenes"]
    .map(name => readFileSync(join(__dirname, "../js", name + ".js"), "utf8")).join("\n");
const {World, DAYS, input, drinkId, tree, drinkCards, treeCards, gameMath} = vm.runInNewContext(
    source + "\n({World, DAYS, input, drinkId, tree, drinkCards, treeCards, gameMath: Math})", {
      innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, addEventListener() {},
      document: {
        addEventListener() {},
        getElementById: () => ({style: {}, getContext: () => ({setTransform() {}})})
      }
    });

function tap(w, x, y, fx, fy) {
  const p = w.players[0];
  Object.assign(p, {x: x + .5, y: y + .5, fx, fy});
  const station = w.station(p);
  const action = station.action(p);
  input.pressed.add("KeyF");
  p.interact(w, 1 / 60);
  input.clear();
  return action;
}

function frames(w, count) {
  for (let i = 0; i < count; i++) {
    w.tick(1 / 60);
    input.flush();
  }
}

function hold(w, count) {
  input.pressed.add("KeyF");
  input.held.add("KeyF");
  frames(w, count);
  input.held.clear();
  input.released.add("KeyF");
  frames(w, 1);
}

test("Each early batch serves both shops, with at least 12 seconds to finish", t => {
  const random = t.mock.method(gameMath, "random", () => 0);
  for (const [i, gaps] of [[0, [21, 24]], [1, [19, 22]], [2, [17, 20]]]) {
    const day = DAYS[i];
    assert.deepEqual([...day.orderGap], gaps);
    for (const roll of [0, .5, .99999]) {
      random.mock.mockImplementation(() => roll);
      const w = new World(day), times = [];
      for (let tick = 0; tick <= day.time * 60; tick++) {
        w.left = day.time - tick / 60;
        if (tick) w.orders.update(1 / 60);
        if (!w.orders.rail.length) continue;
        assert.deepEqual(Array.from(w.orders.rail, t => t.kind), ["drink", "tree"]);
        assert.ok(w.left >= 12);
        const gap = (tick - times.at(-1)) / 60;
        if (times.length) assert.ok(gap >= gaps[0] && gap <= gaps[1] + 1 / 60);
        times.push(tick);
        w.orders.rail.length = 0;
      }
      assert.equal(times.length, i === 2 || (i === 1 && roll === 0) ? 5 : 4);
    }
  }
  assert.ok(DAYS.slice(3).every(day => !day.paired));
});

test("Early pairs wait for two free slots and never slip into the final seconds", () => {
  const w = new World(DAYS[0]), orders = w.orders;
  for (let i = 0; i < 3; i++) orders.open();
  orders.next = 0;
  orders.update(0);
  assert.equal(orders.rail.length, 5);
  orders.rail.pop();
  orders.update(0);
  assert.equal(orders.rail.length, 6);
  orders.rail.length = 0;
  w.left = 11;
  orders.next = 0;
  orders.update(0);
  assert.equal(orders.rail.length + orders.pending.length, 0);
});

test("Chicken hats change only the one-star goal for the current shift", () => {
  const goals = [28, 35, 42, 70, 77, 91, 102, 105, 98, 108, 110, 150];
  for (const [i, day] of DAYS.entries()) {
    const original = [...day.stars];
    const assisted = new World(day, true, true), normal = new World(day);
    assert.deepEqual([...assisted.goals], [goals[i], ...original.slice(1)]);
    assert.deepEqual([...normal.goals], original);
    assisted.coins = goals[i] - 1;
    assert.equal(assisted.stars(), 0);
    normal.coins = assisted.coins = goals[i];
    assert.equal(normal.stars(), 0);
    assert.equal(assisted.stars(), 1);
    for (const index of [1, 2]) {
      assisted.coins = original[index] - 1;
      assert.equal(assisted.stars(), index);
      assisted.coins++;
      assert.equal(assisted.stars(), index + 1);
    }
  }
});

// Exercise the real transitions and persistence without a browser or rendering loop.
function session(storage = {}) {
  const save = readFileSync(join(__dirname, "../js/save.js"), "utf8");
  return vm.runInNewContext(source + "\n" + save + `
    let panel;
    card = (title, body, options) => { panel = {title, body, options}; };
    startReadingHold = () => {};
    ({Save, Game, DAYS, input, startShift, enterDay, cookbookPages, cookbookSpread,
      panel: () => panel,
      choose: text => panel.options.find(o => o.text === text).action(),
      press: code => { input.pressed.add(code); Game.update(1/60); }})
  `, {
    innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, addEventListener() {},
    matchMedia: () => ({matches: false}),
    windBanner() {}, worldEffects() {},
    AudioEngine: {track() {}, play() {}, update() {}},
    localStorage: {getItem: key => storage[key], setItem: (key, value) => storage[key] = value},
    document: {
      addEventListener() {},
      getElementById: () => ({
        style: {}, replaceChildren() {}, getContext: () => ({setTransform() {}}),
        querySelectorAll: () => [{getContext() {}}, {getContext() {}}]
      })
    }
  });
}

test("Every day offers chicken hats on the second loss and shows the assisted goal", () => {
  const {Game, Save, choose, enterDay, panel, DAYS} = session();
  Save.start(false);
  for (const day of DAYS) {
    enterDay(day.day);
    choose("Open the shops");
    Game.go("results");
    assert.deepEqual(Array.from(panel().options, o => o.text), ["Try again", "Main menu"]);
    choose("Try again");
    Game.go("results");
    const offer = panel().body;
    choose("Wear the chicken hats!");
    const goal = Game.world.goals[0];
    assert.ok(offer.includes(`<strong>${goal} coins</strong> instead of ${day.stars[0]}`));
    Game.world.coins = goal;
    Game.go("results");
    assert.equal(Save.data.days[day.day].stars, 1);
    assert.equal(Save.data.days[day.day].chickenHats, true);
    assert.equal(Save.canWearHats(day), false);
  }
});

test("Second loss unlocks both choices across reloads and either retry until a win", () => {
  const storage = {}, first = session(storage);
  first.Save.start(true);
  for (let i = 1; i <= 2; i++) {
    first.startShift();
    first.Game.go("results");
    assert.equal(first.panel().options.length, i === 2 ? 3 : 2);
  }
  const {Game, Save, choose, enterDay, panel, DAYS} = session(storage);
  enterDay(1);
  choose("Open the shops");
  assert.equal(Game.scene, "hats");
  for (const hats of [true, false]) {
    choose(hats ? "Wear the chicken hats!" : "Try again normally");
    assert.equal(Game.world.chickenHats, hats);
    Game.go("results");
    assert.deepEqual(Array.from(panel().options, o => o.text),
                     ["Wear the chicken hats!", "Try again normally", "Main menu"]);
  }
  choose("Wear the chicken hats!");
  Game.world.coins = 28;
  Game.go("results");
  assert.equal(Save.data.days[1].stars, 1);
  assert.equal(Save.data.nextDay, 2);
  assert.deepEqual([...Save.data.gifts], [DAYS[0].gift]);
  assert.equal(session(storage).Save.canWearHats(DAYS[0]), false);
  enterDay(2);
  choose("Open the shops");
  assert.equal(Game.world.chickenHats, false);
});

test("Only a one-star win in hats gets a badge, and stronger wins keep it off", () => {
  for (const [coins, hats] of [[40, false], [70, true], [90, true]]) {
    const storage = {};
    const {Save, startShift, Game} = session(storage);
    Save.start(false);
    function finish(score, wearingHats) {
      startShift(wearingHats);
      Game.world.coins = score;
      Game.go("results");
      return session(storage).Save.data.days[1];
    }
    // Wearing the hats counts even when the normal one-star goal is met.
    assert.equal(finish(45, true).chickenHats, true);
    assert.equal(finish(0, false).chickenHats, true);
    assert.equal(finish(coins, hats).chickenHats, false);
    assert.equal(finish(28, true).chickenHats, false);
  }
});

test("Legacy one-star saves only get a badge below the normal goal", () => {
  const storage = {"sipsAndSaps.save.v1": JSON.stringify({
    version: 1, days: {1: {best: 30, stars: 1}, 2: {best: 50, stars: 1}}, gifts: []
  })};
  const {days} = session(storage).Save.data;
  assert.equal(days[1].chickenHats, true);
  assert.equal(days[2].chickenHats, false);
});

test("Old saves keep progress, failure counts stay separate and normal wins clear hats", () => {
  const storage = {"sipsAndSaps.save.v1": JSON.stringify({
    version: 1, days: {1: {best: 110, stars: 3}}, gifts: ["partridge"], started: true
  })};
  const {Save, DAYS} = session(storage);
  assert.equal(Save.data.nextDay, 2);
  for (const day of [1, 2, 1]) Save.recordResult(DAYS[day - 1], 0, 0);
  assert.ok(Save.canWearHats(DAYS[0]));
  assert.ok(!Save.canWearHats(DAYS[1]));
  Save.recordResult(DAYS[0], 40, 1);
  const reloaded = session(storage).Save;
  assert.equal(reloaded.data.days[1].best, 110);
  assert.equal(reloaded.data.days[1].stars, 3);
  assert.ok(!reloaded.canWearHats(DAYS[0]));
  assert.equal(reloaded.data.failures[2], 1);
  reloaded.start(false);
  assert.equal(Object.keys(reloaded.data.failures).length, 0);
});

test("The collection unlocks on reaching a day and keeps retired recipes", () => {
  const {cookbookPages, cookbookSpread, DAYS} = session();
  assert.equal(cookbookPages.length, 10);
  for (const entry of cookbookPages) {
    const locked = cookbookSpread(entry, entry.day - 1);
    assert.ok(!locked.includes(entry.name));
    assert.ok(locked.includes("Discover on Day " + entry.day));
    assert.ok(cookbookSpread(entry, entry.day).includes(entry.name));
    assert.ok(cookbookSpread(entry, 12).includes(entry.name));
  }
  const spruce = cookbookPages.find(p => p.seed === "green");
  assert.doesNotMatch(cookbookSpread(spruce, 4), /ornament bench/);
  assert.match(cookbookSpread(spruce, 5), /ornament bench/);
  assert.deepEqual(Array.from(DAYS.filter(d => d.newRecipe), d => d.day), [1, 2, 4, 6, 8, 10]);
});

test("R freezes the countdown, shift and guest timers and returns to the same world", () => {
  const {Game, startShift, press, panel} = session();
  startShift();
  const w = Game.world;
  Game.update(1);
  const distance = w.guests[0].distance;
  press("KeyR");
  Game.update(10);
  assert.equal(w.guests[0].distance, distance);
  press("KeyR");
  assert.equal(Game.scene, "countdown");
  assert.ok(Game.age < 1.1);
  Game.update(3);
  assert.equal(Game.scene, "play");
  const left = w.orders.rail[0].left;
  press("KeyR");
  assert.match(panel().body, /Both shops are paused/);
  Game.update(20);
  press("KeyR");
  assert.equal(Game.scene, "play");
  assert.equal(Game.world, w);
  assert.equal(w.elapsed, 0);
  assert.equal(w.orders.rail[0].left, left);
});

function sceneFrames(game, count) {
  for (let i = 0; i < count; i++) game.update(1 / 60);
}

test("Guests share the door, split along the bottom and reach both lines before play", () => {
  const {Game, startShift} = session();
  startShift();
  const w = Game.world;
  sceneFrames(Game, 16);
  const [cafe, saps] = w.guests;
  assert.equal(w.doorOpen, 1);
  assert.ok(cafe.age > 0 && saps.age < 0);
  assert.equal(Math.abs(cafe.distance), 0);
  sceneFrames(Game, 60);
  assert.equal(w.doorOpen, 0);
  assert.ok(cafe.distance < 0 && cafe.distance > -480);
  assert.ok(saps.distance > 0 && saps.distance < 480);
  sceneFrames(Game, 136);
  assert.equal(Game.scene, "countdown");
  assert.ok(cafe.waiting && saps.waiting);
  assert.ok(cafe.distance < -480 && saps.distance > 480);
  assert.ok(w.orders.rail.every(t => t.age === 0 && t.left === t.patience));
});

test("Only visible tickets enter, and guests step forward as the line clears", () => {
  const {Game, startShift} = session();
  startShift();
  Game.go("play");
  const w = Game.world;
  w.orders.rail.length = 0;
  for (let i = 0; i < 7; i++) w.orders.open("drink");
  const pending = w.orders.pending[0];
  sceneFrames(Game, 360);
  assert.equal(w.guests.length, 6);
  assert.ok(w.guests.every(g => g.waiting && g.ticket !== pending));
  assert.equal(new Set(w.guests.map(g => g.distance)).size, 6);
  const [front, second] = w.guests, before = second.distance;
  front.ticket.left = .01;
  sceneFrames(Game, 1);
  assert.ok(!w.guests.includes(front));
  assert.ok(second.distance < before && second.distance > front.distance);
  assert.equal(w.guests.at(-1).ticket, pending);
  assert.equal(Math.abs(w.guests.at(-1).distance), 0);
  sceneFrames(Game, 20);
  assert.equal(second.distance, front.distance);
});

test("A combo walks to the other shop without coming through the door again", () => {
  const {Game, startShift} = session();
  startShift();
  Game.go("play");
  const w = Game.world, combo = w.orders.open("combo");
  sceneFrames(Game, 300);
  const guest = w.guests.find(g => g.ticket === combo), dock = guest.distance;
  assert.ok(guest.waiting && dock > 480);
  combo.gotTree = true;
  sceneFrames(Game, 60);
  assert.ok(guest.distance < dock && guest.distance > 0);
  assert.equal(w.doorOpen, 0);
  sceneFrames(Game, 420);
  assert.ok(guest.waiting && guest.distance < -480);
  assert.equal(w.guests.length, 3);
});

test("Reduce motion puts guests in line immediately and keeps the door closed", () => {
  const {Game, Save, startShift} = session();
  Save.data.settings.reduceMotion = true;
  startShift();
  Game.update(1 / 60);
  assert.equal(Game.world.doorOpen, 0);
  assert.equal(Game.world.guests.length, 2);
  assert.ok(Game.world.guests.every(g => g.waiting && Math.abs(g.distance) > 480));
});

// Follow the printed ingredients using the actual counters, including the second
// machine for lattes and mochas. Only espresso requires a sustained press.
const counters = {
  Cocoa: [3, 2, 0, -1], Espresso: [5, 2, 0, -1], "Steamed milk": [7, 2, 0, -1],
  "Eggnog base": [9, 2, 0, -1], Marshmallow: [2, 2, -1, 0], Gingerbread: [2, 3, -1, 0],
  Peppermint: [2, 9, 0, 1], Whip: [3, 9, 0, 1], Cinnamon: [5, 9, 0, 1]
};
test("Every café card can be made in the printed order on each day it appears", () => {
  for (const day of DAYS) {
    const cards = [...drinkCards(day).matchAll(/<span>([^<]+)<\/span>/g)];
    assert.equal(cards.length, day.drinks.length);
    cards.forEach((card, i) => {
      const w = new World(day), p = w.players[0];
      const id = day.drinks[i];
      w.orders.rail[0].drink = id;
      tap(w, 2, 2, 0, -1);
      for (const ingredient of card[1].split(" → ")) {
        const pos = counters[ingredient];
        const action = tap(w, ...pos);
        if (action === "Add") continue;
        assert.equal(action, "Place", ingredient);
        if (ingredient === "Espresso") hold(w, 150);
        else frames(w, 180);
        assert.equal(tap(w, ...pos), "Take");
      }
      assert.equal(drinkId(p.held), id);
      assert.equal(tap(w, 2, 6, -1, 0), "Serve");
      assert.ok(w.coins > 0);
    });
  }
});

test("Every topping only prompts for a valid next ingredient on every café card", () => {
  for (const day of DAYS) {
    const w = new World(day), p = w.players[0];
    const toppings = [...w.stations.values()].filter(s => s.type === "topping");
    const cards = [...drinkCards(day).matchAll(/<span>([^<]+)<\/span>/g)];
    for (const [i, card] of cards.entries()) {
      w.orders.rail[0].drink = day.drinks[i];
      const steps = card[1].split(" → ");
      p.held = {kind: "cup", steps: []};
      for (const next of steps) {
        for (const s of toppings) {
          const hint = s.hint(p).toLowerCase();
          assert.equal(!!s.action(p), s.name === next);
          if (p.held.steps.length)
            assert.ok(hint.includes(next.toLowerCase()), day.title + " · " + card[1] + " · " + hint);
          else
            assert.match(hint, /fill the cup/);
        }
        const [x, y, fx, fy] = counters[next];
        const station = w.stations.get([x + fx, y + fy].join(","));
        p.held.steps.push(station.arg || station.type);
      }
      for (const s of toppings) assert.match(s.hint(p), /window/i);
    }
  }
});

test("A duplicate peppermint tap preserves the mocha and directs the player to whip", () => {
  const w = new World(DAYS[11]), p = w.players[0];
  w.orders.rail[0].drink = "pepMocha";
  p.held = {kind: "cup", steps: ["espresso", "cocoa"]};
  assert.equal(tap(w, ...counters.Peppermint), "Add");
  assert.match(w.station(p).hint(p), /whip/i);
  assert.ok(!tap(w, ...counters.Peppermint));
  assert.match(w.feedback[0], /whip/i);
  assert.deepEqual(p.held.steps, ["espresso", "cocoa", "peppermint"]);
  assert.equal(tap(w, ...counters.Whip), "Add");
  assert.match(w.station(p).hint(p), /window/i);
  assert.equal(tap(w, 2, 6, -1, 0), "Serve");
});

test("Empty hands, an empty cup and a tree never prompt the player to add cinnamon", () => {
  const w = new World(DAYS[11]), p = w.players[0];
  for (const item of [null, {kind: "cup", steps: []}, tree("blue")]) {
    p.held = item;
    assert.ok(!tap(w, ...counters.Cinnamon));
    assert.match(w.feedback[0], /cup/i);
    assert.doesNotMatch(w.feedback[0], /add cinnamon/i);
    assert.equal(p.held, item);
  }
});

test("Shared recipes follow outstanding drinks, including partially delivered combos", () => {
  const w = new World(DAYS[11]), p = w.players[0];
  w.orders.open("combo");
  const [single, , combo] = w.orders.rail;
  single.drink = "marshCocoa";
  combo.drink = "snowman";
  p.held = {kind: "cup", steps: ["cocoa", "marshmallow"]};
  const station = w.stations.get("1,2");
  assert.match(station.hint(p), /window.*whip/i);
  const whip = w.stations.get("3,10");
  assert.match(whip.hint(p), /window.*whip/i);
  assert.equal(whip.prompt(p), "Add");
  combo.gotDrink = true;
  assert.match(whip.hint(p), /window/i);
  assert.doesNotMatch(whip.hint(p), /whip/i);
  assert.ok(!whip.prompt(p));
  assert.equal(whip.action(p), "Add");
  combo.gotDrink = false;
  single.drink = "eggnog";
  assert.match(station.hint(p), /whip/i);
  combo.gotDrink = true;
  assert.match(station.hint(p), /no open ticket/i);
  p.held = {kind: "cup", steps: ["espresso"]};
  assert.match(station.hint(p), /steamed milk.*cocoa/i);
  single.drink = "gingerLatte";
  assert.match(station.hint(p), /steamed milk/i);
  assert.doesNotMatch(station.hint(p), /cocoa/i);
});

test("Either elf can retrieve a floor item intact, and a second drop cannot overwrite it", () => {
  const w = new World(DAYS[11]), [p, partner] = w.players;
  Object.assign(partner, {x: 5.5, y: 6.5, fx: -1, fy: 0});
  for (const item of [{kind: "cup", steps: ["espresso", "steamedMilk"]}, tree("pink", true),
                      {kind: "jug"}, {kind: "seed", color: "blue"}]) {
    p.held = item;
    assert.equal(tap(w, 3, 6, 1, 0), "Drop");
    assert.equal(p.held, null);
    assert.equal(w.station(partner).prompt(partner), "Pick up");
    const other = p.held = tree("green");
    tap(w, 3, 6, 1, 0);
    assert.equal(p.held, other);
    input.pressed.add("KeyK");
    frames(w, 1);
    assert.equal(partner.held, item);
    assert.equal(w.floor.get("4,6").item, null);
    partner.held = null;
  }
});

test("Elves can walk through dropped items and pick them up underfoot", () => {
  const w = new World(DAYS[0]), p = w.players[0];
  const item = p.held = tree("green");
  tap(w, 3, 6, 1, 0);
  input.held.add("KeyD");
  frames(w, 28);
  input.clear();
  assert.ok(p.x > 5);
  assert.equal(p.held, null);
  assert.equal(tap(w, 4, 6, 1, 0), "Pick up");
  assert.equal(p.held, item);
  assert.equal(w.floor.get("4,6").item, null);
});

test("Floor pickups respect a usable station ahead and trash still empties cups", () => {
  const w = new World(DAYS[0]), p = w.players[0];
  const drink = p.held = {kind: "cup", steps: ["cocoa"]};
  tap(w, 2, 3, 0, -1);
  assert.equal(tap(w, 2, 2, 0, -1), "Take");
  assert.equal(p.held.steps.length, 0);
  assert.equal(w.floor.get("2,2").item, drink);
  assert.equal(tap(w, 9, 9, 0, 1), "Toss");
  assert.equal(tap(w, 2, 2, 1, 0), "Pick up");
  assert.equal(p.held, drink);
  assert.equal(tap(w, 9, 9, 0, 1), "Empty");
  assert.equal(p.held.steps.length, 0);
});

test("Station feedback clears when the target or the machine changes", () => {
  const w = new World(DAYS[11]), [p, partner] = w.players;
  input.pressed.add("KeyF");
  frames(w, 1);
  assert.match(w.feedback[0], /face a station/i);
  Object.assign(p, {x: 5.5, y: 9.5, fx: 0, fy: 1});
  frames(w, 1);
  assert.ok(w.feedbackTime[0] <= 0);
  const machine = w.stations.get("9,1");
  machine.milk = 0;
  p.held = {kind: "cup", steps: []};
  tap(w, ...counters["Eggnog base"]);
  assert.match(w.feedback[0], /milk jug/i);
  partner.held = {kind: "jug"};
  assert.ok(machine.grab(partner));
  frames(w, 1);
  assert.ok(w.feedbackTime[0] <= 0);
  assert.match(machine.hint(p), /brewing/i);
});

test("Full hands, incompatible drinks and full milk tanks get actionable hints", () => {
  const w = new World(DAYS[11]), p = w.players[0];
  p.held = {kind: "jug"};
  for (const name of ["Steamed milk", "Eggnog base"]) {
    assert.ok(!tap(w, ...counters[name]));
    assert.match(w.feedback[0], /milk already full/i);
    assert.equal(p.held.kind, "jug");
  }
  p.held = {kind: "cup", steps: []};
  assert.ok(!tap(w, ...counters["Steamed milk"]));
  assert.match(w.feedback[0], /espresso/i);
  p.held.steps.push("eggnog");
  assert.ok(!tap(w, ...counters.Cocoa));
  assert.match(w.feedback[0], /cinnamon/i);
  assert.equal(tap(w, 4, 9, 0, 1), "Place");
  tap(w, 2, 2, 0, -1);
  assert.ok(!tap(w, 4, 9, 0, 1));
  assert.match(w.feedback[0], /occupied/i);
  p.held = tree("green", true);
  assert.ok(!tap(w, 14, 9, 0, 1));
  assert.match(w.feedback[0], /already has a star/i);
});

test("Every pictured seed grows the matching tree with either chopping method", () => {
  for (const day of DAYS) {
    const cards = treeCards(day);
    assert.equal(cards.includes("Star orders only"), day.ornaments);
    for (const [i, color] of day.trees.entries()) {
      assert.ok(cards.includes('data-sprite="bin' + color + '"'));
      for (const ornament of day.ornaments ? [false, true] : [false]) {
        for (const timed of [false, true]) {
          const w = new World(day), p = w.players[0];
          Object.assign(w.orders.rail[1], {tree: color, ornament});
          tap(w, 12 + 2 * i, 2, 0, -1);
          assert.equal(p.held.color, color);
          Object.assign(p, {x: 12.5, y: 2.5, fx: 0, fy: 1});
          hold(w, 180);
          frames(w, 121);
          if (timed) {
            for (let swing = 0; swing < 4; swing++) {
              hold(w, 3);
              frames(w, 26);
            }
          } else hold(w, 120);
          assert.equal(p.held.kind, "tree");
          if (ornament) {
            assert.ok(!tap(w, 18, 6, 1, 0));
            Object.assign(p, {x: 14.5, y: 9.5, fx: 0, fy: 1});
            hold(w, 90);
            assert.equal(tap(w, 14, 9, 0, 1), "Take");
          }
          assert.equal(tap(w, 18, 6, 1, 0), "Deliver");
          assert.ok(w.coins > 0);
        }
      }
    }
  }
});

function pour(w) {
  assert.equal(tap(w, 2, 2, 0, -1), "Take");
  assert.equal(tap(w, 9, 2, 0, -1), "Place");
  for (let frame = 0; frame < 180; frame++) w.tick(1 / 60);
  assert.equal(tap(w, 9, 2, 0, -1), "Take");
  assert.equal(drinkId(w.players[0].held), undefined);
}

for (const day of DAYS.slice(7)) {
  test("Day " + day.day + " eggnog requires cinnamon before window service", () => {
    const w = new World(day), p = w.players[0];
    w.orders.rail[0].drink = "eggnog";
    pour(w);
    assert.ok(!tap(w, 2, 6, -1, 0));
    assert.match(w.feedback[0], /cinnamon/i);
    assert.equal(w.coins, 0);
    assert.equal(tap(w, 5, 9, 0, 1), "Add");
    assert.equal(drinkId(p.held), "eggnog");
    assert.ok(!tap(w, 18, 6, 1, 0));
    assert.match(w.feedback[0], /window/i);
    assert.equal(tap(w, 2, 6, -1, 0), "Serve");
    assert.equal(p.held, null);
    assert.ok(w.coins > 0);
  });
}

test("Combo drinks go to the café window and trees go to the dock in either order", () => {
  for (const treeFirst of [true, false]) {
    const w = new World(DAYS[7]), p = w.players[0];
    w.orders.rail = [];
    w.orders.open("combo");
    const combo = w.orders.rail[0];
    combo.drink = "eggnog";
    function deliverTree() {
      p.held = tree(combo.tree, combo.ornament);
      assert.ok(!tap(w, 2, 6, -1, 0));
      assert.equal(tap(w, 18, 6, 1, 0), "Deliver");
    }
    if (treeFirst) deliverTree();
    pour(w);
    tap(w, 5, 9, 0, 1);
    assert.match(w.station(p).hint(p), /window/i);
    assert.equal(w.coins, 0);
    assert.equal(tap(w, 2, 6, -1, 0), "Serve");
    assert.equal(combo.gotDrink, true);
    if (!treeFirst) {
      assert.equal(w.coins, 0);
      deliverTree();
    }
    assert.equal(w.orders.rail.length, 0);
    assert.equal(w.streak, 1);
    assert.ok(w.coins > 0);
  }
});

test("Day 12 gives each combo 67.5 seconds, including queued tickets", () => {
  const w = new World(DAYS[11]), orders = w.orders;
  const sounds = [];
  w.sound = id => sounds.push(id);
  orders.next = Infinity;
  for (const kind of ["combo", "combo", "drink", "tree", "combo"]) orders.open(kind);
  const [drink, treeOrder, combo] = orders.rail, queued = orders.pending[0];
  assert.equal(drink.left, 45);
  assert.equal(treeOrder.left, 45);
  assert.equal(combo.left, 67.5);
  orders.update(45);
  assert.equal(orders.rail.length, 3);
  assert.equal(combo.left, 22.5);
  assert.equal(queued.left, 67.5);
  assert.ok(!sounds.includes("ticket_warn"));
  orders.update(6);
  assert.ok(sounds.includes("ticket_warn"));
  orders.update(16.5);
  assert.equal(orders.rail.length, 1);
  assert.equal(orders.rail[0], queued);
});

test("A wave adds at most two combos and respects all three active slots", t => {
  t.mock.method(gameMath, "random", () => 0); // Every eligible roll requests a combo.
  for (const day of DAYS.filter(d => d.waves)) {
    for (const [existing, expected] of [2, 2, 1, 0].entries()) {
      const {orders} = new World(day);
      orders.rail = [];
      for (let i = 0; i < existing; i++) orders.open("combo");
      if (existing) orders.rail[0].gotTree = true;
      orders.next = 0;
      orders.update(0);
      const batch = orders.rail.slice(existing);
      assert.equal(batch.length, 3);
      assert.equal(batch.filter(t => t.kind === "combo").length, expected);
      for (const ticket of batch) {
        const combo = ticket.kind === "combo";
        assert.equal(ticket.left, day.patience * (combo ? 1.5 : 1));
        assert.equal(!!ticket.tree && !!ticket.drink, combo);
        assert.ok(ticket.tree || ticket.drink);
      }
    }
  }
});

test("A batch split across the rail and queue keeps its two-combo limit", t => {
  t.mock.method(gameMath, "random", () => 0);
  const {orders} = new World(DAYS[11]);
  for (let i = 0; i < 3; i++) orders.open("tree");
  orders.next = 0;
  orders.update(0);
  assert.equal(orders.rail.at(-1).kind, "combo");
  assert.deepEqual(Array.from(orders.pending, t => t.kind), ["combo", "drink"]);
  orders.rail.length = 0;
  orders.next = 0;
  orders.update(0);
  // A delayed wave and a fresh one can arrive in the same frame.
  assert.equal(orders.rail.length, 5);
  assert.equal(orders.rail.filter(t => t.kind === "combo").length, 2);
  orders.rail.length = 0;
  orders.next = 0;
  orders.update(0);
  assert.equal(orders.rail.filter(t => t.kind === "combo").length, 2);
});

test("Queued cards only count against the next wave when they appear together", t => {
  t.mock.method(gameMath, "random", () => 0);
  const {orders} = new World(DAYS[11]);
  for (let i = 0; i < 4; i++) orders.open("tree");
  orders.next = 0;
  orders.update(0);
  assert.deepEqual(Array.from(orders.pending, t => t.kind), ["combo", "combo", "drink"]);
  orders.rail.length = 2;
  orders.next = 0;
  orders.update(0);
  assert.equal(orders.rail.filter(t => t.kind === "combo").length, 2);
  assert.equal(orders.rail.at(-1).kind, "tree");
  assert.deepEqual(Array.from(orders.pending, t => t.kind), ["combo", "combo"]);
});

test("Waves cap combos at three even when half-filled or queued, then reopen a slot", () => {
  const w = new World(DAYS[11]), orders = w.orders;
  orders.next = Infinity;
  for (const kind of ["combo", "tree", "drink", "combo"]) orders.open(kind);
  const first = orders.rail[2];
  first.gotDrink = true;
  for (let i = 0; i < 3; i++) orders.open("combo");
  assert.equal(orders.pending.length, 3);
  orders.update(45);
  assert.equal(orders.rail.filter(t => t.kind === "combo").length, 3);
  assert.equal(orders.pending.length, 0);
  const [combo, drink, plainTree] = orders.rail.slice(-3);
  assert.equal(combo.left, 67.5);
  assert.equal(drink.kind, "drink");
  assert.ok(drink.drink && !drink.tree && !drink.ornament);
  assert.equal(plainTree.kind, "tree");
  assert.ok(plainTree.tree && !plainTree.drink);
  assert.equal(drink.left, 45);
  assert.equal(plainTree.patience, 45);
  w.players[0].held = tree(first.tree, first.ornament);
  assert.equal(tap(w, 18, 6, 1, 0), "Deliver");
  assert.ok(!orders.rail.includes(first));
  orders.open("combo");
  assert.equal(orders.rail.at(-1).kind, "combo");
});

test("A queued combo keeps both items if a slot opens before it appears", () => {
  const w = new World(DAYS[11]), orders = w.orders;
  for (const kind of ["combo", "combo", "combo", "drink", "combo"]) orders.open(kind);
  const waiting = orders.pending[0];
  orders.rail[2].left = .1;
  orders.update(.2);
  assert.equal(orders.rail.at(-1), waiting);
  assert.ok(waiting.tree && waiting.drink);
  assert.equal(waiting.left, 67.5);
});

test("Both elves can complete a combo in one frame, with tips based on its own timer", () => {
  const w = new World(DAYS[11]), [cafe, saps] = w.players;
  w.orders.rail = [];
  w.orders.open("combo");
  const combo = w.orders.rail[0];
  Object.assign(combo, {drink: "eggnog", tree: "green", ornament: false});
  w.orders.next = Infinity;
  w.orders.update(67.5 / 4); // Three quarters of the timer remain, earning a 25% tip.
  Object.assign(cafe, {x: 2.5, y: 6.5, fx: -1, held: {kind: "cup", steps: ["eggnog", "cinnamon"]}});
  Object.assign(saps, {x: 18.5, y: 6.5, fx: 1, held: tree("green")});
  input.pressed.add("KeyF");
  input.pressed.add("KeyK");
  frames(w, 1);
  assert.equal(cafe.held, null);
  assert.equal(saps.held, null);
  assert.equal(w.coins, Math.round(45 * 1.25));
  assert.equal(w.streak, 1);
  assert.equal(w.orders.rail.length, 0);
});

test("Matching drinks fill separate combo halves, including at the original dock", () => {
  const w = new World(DAYS[11]), p = w.players[0];
  w.orders.rail = [];
  for (let i = 0; i < 2; i++) {
    w.orders.open("combo");
    w.orders.rail[i].drink = "eggnog";
  }
  const drink = () => ({kind: "cup", steps: ["eggnog", "cinnamon"]});
  p.held = drink();
  assert.equal(tap(w, 2, 6, -1, 0), "Serve");
  assert.ok(w.orders.rail[0].gotDrink && !w.orders.rail[1].gotDrink);
  p.held = drink();
  assert.equal(tap(w, 18, 6, 1, 0), "Deliver");
  assert.ok(w.orders.rail[1].gotDrink);
  p.held = drink();
  assert.ok(!tap(w, 2, 6, -1, 0));
  assert.ok(p.held);
  assert.equal(w.coins, 0);
});

test("The café saves the urgent mocha single before a matching combo", () => {
  const w = new World(DAYS[11]), p = w.players[0];
  w.orders.rail = [];
  w.orders.open("combo");
  w.orders.open("drink");
  const [combo, single] = w.orders.rail;
  Object.assign(combo, {drink: "pepMocha", left: 23.5});
  Object.assign(single, {drink: "pepMocha", left: 1.1});
  p.held = {kind: "cup", steps: ["espresso", "cocoa", "peppermint", "whip"]};
  assert.equal(w.orders.matchingTicket("dock", p.held), combo);
  assert.equal(tap(w, 2, 6, -1, 0), "Serve");
  assert.ok(single.gotDrink && !combo.gotDrink);
  w.orders.update(2);
  assert.equal(w.streak, 1);
  assert.equal(w.departures.length, 0);
});

test("The dock prioritizes seconds remaining among matching, undelivered trees", () => {
  const w = new World(DAYS[11]), p = w.players[0];
  w.orders.rail = [];
  for (const kind of ["combo", "tree", "combo"]) w.orders.open(kind);
  const [first, single, last] = w.orders.rail;
  for (const t of w.orders.rail) Object.assign(t, {tree: "green", ornament: true});
  first.left = 12;
  single.left = 10;
  last.left = 4;
  p.held = tree("green", true);
  assert.equal(tap(w, 18, 6, 1, 0), "Deliver");
  assert.ok(last.gotTree);
  p.held = tree("green", true);
  assert.equal(tap(w, 18, 6, 1, 0), "Deliver");
  assert.ok(single.gotTree && !first.gotTree);
  assert.equal(w.streak, 1);
});

test("Rejected trees keep their decorations and explain the missing step or order", () => {
  const w = new World(DAYS[11]), p = w.players[0];
  w.orders.rail = [];
  w.orders.open("combo");
  const combo = w.orders.rail[0];
  Object.assign(combo, {tree: "green", ornament: true});
  function reject(item, message) {
    p.held = item;
    assert.ok(!tap(w, 18, 6, 1, 0));
    assert.match(w.feedback[0], message);
    assert.equal(p.held, item);
    assert.equal(w.coins, 0);
  }
  reject(tree("green"), /star.*ornament bench/i);
  reject(tree("pink"), /no open ticket/i);
  combo.ornament = false;
  reject(tree("green", true), /plain tree/i);
  p.held = tree("green");
  assert.equal(tap(w, 18, 6, 1, 0), "Deliver");
  reject(tree("green", true), /no open ticket/i);
});

test("After three eggnog pours a cup can wait for milk and resume on refill", () => {
  const w = new World(DAYS[7]);
  for (let i = 0; i < 3; i++) {
    pour(w);
    assert.equal(tap(w, 9, 9, 0, 1), "Empty");
    assert.equal(tap(w, 9, 9, 0, 1), "Toss");
  }
  tap(w, 2, 2, 0, -1);
  const tapStation = w.stations.get("9,1"), p = w.players[0], cup = p.held;
  assert.equal(tap(w, 9, 2, 0, -1), "Place");
  assert.equal(p.held, null);
  assert.match(w.feedback[0], /milk jug/i);
  frames(w, 190);
  assert.equal(tapStation.milk, 0);
  assert.equal(cup.steps.length, 0);
  assert.equal(tap(w, 9, 2, 0, -1), "Take cup back");
  assert.equal(p.held, cup);
  assert.equal(tap(w, 9, 2, 0, -1), "Place");
  tap(w, 12, 9, 0, 1);
  assert.equal(tap(w, 9, 2, 0, -1), "Refill");
  assert.equal(tapStation.milk, 2);
  frames(w, 180);
  assert.equal(tap(w, 9, 2, 0, -1), "Take");
  assert.equal(p.held, cup);
  assert.equal(tap(w, 5, 9, 0, 1), "Add");
  assert.equal(drinkId(p.held), "eggnog");
  tap(w, 9, 9, 0, 1);
  tap(w, 9, 9, 0, 1);
  pour(w);
});

test("The steamer keeps the espresso while the second elf refills it", () => {
  const w = new World(DAYS[7]), [cafe, saps] = w.players;
  const steamer = w.stations.get("7,1");
  steamer.milk = 0;
  cafe.held = {kind: "cup", steps: ["espresso"]};
  assert.equal(tap(w, 7, 2, 0, -1), "Place");
  saps.held = {kind: "jug"};
  assert.ok(steamer.grab(saps));
  assert.equal(saps.held, null);
  frames(w, 180);
  assert.equal(tap(w, 7, 2, 0, -1), "Take");
  assert.deepEqual(cafe.held.steps, ["espresso", "steamedMilk"]);
  assert.equal(steamer.milk, 2);
});

test("A full gust cannot push an elf from cinnamon onto the café trash", () => {
  for (const sign of [-1, 1]) {
    const w = new World(DAYS[11]), p = w.players[0];
    Object.assign(p, {x: 5.5, y: 9.5, fx: 0, fy: 1});
    assert.equal(w.station(p).arg, "cinnamon");
    w.windAt = 0;
    w.windSign = sign;
    for (let i = 0; i < 55; i++) {
      frames(w, 1);
      assert.notEqual(w.station(p).type, "trash");
    }
    assert.ok((p.x - 5.5) * sign > 1.5);
  }
});

test("Both elves get a two-second warning before each alternating push", () => {
  for (const day of DAYS.slice(10)) {
    const w = new World(day);
    for (const sign of [1, -1]) {
      const start = w.windAt;
      const before = w.players.map(p => p.x);
      const advanceTo = time => {
        while (w.elapsed < time) w.tick(1 / 60);
      };
      advanceTo(start - 2.05);
      assert.ok(!w.windWarned);
      advanceTo(start - 1.95);
      assert.ok(w.windWarned);
      assert.equal(w.windSign, sign);
      advanceTo(start - .05);
      w.players.forEach((p, i) => assert.equal(p.x, before[i]));
      advanceTo(start + .1);
      assert.ok(w.blowing);
      w.players.forEach((p, i) => assert.ok((p.x - before[i]) * sign > 0));
      advanceTo(start + .9);
      assert.ok(!w.blowing && !w.windWarned);
      assert.equal(w.gust, 0);
    }
  }
});
