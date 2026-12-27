"use strict";
const serif = "Georgia, 'Times New Roman', serif", sans = "'Trebuchet MS', Verdana, sans-serif";
function label(
    c, text, x, y, size = 22, color = INK, align = "left", weight = "normal", family = sans, max) {
  c.save();
  c.font = weight + " " + size + "px " + family;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = "middle";
  if (max)
    c.fillText(text, x, y, max);
  else
    c.fillText(text, x, y);
  c.restore();
}
function winterSnow(c, time, count = 42, limit = 720) {
  if (Save.data.settings.reduceMotion)
    count = Math.min(count, 10);
  c.save();
  for (let i = 0; i < count; i++) {
    const x = (i * 251.79 + Math.sin(time * .33 + i) * 10) % 1280,
          y = (i * 97.3 + time * (11 + i % 7)) % limit;
    blob(c, x, y, 1.3 + i % 3, 1.3 + i % 3, "rgba(255,250,231,.72)", null);
  }
  c.restore();
}
function garland(c, x, y, w) {
  const d = "M" + x + " " + y + " q" + w / 2 + " 29 " + w + " 0";
  path(c, d, null, "#304e3c", 10);
  for (let i = 0; i <= w / 15; i++) {
    const f = i * 15 / w, Y = y + 58 * f * (1 - f);
    local(
        c, x + i * 15, Y, .65,
        g => {path(g, "M-10 -5 Q-4 -15 7 -12 L3 -3 L12 -6 L5 2 L-5 4Z", "#698761", "#426a50", 1)},
        Math.sin(f * 6) * .3);
    if (i % 3 === 1) {
      line(c, x + i * 15, Y, x + i * 15, Y + 7, "#675039", 2);
      blob(c, x + i * 15, Y + 8, 3, 4, i % 2 ? GOLD : "#e6a097", null)
    }
  }
}
function wood(c, x, y, w, h, fill) {
  box(c, x, y, w, h, 5, fill, "#795840", 2);
  path(
      c, "M" + (x + 4) + " " + (y + 6) + " q" + (w * .3) + " 2 " + (w * .7) + " 0", null, "#fff0ca70",
      2);
}
function shopWindow(c, x, y) {
  wood(c, x, y, 39, 67, "#a47759");
  box(c, x + 4, y + 5, 31, 53, 12, "#9ab5bf", "#765941", 1.5);
  path(c, "M" + (x + 5) + " " + (y + 48) + " l7 -13 l4 7 l6 -17 l11 22 v8 h-28Z", "#668678", null);
  for (let i = 0; i < 8; i++) blob(c, x + 8 + i * 11 % 23, y + 12 + i * 7 % 25, 1.5, 1.5, CREAM, null);
  line(c, x + 19.5, y + 5, x + 19.5, y + 56, "#aa8060", 3);
  line(c, x + 5, y + 31, x + 34, y + 31, "#aa8060", 3);
  box(c, x - 1, y + 55, 41, 7, 3, "#f5e9d1", "#aa8c73", 1.6);
}
function lantern(c, x, y) {
  line(c, x, y - 13, x, y - 6, INK, 2);
  blob(c, x, y - 5, 4, 4, null, INK, 2);
  path(c, "M" + (x - 8) + " " + y + " l4 19 h9 l4 -19Z", "#ecc786", INK, 2);
  path(c, "M" + (x - 10) + " " + y + " l10 -7 l10 7Z", "#65715a");
  line(c, x, y + 1, x, y + 16, "#ac854b", 1.6);
  box(c, x - 6, y + 18, 13, 3, 1, INK, null);
}
function shopBackdrop(world) {
  const base = document.createElement("canvas");
  base.width = 1008;
  base.height = 576;
  const c = base.getContext("2d");
  c.fillStyle = "#79634c";
  c.fillRect(0, 0, 1008, 576);
  MAP.forEach((row, y) => [...row].forEach((ch, x) => {
    const X = x * 48, Y = y * 48, left = x < 10;
    if (ch === "#") {
      const wall = x === 10 ? "#73927c" : left ? "#ae8272" : "#778d71";
      box(c, X, Y, 48, 48, 1, wall, "#655d4a", 1.4);
      line(c, X + 2, Y + 8, X + 45, Y + 8, "#fff1c64e", 2);
      line(c, X + 1, Y + 42, X + 47, Y + 42, "#614b3b52", 3);
    } else if (left) {
      c.fillStyle = (x + y) % 2 ? "#edd6c0" : "#f6e9d0";
      c.fillRect(X, Y, 48, 48);
      c.strokeStyle = "#b9917c39";
      c.lineWidth = 1;
      c.strokeRect(X + .5, Y + .5, 47, 47);
      if ((x + y) % 2 === 0) {
        for (const [a, b] of [[4, 4], [44, 4], [4, 44], [44, 44]])
          star(c, X + a, Y + b, 2, "#bd9a8144", null, 4)
      }
    } else {
      c.fillStyle = ["#cfb38b", "#d4bb97", "#ddc6a0", "#dac199"][(x + 3 * y) % 4];
      c.fillRect(X, Y, 48, 48);
      line(c, X, Y + 24, X + 48, Y + 24, "#a88b6a", 1.3);
      line(c, X, Y + 47, X + 48, Y + 47, "#a88b6a", 1.3);
      const seam = (y % 2) * 24;
      line(c, X + seam, Y, X + seam, Y + 24, "#a88b6a", 1.2);
      path(c, "M" + (X + 6) + " " + (Y + 34) + " q12 -2 23 0", null, "#ae91684a", 1.3);
      if (y === 2 || y === 9) {
        path(c, "M" + X + " " + Y + " q12 7 22 3 t26 0 v-3Z", "#f3ead873", null)
      }
    }
  }));
  // Wall signs sit above the work surface and stay visible when counters are busy.
  for (const [x, name, sub, color] of [
           [48, "Sips", "Christmas café", "#8e4942"], [535, "Saps", "Evergreen nursery", "#365d48"]]) {
    wood(c, x, 3, 426, 40, color);
    label(c, name, x + 56, 24, 32, "#fff1d2", "center", "bold", serif);
    line(c, x + 109, 12, x + 109, 34, "#d4b37d", 1.5);
    label(c, sub, x + 127, 24, 21, "#f5dec0");
    holly(c, x + 399, 25, .72);
  }
  garland(c, 4, 2, 38);
  garland(c, 964, 2, 39);
  shopWindow(c, 4, 76);
  shopWindow(c, 4, 397);
  wood(c, 4, 154, 39, 65, "#9c7558");
  box(c, 7, 158, 33, 56, 3, "#3f5e4f", "#d1b98d", 1.3);
  local(c, 8, 158, .34, g => mug(g, ["cocoa"]));
  for (let i = 0; i < 3; i++) line(c, 13, 194 + i * 5, 34 - i * 3, 194 + i * 5, "#e9dfc6", 1.4);
  lantern(c, 983, 121);
  lantern(c, 983, 442);
  for (const x of [60, 120, 180, 240, 300, 360, 420]) {
    const Y = 46 + Math.sin(x * .027) * 3;
    line(c, x, Y - 3, x + 60, 46 + Math.sin((x + 60) * .027) * 3 - 3, "#6c5940", 1.3);
    path(c, "M" + x + " " + Y + " l12 1 l-6 9Z", x % 120 ? RED : "#719174", "#816c4f", 1);
  }
  // A low arch with a wreath over the opening and an unobstructed pair of lanes.
  for (const yy of [4, 8]) {
    box(c, 483, yy * 48 + 3, 41, 43, 7, "#6c826c", "#596549", 2);
    local(c, 480, yy * 48, 0.49, g => {
      blob(g, 49, 48, 29, 29, null, "#345e48", 14);
      for (let i = 0; i < 10; i++) {
        const a = i * .628;
        blob(g, 49 + Math.cos(a) * 29, 48 + Math.sin(a) * 29, 7, 6, "#719361", null)
      }
      holly(g, 48, 72, .75);
      path(g, "M49 74 L35 68 L36 82 L49 76 L61 83 L63 67Z", RED);
    })
  }
  for (const [x, text, color] of [[275, "Sips", "#b38d765e"], [745, "Saps", "#8e78585c"]]) {
    label(c, text, x, 285, 50, color, "center", "italic bold", serif);
    for (const f of [-1, 1]) star(c, x + f * 73, 285, 6, color, null, 4);
  }
  for (const s of world.stations.values()) {
    const x = s.x * 48, y = s.y * 48;
    if (s.type === "pot" || s.type === "idlePot") {
      if (s.type === "idlePot") {
        box(c, x + 7, y + 16, 34, 25, 5, "#bda27f", "#a98e70", 2);
        path(c, "M" + (x + 9) + " " + (y + 35) + " l26 -13", null, "#a08263", 2)
      }
      continue;
    }
    let tint = s.x < 10 ? "#d5a783" : "#bb9c71";
    if (s.type === "window")
      tint = "#b77068";
    if (s.type === "dock")
      tint = "#7f9879";
    if (s.type === "pass")
      tint = "#8ca38d";
    wood(c, x + 1, y + 6, 46, 40, tint);
    box(c, x + 1, y + 2, 46, 32, 5, s.x < 10 ? "#eac49c" : "#d5b78b", "#8d6a49", 2);
    if (s.type === "window" || s.type === "dock")
      box(c, x + 1, y + 2, 46, 32, 5, tint, "#8d6a49", 2);
    if (s.type === "counter") {
      line(c, x + 7, y + 21, x + 26, y + 21, "#b995724e", 2)
    }
  }
  if (world.day.ice)
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < 21; x++)
        if (world.isIce(x, y)) {
          local(c, x * 48, y * 48, .48, g => {
            path(
                g, "M1 26 Q23 4 46 15 Q74 3 91 23 Q102 43 85 68 Q66 87 37 84 Q7 90 1 62Z", "#c2e1dfc9",
                "#a4c8c6", 2);
            path(g, "M16 48 l26 -18 M50 62 l28 -18", null, "#fff9e6", 4)
          });
        }
  for (const [x, caption] of [[240, "Café"], [740, "Nursery"]]) {
    holly(c, x - 76, 552, .72);
    label(c, caption, x, 554, 22, "#fff0d5", "center", "italic", serif);
    holly(c, x + 77, 552, .72)
  }
  return base;
}
function stationSprite(s) {
  if (s.type === "topping")
    return "top" + s.arg;
  if (s.type === "seeds")
    return "bin" + s.arg;
  return "eq" + s.type
}
function drawStation(c, s, time) {
  const x = (s.x + .5) * 48, y = TOP + (s.y + .5) * 48;
  if (s.type === "window" || s.type === "dock") {
    if (s.y === 6)
      sprite(c, stationSprite(s), x, y, 52);
    else if (s.y === 5 || s.y === 7)
      star(c, x, y, 7, "#ffebbd", null, 4);
    return
  }
  if (s.type === "idlePot" && !s.item)
    return;
  const dim = s.type === "pot" ? 52 : 45;
  sprite(c, stationSprite(s), x, y - 1, dim * (1 + s.pulse * .2), dim * (1 - s.pulse * .1));
  if (s.type === "pot" && s.item) {
    if (s.state === "seeded")
      sprite(c, "seed" + s.item.color, x, y - 9, 23);
    else {
      const scale = s.state === "grown" ? 1 : clamp(s.progress / s.duration, .15, 1);
      sprite(
          c, "tree" + s.item.color + 0, x + Math.sin(time * 8) * Number(s.state === "growing") * 1.6,
          y - 10 - scale * 12, 48 * scale)
    }
  } else if (s.item)
    sprite(
        c, itemSprite(s.item), x + (s.type === "counter" || s.type === "pass" ? 0 : 8), y - 7,
        s.type === "counter" ? 42 : 36);
  if (["brewing", "decorating", "seeded", "growing", "grown"].includes(s.state) &&
      (s.progress > 0 || s.state === "brewing")) {
    const cy = y - 22;
    blob(c, x + 15, cy, 8, 8, "#594b3c", CREAM, 1.5);
    c.beginPath();
    c.arc(
        x + 15, cy, 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(s.progress / s.duration, 0, 1));
    paint(c, null, GOLD, 3);
  } else if (s.state === "ready")
    star(c, x + 15, y - 19, 7, GOLD, "#826246", 4);
  if (s.state === "seeded") sprite(c, "eqwater", x - 15, y - 20, 22);
  if (s.state === "grown") {
    const distance = chopBeatDistance(s, time);
    const lift = Save.data.settings.reduceMotion ? 0 : Math.sin(Math.PI * distance / CHOP_RHYTHM.beat);
    // The axe touches the marker on the beat. Its outline also works with motion reduced.
    const onBeat = distance <= CHOP_RHYTHM.tolerance;
    blob(c, x - 16, y - 15, 8, 2.5, onBeat ? GOLD : CREAM, INK, 1.5);
    if (onBeat) star(c, x - 26, y - 20, 4, GOLD, INK, 4);
    local(c, x - 15, y - 23 - lift * 7, 1, g => sprite(g, "eqaxe", 0, 0, 24), -lift * .35);
  }
}
function drawMilkCount(c, s) {
  // Milk is consumed at the start of a pour. Show "0 left" until the last cup is collected.
  const refill = s.milk === 0 && (s.state === "empty" || s.state === "waitingForMilk");
  const x = s.x * TILE + 4, y = TOP + s.y * TILE + 8;
  const color = refill ? RED : s.milk <= 1 ? "#8a500d" : PINE;
  box(c, x - 26, y - 10, 52, 19, 5, color, CREAM, 1);
  label(c, refill ? "Refill" : s.milk + " left", x, y, 15, CREAM, "center", "bold");
}
function drawPlayer(c, p, w, time) {
  const reduce = Save.data.settings.reduceMotion, x = p.x * 48, y = TOP + p.y * 48;
  const face = p.fy < 0 ? "back" :
      p.fy > 0          ? "front" :
      p.fx < 0          ? "left" :
                          "right",
        moving = Math.hypot(p.vx, p.vy) > .3;
  const color = p.id ? "#337253" : "#b74449";
  blob(c, x, y + 8, 18, 7, null, color, 3);
  if (p.id)
    star(c, x, y + 15, 4, color, CREAM, 4);
  else
    blob(c, x, y + 15, 3.5, 3.5, color, CREAM, 1);
  const bob = reduce ? 0 :
                       (moving ? Math.sin(p.walk) * 2.6 : Math.sin(time * 2 + p.id) * .7) -
          Math.sin(p.pop / .4 * Math.PI) * 3;
  const shake = reduce ? 0 : Math.sin(p.shake * 66) * p.shake * 9;
  if (p.held?.kind === "tree")
    local(c, x - p.fx * 17, y + 3, 1, g => sprite(g, itemSprite(p.held), 0, -5, 52), -.6 + p.fx * .35);
  sprite(
      c, (w.chickenHats ? "hat-elf" : "elf") +
          [p.side, face, Number((time + p.id * .8) % 3.7 < .14), Number(!!p.held)].join("-"),
      x + shake, y - 13 + bob, 52 + p.pop * 7, 52 - p.pop * 4);
  if (p.held && p.held.kind !== "tree")
    sprite(c, itemSprite(p.held), x + p.fx * 11, y - 26 + bob, 34);
  if (!p.held && p.axeSwingUntil > time) {
    const angle = reduce ? 0 : (p.axeSwingUntil - time) / .18 - .45;
    local(c, x + p.fx * 16, y - 8, 1, g => sprite(g, "eqaxe", 0, 0, 29), angle);
  } else if (p.tool)
    sprite(
        c, "eq" + ({espresso: "work", ornament: "bench"}[p.tool] || p.tool), x + p.fx * 16,
        y - 8 + Math.sin(time * 13) * 2, 29);
  const s = w.station(p);
  const [tx, ty] = s ? [s.x, s.y] : p.target();
  box(c, tx * 48 + 3, TOP + ty * 48 + 3, 42, 42, 8, null, color, 2.5);
  const action = s?.prompt(p);
  if (action) {
    const icon = heldActions.has(action) || action === "Add" ? "eqwork" : "eqhand";
    sprite(c, icon, tx * 48 + 39, TOP + ty * 48 + 7, 22);
  }
}
function drawActionHint(c, p, action) {
  const key = KEY_NAMES[CONTROLS[p.id].action];
  const cap = heldActions.has(action) ? "Hold " + key : key;
  const color = p.id ? PINE : RED;
  c.font = "bold 15px " + sans;
  const keyWidth = Math.ceil(c.measureText(cap).width) + 10;
  const verbWidth = action ? Math.ceil(c.measureText(action).width) + 9 : 0;
  const width = keyWidth + verbWidth + 4;
  const x = clamp(p.x * TILE - width / 2, 3, 1005 - width);
  // Keep the prompt on the floor side of the elf when facing a worktop.
  const y = clamp(TOP + p.y * TILE + (p.fy > 0 ? -52 : 26), TOP + 12, 659);
  box(c, x, y - 11, width, 22, 7, CREAM, color, 1.5);
  box(c, x + 2, y - 9, keyWidth, 18, 5, color, null);
  label(c, cap, x + 2 + keyWidth / 2, y, 15, CREAM, "center", "bold");
  if (action)
    label(c, action, x + keyWidth + 6, y, 15, INK, "left", "bold");
}
function bubble(c, x, y, text, color = PINE) {
  c.font = "bold 20px " + sans;
  const w = c.measureText(text).width + 22;
  x = clamp(x, w / 2 + 5, 1003 - w / 2);
  box(c, x - w / 2, y - 15, w, 30, 12, "#fff5df", color, 2);
  label(c, text, x, y, 20, color, "center", "bold");
}
function windArrows(c, x, y, sign, blowing) {
  local(c, x, y, 1, g => {
    g.scale(sign, 1);
    const arrows = "M-12 -8 L-4 0 L-12 8 M0 -8 L8 0 L0 8";
    path(g, arrows, null, blowing ? "#134256" : "#68360e", 9);
    path(g, arrows, null, blowing ? "#d9ffff" : "#ffdb69", 4);
  });
}
function windBanner(c, x, y, sign, seconds) {
  const blowing = seconds <= 0, dark = blowing ? "#134256" : "#68360e";
  const light = blowing ? "#d9ffff" : "#ffdb69";
  const direction = sign > 0 ? "RIGHT" : "LEFT";
  const message = blowing ? "PUSHING " + direction + "!" :
      "WIND " + direction + " IN " + Math.ceil(seconds) + "s";
  box(c, x + 1, y + 1, 424, 38, 6, blowing ? "#17627a" : light, dark, 2);
  box(c, x + 4, y + 4, 418, 32, 4, null, blowing ? "#86d8e2" : "#bc762d", 1);
  for (const offset of [39, 387])
    windArrows(c, x + offset, y + 20, sign, blowing);
  label(c, message, x + 213, y + 21, 26, blowing ? light : dark, "center", "bold");
}
function drawWind(c, w) {
  const sign = w.windSign, reduced = Save.data.settings.reduceMotion;
  for (const x of [48, 535])
    windBanner(c, x, TOP + 3, sign, w.windAt - w.elapsed);
  if (!w.blowing)
    return;

  // Draw behind the elves and worktops, with the curls leading the gust.
  c.save();
  c.beginPath();
  c.rect(48, TOP + 96, 912, 384);
  c.clip();
  c.translate(sign > 0 ? 0 : 1008, TOP);
  c.scale(sign, 1);
  const age = reduced ? 0 : w.elapsed - w.windAt;
  c.fillStyle = "#76cbe83d";
  c.fillRect(0, 96, 1008, 384);
  for (let i = 0; i < 16; i++) {
    const x = (i * 347 + age * (740 + i % 3 * 120)) % 1170 - 80;
    local(c, x, 109 + i * 24, .8 + i % 3 * .16, g => {
      const trail = "M-72 0 H48 a10 10 0 1 0 -10 -10 M-38 8 H16 a7 7 0 1 1 -7 7 M-23 -8 H27";
      path(g, trail, null, "#2a778993", 5);
      path(g, trail, null, "#edffff", 2.5);
      star(g, -55, 9, 4, "#fff", "#4893a6", 4);
    });
  }
  c.restore();
}
function ticket(c, t, x, y, width, time) {
  const patience = t.left / t.patience;
  const reduced = Save.data.settings.reduceMotion;
  const urgent = patience > 0 && patience < .25;
  const pulse = urgent && (reduced || Math.sin(time * 5) > 0);
  const slide = reduced || Game.scene === "countdown" ?
      0 :
      Math.max(0, 1 - t.age * 4) * -78;
  y += slide;
  const trim = urgent ? "#743328" : t.kind === "drink" ? "#a7504c" : "#467558";
  box(c, x, y, width, 76, 10, pulse ? "#ffbb9e" : "#fff4dd",
      urgent ? "#a43e35" : "#caa476", urgent ? 4 : 2);
  box(c, x + 6, y + 5, 36, 36, 10, "#eadcc2", null);
  sprite(c, "guest" + t.guest, x + 24, y + 22, 39);
  label(
      c,
      t.kind === "combo" && !t.gotDrink && !t.gotTree ? "Combo · 1.5× time" :
          t.tree && !t.gotTree ? "Sleigh dock" : "Serve window",
      x + 46, y + 18, 20, trim, "left", "bold", sans, width - 52);
  if (t.drink && t.tree) {
    sprite(c, itemSprite({kind: "cup", steps: DRINKS[t.drink].steps}), x + 52, y + 48, 43);
    sprite(c, "tree" + t.tree + Number(t.ornament), x + 111, y + 47, 45);
    label(c, t.gotDrink ? "✓" : "+", x + 82, y + 48, 22, PINE, "center", "bold");
    if (t.gotTree)
      label(c, "✓", x + 136, y + 48, 22, PINE);
  } else {
    const name = t.drink ? DRINKS[t.drink].name : (t.ornament ? "★ " : "") + TREES[t.tree].name;
    sprite(
        c, t.drink ? "cup" + DRINKS[t.drink].steps.join("-") : "tree" + t.tree + Number(t.ornament),
        x + 24, y + 49, 39);
    label(c, name, x + 46, y + 48, 20, INK, "left", "normal", sans, width - 51);
  }
  box(c, x + 9, y + 65, width - 18, 6, 3, "#e1d3b6", null);
  if (patience > 0)
    box(c, x + 9, y + 65, (width - 18) * patience, 6, 3,
        urgent ? (pulse ? "#a43e35" : "#cd8563") :
            patience < .5 ? "#d3a850" :
                            "#80a178",
        null);
}
function shelfPoint(i) {
  return [1057 + (i % 4) * 59, 458 + Math.floor(i / 4) * 64]
}
function closingSign(c, x, nailY) {
  local(c, x, nailY, 1, g => {
    box(g, -88, 15, 180, 32, 6, "#62482d30", null);
    box(g, -90, 12, 180, 32, 6, "#305846", "#493d30", 2);
    box(g, -86, 16, 172, 24, 4, null, "#c4b284", 1);
    for (const eyeletX of [-77, 77]) {
      blob(g, eyeletX, 19, 3, 3, "#504332", "#d5b477", 1.5);
      line(g, eyeletX, 19, 0, 0, "#816445", 2);
    }
    label(g, "Closing Soon", 0, 28, 23, CREAM, "center", "bold", serif);
  }, -.018);
  blob(c, x, nailY, 3.5, 3.5, "#746654", "#4b4033", 1);
  blob(c, x - 1, nailY - 1, 1, 1, "#eddbb4", null);
}
function sidebar(c, w) {
  box(c, 1008, 96, 272, 576, 0, "#f6e8cb", "#b59a70", 2);
  box(c, 1020, 108, 248, 552, 15, null, "#d3b68a", 1.5);
  label(c, "Day " + w.day.day + " of 12", 1144, 143, 28, "#325743", "center", "bold", serif);
  line(c, 1040, 168, 1248, 168, "#cdb38b", 1.5);
  holly(c, 1144, 168, .65);
  const seconds = Math.ceil(w.left),
        clock = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  const closingSoon = w.left <= CLOSING_SOON_SECONDS;
  if (closingSoon) {
    const age = CLOSING_SOON_SECONDS - w.left;
    const pulse = !Save.data.settings.reduceMotion && age < 1.5 ? Math.sin(Math.PI * age / 1.5) : 0;
    box(c, 1068, 179, 152, 55, 13, null, "#b79670", 1.5 + 2.5 * pulse);
    closingSign(c, 1144, 233);
  } else {
    label(c, "Time left", 1144, 252, 20, "#70604b", "center");
  }
  label(c, clock, 1144, 207, 52, closingSoon ? "#a23e3e" : INK, "center", "bold", serif);
  blob(c, 1095, 295, 14, 14, GOLD, "#956d38", 2);
  star(c, 1095, 295, 7, CREAM, null, 4);
  label(c, String(w.coins), 1120, 296, 34, INK, "left", "bold");
  const stars = w.stars();
  for (let i = 0; i < 3; i++)
    star(c, 1103 + i * 41, 340, 16, i < stars ? GOLD : "#e0d4b8", i < stars ? "#97703b" : "#bca98b");
  label(
      c,
      stars === 3 ? "All three stars!" :
                    w.goals[stars] + " coins for " + (stars === 0 ? "a star" : "next star"),
      1144, 378, 20, INK, "center");
  label(c, "Gift shelf", 1144, 413, 24, PINE, "center", "bold", serif);
  for (let i = 0; i < 12; i++) {
    const [x, y] = shelfPoint(i), owned = Save.data.gifts.includes(GIFTS[i]);
    box(c, x - 25, y - 24, 50, 46, 8, owned ? "#fff6dc" : "#e7d8bb", "#c9b08c", 1);
    c.save();
    if (!owned)
      c.globalAlpha = .19;
    sprite(c, "gift" + i, x, y - 1, 43);
    c.restore();
    if (!owned)
      label(c, String(i + 1), x, y + 2, 20, "#735f4b", "center", "bold");
    if (i % 4 === 3)
      wood(c, 1029, y + 22, 230, 6, "#ad8864");
  }
  label(
      c, w.streak > 1 ? "Cheer ×" + w.streak + "!" : Save.data.gifts.length + " / 12 gifts", 1144, 632,
      21, PINE, "center", "bold");
}
function worldEffects(w, dt) {
  const reduced = Save.data.settings.reduceMotion;
  w.departures = w.departures.filter(d => (d.age += dt) < .32);
  for (const e of w.events.splice(0)) {
    const n = e.type === "spark" ? (reduced ? 2 : 8) : 1;
    for (let i = 0; i < n; i++)
      w.particles.push({
        ...e,
        age: 0,
        life: e.type === "coin"                      ? 1.05 :
            e.type === "cheer" || e.type === "leave" ? .85 :
                                                       .65,
        dx: rand(-19, 19),
        dy: rand(-28, -8)
      });
  }
  w.particles = w.particles.filter(p => {
    p.age += dt;
    if (p.age >= p.life) {
      if (p.type === "coin")
        w.sound("coin");
      return false
    }
    return true
  });
}
function renderEffects(c, w) {
  for (const p of w.particles) {
    const f = p.age / p.life, X = p.x * 48, Y = TOP + p.y * 48;
    c.save();
    c.globalAlpha = 1 - f * .65;
    if (p.type === "coin") {
      const x = X + (1095 - X) * f * f, y = Y + (295 - Y) * f * f - Math.sin(f * Math.PI) * 40;
      blob(c, x, y, 10, 10, GOLD, INK, 2);
      label(c, "+" + p.text, x, y - 21, 21, "#6f4929", "center", "bold")
    } else if (p.type === "delivery") {
      const destination = p.text.where === "dock" ? 936 : 72;
      sprite(
          c, itemSprite(p.text.item), X + (destination - X) * f, Y - 14 - Math.sin(f * Math.PI) * 14,
          35 - 8 * f);
    } else if (p.type === "cheer" || p.type === "leave") {
      sprite(
          c, "guest" + p.text, X + (p.type === "leave" ? 30 * f : 0),
          Y - 20 - Math.sin(f * Math.PI) * 25, 39)
    } else if (p.type === "spark")
      star(c, X + p.dx * f, Y + p.dy * f, 5 * (1 - f) + 1, GOLD, null, 4);
    else if (p.type === "drop")
      blob(c, X + p.dx * f, Y + 12 * f, 2.5, 4, "#78b4c6", null);
    else
      line(
          c, X + p.dx * f, Y + p.dy * f, X + p.dx * f + 4, Y + p.dy * f + 3,
          p.type === "chip" ? "#a97d49" : "#54775a", 2);
    c.restore();
  }
}
function highlightCounter(c, station, message) {
  const x = station.x * TILE, y = TOP + station.y * TILE;
  box(c, x + 2, y + 2, 44, 44, 6, null, RED, 3);
  bubble(c, x + 24, y + 72, message, RED);
  path(c, `M${x + 16} ${y + 58} l8 -9 l8 9`, "#fff5df", RED, 2);
}
function renderWorld(w) {
  const c = ctx, time = w.elapsed;
  if (!w.backdrop)
    w.backdrop = shopBackdrop(w);
  c.fillStyle = "#284c41";
  c.fillRect(0, 0, 1280, 720);
  c.drawImage(w.backdrop, 0, TOP);
  if (w.windWarned)
    drawWind(c, w);
  for (const tile of w.floor.values()) {
    if (!tile.item) continue;
    const x = (tile.x + .5) * TILE, y = TOP + (tile.y + .5) * TILE;
    blob(c, x, y + 13, 16, 5, "#593d3144", null);
    sprite(c, itemSprite(tile.item), x, y - 2, 44);
  }
  const milkMachines = [];
  let cart, cinnamon;
  for (const s of w.stations.values()) {
    drawStation(c, s, time);
    if (s.type === "cart") cart = s;
    if (s.arg === "cinnamon") cinnamon = s;
    if (usesMilk(s)) milkMachines.push(s);
  }
  if (Game.hints && cart && milkMachines.some(s => s.state === "waitingForMilk"))
    highlightCounter(c, cart, "Milk jug");
  if (Game.hints && cinnamon && w.players.some(p => canAdd(w.day, p.held, "cinnamon")))
    highlightCounter(c, cinnamon, "Add cinnamon");
  if (Game.hints && w.day.day === 1 && w.served.length < 3) {
    for (const p of w.players) {
      const at = [...w.stations.values()], pot = at.find(s => s.type === "pot" && s.state !== "empty");
      let target;
      if (p.held?.kind === "cup")
        target = p.held.steps.length ? at.find(s => s.type === "window" && s.y === 6) :
                                       at.find(s => s.type === "cocoa");
      else if (p.held?.kind === "seed")
        target = at.find(s => s.type === "pot" && s.state === "empty");
      else if (p.held?.kind === "tree")
        target = at.find(s => s.type === "dock" && s.y === 6);
      else if (p.side === 0) {
        const kettle = at.find(s => s.type === "cocoa");
        target = kettle.item ? kettle : at.find(s => s.type === "cups" && s.x === 2)
      } else
        target = pot || at.find(s => s.type === "seeds");
      if (target && (target.action(p) || target.state === "brewing" || target.state === "growing")) {
        const x = target.x * 48, y = TOP + target.y * 48;
        box(c, x + 3, y + 2, 42, 42, 8, null, p.id ? "#487851" : "#b5534c", 2.5);
        if (w.elapsed < 7 && w.station(p) !== target && (target.type === "seeds" || target.type === "cups")) {
          const above = y + 66;
          bubble(
              c, x + 24, above, target.type === "seeds" ? "Take a seed" : "Take a cup",
              p.id ? PINE : RED)
        }
      }
    }
  }
  const counts = [0, 0];
  let balance = 0;
  for (const t of w.orders.rail) {
    // Count each outstanding half for the help prompt, but draw each guest only once.
    if (t.drink && !t.gotDrink) balance++;
    if (t.tree && !t.gotTree) balance--;
    const side = t.tree && !t.gotTree ? 1 : 0, i = counts[side]++;
    const x = side ? 984 : 24, y = TOP + 234 + i * 30;
    sprite(c, "guest" + t.guest, x, y, 38);
    const patience = t.left / t.patience;
    box(c, x - 11, y + 16, 22 * clamp(patience, .01, 1), 3, 1,
        patience < .25 ? RED : PINE, null)
  }
  if (w.windWarned) {
    const offset = w.blowing ? 34 : 42;
    for (const p of w.players)
      windArrows(c, p.x * TILE - w.windSign * offset, TOP + p.y * TILE - 8, w.windSign, w.blowing);
  }
  for (const p of [...w.players].sort((a, b) => a.y - b.y)) drawPlayer(c, p, w, time);
  if (Math.abs(balance) >= 3)
    bubble(c, balance > 0 ? 217 : 780, TOP + 106, "↓  Help here!");
  for (const p of w.players) {
    const s = w.station(p);
    const action = s?.prompt(p);
    if (action === "Drop" && Math.hypot(p.vx, p.vy) > .3)
      continue;
    if (Game.hints && (action || (!s && w.day.day === 1 && w.elapsed < 7)))
      drawActionHint(c, p, action);
  }
  for (let i = 0; i < 6; i++) {
    const x = 9 + i * 211;
    box(c, x, 9, 202, 76, 10, "#305348", "#56705a", 1);
    if (!w.orders.rail[i]) {
      label(c, "✧", x + 101, 48, 26, "#718772", "center")
    } else
      ticket(c, w.orders.rail[i], x, 9, 202, time)
  }
  for (const d of w.departures) {
    const f = d.age / .32;
    c.save();
    c.globalAlpha = 1 - f;
    ticket(
        c, d.ticket, 9 + d.slot * 211, 9 - (Save.data.settings.reduceMotion ? 0 : 85 * f), 202,
        time);
    c.restore()
  }
  sidebar(c, w);
  renderEffects(c, w);
  // Keep the counts visible over station outlines and brewing sparkles.
  for (const s of milkMachines) drawMilkCount(c, s);
  c.fillStyle = "#294e40";
  c.fillRect(0, 672, 1280, 48);
  for (const p of w.players) {
    if (Game.hints || w.feedbackTime[p.id] > 0) {
      const x = p.id ? 455 : 18, bind = CONTROLS[p.id], s = w.station(p);
      label(c, "P" + (p.id + 1), x, 697, 22, "#f4ce8b", "left", "bold");
      const first =
          w.feedbackTime[p.id] > 0 ? w.feedback[p.id] : s ? s.hint(p) : [bind.up, bind.left, bind.down, bind.right].map(k => KEY_NAMES[k]).join("");
      label(
          c, first, x + 40, 697, 20,
          CREAM, "left", "normal", sans, 389);
    }
  }
  c.save();
  if (w.day.newRecipe && w.elapsed < 8 && !Save.data.settings.reduceMotion) {
    c.shadowColor = GOLD;
    c.shadowBlur = 9 + 5 * Math.sin(w.elapsed * 3);
  }
  box(c, 901, 679, 242, 35, 9, GOLD, "#ffe4a3", 1.5);
  c.restore();
  box(c, 908, 683, 29, 27, 5, CREAM, INK, 1.5);
  label(c, "R", 922, 697, 21, INK, "center", "bold");
  path(c, "M958 689 Q952 685 945 687 V704 Q952 702 958 706 Q964 702 971 704 V687 Q964 685 958 689Z M958 689 V706", CREAM, INK, 1.8);
  label(c, "Recipes + Pause", 979, 697, 19, INK, "left", "bold", sans, 156);
  label(c, "Esc  Pause", 1261, 697, 20, CREAM, "right");
}
