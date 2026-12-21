"use strict";
const MAX_ACTIVE_COMBOS = 3;
const MAX_COMBOS_PER_BATCH = 2;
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
  if (day.paired) {
    const pairs = 1 + Math.floor((day.time - LAST_PAIR_SECONDS) / day.orderGap[0]);
    return Math.ceil(pairs * (REWARDS.simple + REWARDS.tree) * 2.25);
  }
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
    this.next = rand(...d.orderGap) * (d.waves ? 2 : 1);
    // Fit the last pair in when the minimum gap still leaves time to serve it.
    // Allow a tick for rounding at the cutoff.
    const remaining = this.world.left - LAST_PAIR_SECONDS - 1 / 60;
    if (d.paired && remaining >= d.orderGap[0])
      this.next = Math.min(this.next, remaining);
  }
  nextSingle() {
    // Alternate ordinary guests so each shop gets work even on a short shift.
    return this.turn++ % 2 ? "tree" : "drink";
  }
  open(kind) {
    const d = this.world.day;
    if (!kind && d.combos && (this.serial % 5 === 2 || Math.random() < .12))
      kind = "combo";
    if (!kind)
      kind = this.nextSingle();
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
    if (this.rail.length < 6)
      this.show(order);
    else
      this.pending.push(order);
    return order;
  }
  show(order) {
    // Check at display time. A combo may have finished while this guest was waiting.
    if (order.kind === "combo" && this.rail.filter(t => t.kind === "combo").length >= MAX_ACTIVE_COMBOS) {
      order.kind = this.nextSingle();
      if (order.kind === "drink") {
        order.tree = null;
        order.ornament = false;
      } else
        order.drink = null;
      order.patience = order.left = this.world.day.patience;
    }
    this.rail.push(order);
    this.world.sound("ticket_new");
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
    let arrivingCombos = 0;
    while (this.rail.length < 6 && this.pending.length) {
      const order = this.pending.shift();
      this.show(order);
      if (order.kind === "combo") arrivingCombos++;
    }
    this.warn -= dt;
    if (this.warn <= 0 && this.rail.some(t => t.left < t.patience * .25)) {
      this.world.sound("ticket_warn");
      this.warn = .6
    }
    this.next -= dt;
    if (this.next <= 0 && !this.pending.length) {
      const d = this.world.day;
      if (d.paired) {
        // Wait for two free slots so both shops see their tickets together.
        if (this.world.left < LAST_PAIR_SECONDS || this.rail.length > 4)
          return;
        this.open("drink");
        this.open("tree");
        this.schedule();
        return;
      }
      const n = d.waves ? 3 : d.callIns && Math.random() < .34 ? 2 : 1;
      if (n === 2)
        this.world.sound("call");
      // Include queued guests that just appeared if the new wave can join them.
      // Count the whole new batch even when some of its cards have to wait.
      let batchCombos = 0;
      for (let i = 0; i < n; i++) {
        const simultaneous = this.rail.length < 6 ? arrivingCombos : 0;
        const capped = batchCombos + simultaneous >= MAX_COMBOS_PER_BATCH;
        const order = capped ? this.open(this.nextSingle()) : this.open();
        if (order.kind === "combo") batchCombos++;
      }
      this.schedule();
    }
  }
  mostUrgent(matches) {
    // Compare seconds left, not bar length. Keep rail order on ties.
    let best;
    for (const ticket of this.rail) {
      if ((!best || ticket.left < best.left) && matches(ticket))
        best = ticket;
    }
    return best;
  }
  matchingTicket(where, item) {
    if (!item)
      return;
    if (item.kind === "cup") {
      const drink = drinkId(item);
      // The window serves every drink. Keep the original combo drop-off at the dock too.
      return drink && this.mostUrgent(t => !t.gotDrink && t.drink === drink &&
          (where === "window" || (where === "dock" && t.kind === "combo")));
    }
    if (item.kind === "tree" && where === "dock")
      return this.mostUrgent(t => !t.gotTree && t.tree === item.color && t.ornament === item.ornament);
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
