"use strict";
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const {test} = require("node:test");
const vm = require("node:vm");

// Load the browser scripts in their usual order, without starting the render loop.
const source = ["config", "core", "world", "stations", "orders"]
    .map(name => readFileSync(join(__dirname, "../js", name + ".js"), "utf8")).join("\n");
const {World, DAYS, input, drinkId, tree} = vm.runInNewContext(
    source + "\n({World, DAYS, input, drinkId, tree})", {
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

test("Eggnog combos use the dock, in either delivery order", () => {
  for (const treeFirst of [true, false]) {
    const w = new World(DAYS[7]), p = w.players[0];
    w.orders.rail = [];
    w.orders.open("combo");
    const combo = w.orders.rail[0];
    combo.drink = "eggnog";
    function deliverTree() {
      p.held = tree(combo.tree, combo.ornament);
      assert.equal(tap(w, 18, 6, 1, 0), "Deliver");
    }
    if (treeFirst) deliverTree();
    pour(w);
    tap(w, 5, 9, 0, 1);
    assert.ok(!tap(w, 2, 6, -1, 0));
    assert.match(w.feedback[0], /dock/i);
    assert.equal(tap(w, 18, 6, 1, 0), "Deliver");
    assert.equal(combo.gotDrink, true);
    if (!treeFirst) deliverTree();
    assert.equal(w.orders.rail.length, 0);
    assert.ok(w.coins > 0);
  }
});

test("Three pours empty the tap and a nursery jug restores it", () => {
  const w = new World(DAYS[7]);
  for (let i = 0; i < 3; i++) {
    pour(w);
    tap(w, 4, 9, 0, 1); // Empty the cup, then discard it.
    tap(w, 4, 9, 0, 1);
  }
  tap(w, 2, 2, 0, -1);
  assert.ok(!tap(w, 9, 2, 0, -1));
  assert.match(w.feedback[0], /milk jug/i);
  tap(w, 4, 9, 0, 1);
  tap(w, 12, 9, 0, 1);
  assert.equal(tap(w, 9, 2, 0, -1), "Refill");
  assert.equal(w.stations.get("9,1").milk, 3);
  pour(w);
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
