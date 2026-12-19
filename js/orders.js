"use strict";
const REWARDS = {
  simple: 10,
  complex: 15,
  tree: 20,
  ornament: 28,
  combo: 15
};
function orderBase(order) {
  let value =
      order.drink ? (DRINKS[order.drink].steps.length <= 2 ? REWARDS.simple : REWARDS.complex) : 0;
  if (order.tree)
    value += order.ornament ? REWARDS.ornament : REWARDS.tree;
  return value + (order.kind === "combo" ? REWARDS.combo : 0);
}
function idealRunMaximum(day) {
  const biggest = {
    kind: day.combos ? "combo" : "tree",
    tree: day.trees.at(-1),
    ornament: day.ornaments,
    drink: day.combos ? day.drinks.at(-1) : null
  };
  const batch = day.waves ? 3 : day.callIns ? 2 : 1;
  return Math.ceil(
      (2 + Math.floor(day.time / (day.orderGap[0] * (day.waves ? 2 : 1))) * batch) * orderBase(biggest) *
      2.25);
}
class TicketManager {
  constructor(world) {
    this.world = world;
    this.rail = [];
    this.pending = [];
    this.serial = 0;
    this.turn = 0;
    this.warn = 0;
    this.open("drink");
    this.open("tree");
    this.schedule()
  }
  schedule() {
    const d = this.world.day;
    this.next = rand(...d.orderGap) * (d.waves ? 2 : 1)
  }
  open(kind) {
    const d = this.world.day;
    // Alternate ordinary guests so each shop gets work even on a short shift.
    kind = kind ||
        (d.combos && (this.serial % 5 === 2 || Math.random() < .12) ? "combo" :
             this.turn++ % 2                                        ? "tree" :
                                                                      "drink");
    const patience = d.patience * (kind === "combo" ? 1.5 : 1);
    const order = {
      id: ++this.serial,
      kind,
      guest: (this.serial + d.day - 2) % 12,
      age: 0,
      patience,
      left: patience,
      drink: kind !== "tree" ? pick(d.drinks) : null,
      tree: kind !== "drink" ? pick(d.trees) : null,
      ornament: kind !== "drink" && d.ornaments && Math.random() < .36,
      gotDrink: false,
      gotTree: false
    };
    if (this.rail.length < 6) {
      this.rail.push(order);
      this.world.sound("ticket_new")
    } else
      this.pending.push(order);
  }
  update(dt) {
    for (const t of this.rail) {
      t.age += dt;
      t.left -= dt
    }
    for (const t of this.rail.filter(t => t.left <= 0)) {
      this.world.departures.push({ticket: {...t, left: 0}, slot: this.rail.indexOf(t), age: 0});
      this.rail.splice(this.rail.indexOf(t), 1);
      this.world.streak = 0;
      this.world.sound("ticket_lost");
      this.world.fx("leave", t.tree && !t.gotTree ? 19.5 : 1.5, 6.1, t.guest);
    }
    while (this.rail.length < 6 && this.pending.length) {
      this.rail.push(this.pending.shift());
      this.world.sound("ticket_new")
    }
    this.warn -= dt;
    if (this.warn <= 0 && this.rail.some(t => t.left < t.patience * .25)) {
      this.world.sound("ticket_warn");
      this.warn = .6
    }
    this.next -= dt;
    if (this.next <= 0 && !this.pending.length) {
      const d = this.world.day, n = d.waves ? 3 : d.callIns && Math.random() < .34 ? 2 : 1;
      if (n === 2)
        this.world.sound("call");
      for (let i = 0; i < n; i++) this.open();
      this.schedule();
    }
  }
  matchingTicket(where, item) {
    if (!item)
      return;
    if (item.kind === "cup") {
      const drink = drinkId(item);
      // The window serves every drink. Keep the original combo drop-off at the dock too.
      return drink && this.rail.find(t => !t.gotDrink && t.drink === drink &&
          (where === "window" || (where === "dock" && t.kind === "combo")));
    }
    if (item.kind === "tree" && where === "dock")
      return this.rail.find(t => !t.gotTree && t.tree === item.color && t.ornament === item.ornament);
  }
  deliver(where, p) {
    const item = p.held, isDrink = item?.kind === "cup";
    const match = this.matchingTicket(where, item);
    if (!match)
      return false;
    if (isDrink)
      match.gotDrink = true;
    else
      match.gotTree = true;
    this.world.fx("delivery", p.x, p.y, {item, where});
    p.held = null;
    p.pop = .4;
    if ((match.drink && !match.gotDrink) || (match.tree && !match.gotTree)) {
      this.world.sound("serve_ok");
      this.world.say(p, "One half delivered!");
      return true;
    }
    const w = this.world, ratio = match.left / match.patience, tip = clamp(ratio - .5, 0, .5);
    const coins = Math.round(orderBase(match) * (1 + tip) * (1 + Math.min(5, w.streak) * .1));
    w.coins += coins;
    w.streak++;
    w.served.push(match.guest);
    this.rail.splice(this.rail.indexOf(match), 1);
    w.fx("coin", p.x, p.y, coins);
    w.fx("cheer", p.x, p.y, match.guest);
    w.sound(match.kind === "combo" ? "combo" : isDrink ? "serve_ok" : "deliver_tree");
    if (w.streak > 1)
      w.sound("streak_up");
    return true;
  }
}
