"use strict";
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const {test} = require("node:test");
const vm = require("node:vm");

// Load the browser scripts in their usual order, without starting the render loop.
const source = ["config", "core", "world", "stations", "orders", "scenes"]
    .map(name => readFileSync(join(__dirname, "../js", name + ".js"), "utf8")).join("\n");
const {World, DAYS, input, drinkId, tree, drinkCards, treeCards} = vm.runInNewContext(
    source + "\n({World, DAYS, input, drinkId, tree, drinkCards, treeCards})", {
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
  for (let i = 0; i < 5; i++) orders.open("combo");
  const [drink, treeOrder, combo] = orders.rail, queued = orders.pending[0];
  assert.equal(drink.left, 45);
  assert.equal(treeOrder.left, 45);
  assert.equal(combo.left, 67.5);
  orders.update(45);
  assert.equal(orders.rail.length, 5);
  assert.equal(combo.left, 22.5);
  assert.equal(queued.left, 67.5);
  assert.ok(!sounds.includes("ticket_warn"));
  orders.update(6);
  assert.ok(sounds.includes("ticket_warn"));
  orders.update(16.5);
  assert.equal(orders.rail.length, 1);
  assert.equal(orders.rail[0], queued);
});

test("Both elves can complete a combo in one frame, with tips based on its own timer", () => {
  const w = new World(DAYS[11]), [cafe, nursery] = w.players;
  w.orders.rail = [];
  w.orders.open("combo");
  const combo = w.orders.rail[0];
  Object.assign(combo, {drink: "eggnog", tree: "green", ornament: false});
  w.orders.next = Infinity;
  w.orders.update(67.5 / 4); // Three quarters of the timer remain, earning a 25% tip.
  Object.assign(cafe, {x: 2.5, y: 6.5, fx: -1, held: {kind: "cup", steps: ["eggnog", "cinnamon"]}});
  Object.assign(nursery, {x: 18.5, y: 6.5, fx: 1, held: tree("green")});
  input.pressed.add("KeyF");
  input.pressed.add("KeyK");
  frames(w, 1);
  assert.equal(cafe.held, null);
  assert.equal(nursery.held, null);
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
  const w = new World(DAYS[7]), [cafe, nursery] = w.players;
  const steamer = w.stations.get("7,1");
  steamer.milk = 0;
  cafe.held = {kind: "cup", steps: ["espresso"]};
  assert.equal(tap(w, 7, 2, 0, -1), "Place");
  nursery.held = {kind: "jug"};
  assert.ok(steamer.grab(nursery));
  assert.equal(nursery.held, null);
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
