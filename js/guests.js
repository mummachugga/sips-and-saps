"use strict";
// Signed distance around the border, measured from the shared entrance.
// Negative goes to Sips and positive to Saps.
const GUEST_CORNER = 480, GUEST_FRONT = GUEST_CORNER + 286, GUEST_GAP = 40;
const DOOR_TIME = .16, STEP_OUT = .2, ENTRY_GAP = .34;

function updateGuests(w, dt) {
  const rail = w.orders.rail, reduced = Save.data.settings.reduceMotion;
  // The opening pair can reach their counters during the countdown.
  const speed = Game.scene === "countdown" ? 280 : 210;
  w.guests = w.guests.filter(g => rail.includes(g.ticket));
  // Stagger a batch at the doorway without delaying the tickets themselves.
  let start = -DOOR_TIME;
  for (const g of w.guests) start = Math.min(start, g.age - ENTRY_GAP);
  for (const ticket of rail) {
    if (w.guests.some(g => g.ticket === ticket)) continue;
    w.guests.push({ticket, age: start, distance: 0});
    start -= ENTRY_GAP;
  }

  let opening = false;
  for (const side of [-1, 1]) {
    // A combo can change shops. Let it join behind guests already on that path.
    const line = w.guests.filter(({ticket: t}) => (t.tree && !t.gotTree ? 1 : -1) === side);
    line.sort((a, b) => side * (b.distance - a.distance) || b.age - a.age);
    let target = GUEST_FRONT, limit = GUEST_FRONT;
    for (const g of line) {
      g.age = reduced ? 1 : g.age + dt;
      if (g.age >= -DOOR_TIME && g.age < STEP_OUT + .08) opening = true;
      const step = speed * clamp(g.age - STEP_OUT, 0, dt);
      const progress = g.distance * side;
      // Leave room when a returning combo merges with a new arrival.
      const next = Math.max(progress, Math.min(progress + step, limit));
      g.distance = side * (reduced ? target : next);
      g.waiting = g.distance === side * target;
      g.side = side;
      limit = side * g.distance - GUEST_GAP;
      target -= GUEST_GAP;
    }
  }
  w.doorOpen = reduced ? 0 : clamp(w.doorOpen + (opening ? dt : -dt) / DOOR_TIME, 0, 1);
}

function guestWalkway(c) {
  // Two woven runners stay entirely on the wall tiles, outside the worktops.
  for (const side of [-1, 1]) {
    const cafe = side < 0, trim = cafe ? "#753e3a" : "#284f40";
    const runner = cafe ? "#a65650" : "#47735e", thread = "#edca92";
    c.save();
    c.translate(504, 0);
    c.scale(side, 1);
    const bend = new Path2D("M0 552 H458 Q480 552 480 530 V246");
    c.lineCap = "butt";
    for (const [width, color] of [[42, trim], [38, thread], [35, runner], [30, trim], [28, runner]]) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke(bend);
    }
    for (let i = 0; i < 8; i++)
      line(c, 463 + i * 5, 246, 463 + i * 5, 241, thread, 2);
    for (let x = 69; x <= 453; x += 48)
      if (x < 142 || x > 343) star(c, x, 552, 5, "#ffdfaa88", null, 4);
    for (let y = 264; y < 530; y += 40) star(c, 480, y, 5, "#ffdfaa88", null, 4);
    c.restore();
    const x = 504 + side * 244;
    holly(c, x - 73, 554, .65);
    label(c, cafe ? "Café" : TREE_SHOP_NAME, x, 553, 21, CREAM, "center", "italic", serif, 116);
    holly(c, x + 73, 554, .65);
  }
  local(c, 504, 550, 1, g => {
    path(g, "M-22 0 V-38 A22 22 0 0 1 22 -38 V0Z", "#b98658", INK, 2);
    path(g, "M-18 0 V-38 A18 18 0 0 1 18 -38 V0Z", "#53788b", INK, 2);
    path(g, "M-18 -8 L-10 -29 L-5 -20 L5 -41 L18 -10 V0 H-18Z", "#2e544c", null);
    path(g, "M-18 -14 Q-10 -19 4 -12 L18 -16 V0 H-18Z", "#ecf3ea", null);
    for (let i = 0; i < 9; i++)
      blob(g, i * 17 % 27 - 12, -46 + i * 11 % 29, 1, 1, CREAM, null);
    path(g, "M-22 -44 Q-20 -64 0 -62 Q19 -63 22 -43 Q13 -54 4 -54 Q-11 -57 -22 -44Z",
         "#fff7e3", "#795840", 1.5);
    wood(g, -25, -2, 50, 6, "#b78760");
    path(g, "M-48 4 H48 L55 23 H-55Z", "#edca92", INK, 1.6);
    label(g, "GUESTS ONLY", 0, 14, 12, INK, "center", "bold", sans, 86);
  });
}

function drawGuestDoor(c, open) {
  local(c, 486, TOP + 548, 1, g => {
    g.scale(1 - .91 * open, 1);
    path(g, "M0 0 V-36 A18 18 0 0 1 36 -36 V0Z", "#98473c", INK, 2);
    box(g, 5, -23, 26, 18, 2, "#ac5845", "#723a2f", 1.5);
    path(g, "M5 -29 V-36 A13 13 0 0 1 31 -36 V-29Z", "#ffe3a0", INK, 2);
    line(g, 18, -49, 18, -29, INK, 2);
    line(g, 5, -37, 31, -37, INK, 2);
    blob(g, 29, -19, 3, 3, GOLD, INK, 1.4);
  });
  holly(c, 504, TOP + 496, .64);
}

function drawGuests(c, w) {
  drawGuestDoor(c, w.doorOpen);
  for (const g of w.guests) {
    if (g.age <= 0) continue;
    const t = g.ticket, emerge = Math.min(1, g.age / STEP_OUT);
    const d = Math.abs(g.distance), horizontal = d < GUEST_CORNER;
    // Round the turn just inside the corner of the rug.
    const curve = Math.max(0, 22 - Math.abs(d - GUEST_CORNER)) ** 2 / 88;
    const x = 504 + Math.sign(g.distance) * (Math.min(d, GUEST_CORNER) - curve);
    const y = TOP + 550 - Math.max(0, d - GUEST_CORNER) - curve - (1 - emerge) * 21;
    const stride = g.waiting ? 0 : Math.sin((g.distance + emerge * 24) * .085);
    const facing = g.waiting || emerge < 1 ? "guest" :
        horizontal ? "rightGuest" : g.distance * g.side > 0 ? "backGuest" : "guest";
    local(c, x, y, .65 + .35 * emerge, body => {
      body.globalAlpha = Math.min(1, 3 * emerge);
      blob(body, 0, 14, 13, 3, "#38221d55", null);
      if (g.side < 0) body.scale(-1, 1);
      for (const foot of [-1, 1])
        blob(body, foot * (5 + stride * 2), 12 - Math.max(0, foot * stride * 4),
             3.6, 2.6, "#855337", INK, 1.3);
      local(body, 0, -2 * Math.abs(stride), 1,
            head => sprite(head, facing + t.guest, 0, -1, 40), stride * .1);
    });
    if (g.waiting) {
      const patience = t.left / t.patience;
      box(c, x - 12, y + 16, 24, 4, 2, CREAM, null);
      box(c, x - 11, y + 17, 22 * clamp(patience, .01, 1), 2, 1, patience < .25 ? RED : PINE, null);
    }
  }
}
