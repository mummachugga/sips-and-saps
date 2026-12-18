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
