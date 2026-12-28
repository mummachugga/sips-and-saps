"use strict";
// All sprite paths use a 100 × 100 drawing space. The cache also supplies menu illustrations.
const INK = "#593d31", CREAM = "#fff4db", RED = "#bd5050", PINE = "#41745a", GOLD = "#efc46a";
const Art = {
  cache: new Map(),
  images: {},
  queue: [],
  done: 0,
  total: 0,
  ready: false
};
function blob(c, x, y, rx, ry, fill, stroke = INK, w = 2.5) {
  c.beginPath();
  c.ellipse(x, y, Math.max(.01, rx), Math.max(.01, ry), 0, 0, Math.PI * 2);
  paint(c, fill, stroke, w);
}
function paint(c, fill, stroke, w = 2.5) {
  if (fill) {
    c.fillStyle = fill;
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.lineJoin = "round";
    c.lineCap = "round";
    c.stroke()
  }
}
function box(c, x, y, w, h, r, fill, stroke = INK, lw = 2.5) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  paint(c, fill, stroke, lw)
}
function path(c, d, fill = null, stroke = INK, w = 2.5) {
  const p = new Path2D(d);
  c.lineCap = "round";
  c.lineJoin = "round";
  if (fill) {
    c.fillStyle = fill;
    c.fill(p)
  }
  if (stroke) {
    c.lineWidth = w;
    c.strokeStyle = stroke;
    c.stroke(p)
  }
}
function line(c, x, y, X, Y, color, w = 2) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  paint(c, null, color, w)
}
function star(c, x, y, r, fill = GOLD, stroke = INK, n = 5) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = i * Math.PI / n - Math.PI / 2, rr = i % 2 ? r * .47 : r;
    const X = x + Math.cos(a) * rr, Y = y + Math.sin(a) * rr;
    i ? c.lineTo(X, Y) : c.moveTo(X, Y)
  }
  c.closePath();
  paint(c, fill, stroke, Math.max(1, r * .12));
}
function local(c, x, y, scale, draw, angle = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  draw(c);
  c.restore()
}
function holly(c, x, y, size = 1) {
  local(c, x, y, size, g => {
    path(
        g,
        "M0 0 Q-13 -2 -20 -13 L-13 -12 L-14 -18 Q-3 -17 0 -2 M1 0 Q4 -15 18 -17 L15 -11 L21 -10 Q12 -1 1 0",
        "#659565", "#365e46", 1.6);
    for (const [bx, by] of [[-3, 0], [3, 1], [0, -4]])
      blob(g, bx, by, 3.2, 3.2, "#c94e48", "#853b36", 1);
  });
}
function pine(c, color = "green", ornament = false) {
  const base = TREES[color].color;
  box(c, 43, 70, 14, 21, 3, "#946748");
  blob(c, 50, 87, 22, 4, "#73553d22", null);
  path(
      c,
      "M50 10 Q45 20 32 33 Q30 37 38 37 Q30 49 21 54 Q18 59 29 59 Q21 69 13 74 Q10 79 20 80 Q33 85 49 82 Q65 88 84 79 Q88 76 80 72 L70 59 Q85 61 79 54 Q68 45 61 37 Q71 39 68 33 Q57 22 53 11 Q51 7 50 10Z",
      base);
  path(c, "M33 34 Q46 37 57 32 M26 55 Q39 61 54 54 M49 77 Q63 80 72 74", null, "#faf0c2", 2.2);
  if (color === "blue")
    path(
        c, "M51 10 L39 28 Q44 32 49 26 Q54 31 61 28Z M24 52 Q30 61 38 55 Q43 59 50 53", "#e6f5ed",
        "#e6f5ed", 2);
  if (color === "pink")
    path(c, "M39 32 Q48 39 65 35 M30 50 Q43 61 72 54 M20 72 Q47 84 76 68", null, "#fff3dd", 4);
  if (color === "gold") {
    star(c, 43, 41, 5, CREAM, null, 4);
    star(c, 63, 65, 6, CREAM, null, 4)
  }
  if (ornament) {
    path(c, "M33 42 Q50 60 67 48 M25 62 Q44 77 70 65", null, GOLD, 2);
    for (const [x, y] of [[38, 46], [54, 57], [34, 69], [65, 65]]) blob(c, x, y, 4, 4, RED);
    star(c, 51, 12, 12)
  }
}
function mug(c, steps = []) {
  const last = steps.at(-1), milk = steps.includes("steamedMilk"), nog = steps.includes("eggnog");
  path(c, "M68 40 Q93 33 91 52 Q89 70 70 70 L69 61 Q82 61 82 51 Q83 46 70 49Z", "#d8ac86");
  path(
      c, "M19 38 Q17 71 29 80 Q49 91 69 79 Q77 66 75 38Z",
      nog      ? "#e7ba6c" :
          milk ? "#e6a47f" :
                 "#df8d83");
  path(c, "M26 52 L28 65", null, "#fbe4ca", 4);
  blob(c, 47, 39, 28, 8, steps.length ? nog ? "#f0d491" : milk ? "#c69467" : "#67432f" : CREAM);
  star(c, 48, 64, 8, CREAM, null, 4);
  if (steps.includes("marshmallow")) {
    box(c, 30, 26, 14, 12, 3, CREAM);
    box(c, 48, 27, 13, 12, 3, "#fff7ea")
  }
  if (steps.includes("gingerbread"))
    local(c, 43, 9, .41, g => topping(g, "gingerbread"));
  if (steps.includes("peppermint"))
    local(c, 42, -2, .51, g => topping(g, "peppermint"));
  if (steps.includes("whip"))
    path(c, "M28 37 Q21 29 38 27 Q33 21 46 18 Q54 16 51 11 Q65 18 59 24 Q77 35 65 39Z", CREAM);
  if (last === "cinnamon") {
    if (nog) {
      // A full stick stays legible even on a small combo ticket.
      path(c, "M54 37 L70 6 L80 11 L64 40Z", "#bb6837", INK, 3);
      line(c, 61, 33, 72, 12, "#f2b36e", 2.5);
    }
    for (const [x, y] of [[36, 33], [48, 36], [53, 28], [58, 33], [43, 29]])
      blob(c, x, y, 1.8, 1.4, "#996440", null)
  }
}
function topping(c, name) {
  if (name === "marshmallow") {
    box(c, 15, 38, 32, 31, 8, "#fff5e4");
    box(c, 46, 43, 35, 30, 8, "#f2ddd5");
    box(c, 34, 21, 30, 27, 7, "#fff9ed")
  }
  if (name === "gingerbread") {
    path(
        c,
        "M37 37 Q23 15 48 14 Q71 13 63 37 L78 33 Q92 35 80 48 L66 55 L74 74 Q74 88 61 80 L49 67 L38 80 Q23 87 26 73 L33 56 L17 48 Q9 34 23 34Z",
        "#ba8657");
    blob(c, 43, 27, 2, 2, INK, null);
    blob(c, 54, 27, 2, 2, INK, null);
    blob(c, 50, 50, 3, 3, CREAM, null);
    line(c, 35, 70, 30, 72, CREAM, 3);
  }
  if (name === "peppermint") {
    blob(c, 50, 46, 29, 29, "#fff0d9");
    for (let i = 0; i < 6; i++)
      local(
          c, 50, 46, 1, g => path(g, "M0 0 Q18 -3 28 -6 A29 29 0 0 0 21 -19 Q15 -9 0 0", RED, null),
          i * Math.PI / 3)
  }
  if (name === "whip")
    path(
        c,
        "M13 73 Q8 59 29 55 Q22 42 41 38 Q38 29 52 23 Q58 20 52 11 Q72 17 67 36 Q82 41 74 53 Q93 64 82 75 Q49 84 13 73Z",
        CREAM);
  if (name === "cinnamon") {
    for (const [x, y] of [[13, 48], [22, 61]])
      local(c, x, y, 1, g => {
        box(g, 0, 0, 63, 14, 7, "#bf875e");
        blob(g, 8, 7, 5, 5, "#835539");
        line(g, 16, 5, 55, 5, "#e1aa7d", 2)
      }, -.42)
  }
}
function chickenHat(c, face) {
  const white = "#fffdf1";
  path(c, "M37 14 C27 4 39 0 44 7 C46 -1 57 0 55 8 C65 0 72 10 60 16Z", "#e74b40");
  path(c, "M16 35 Q18 9 49 10 Q80 8 83 35 Q49 30 16 35Z", white);
  for (const x of [19, 79])
    blob(c, x, 31, 7, 6, white);
  if (face === "back") {
    path(c, "M41 23 Q44 30 49 24 Q54 30 58 22", null, "#dbbc88", 2);
    return;
  }
  const x = face === "left" ? 37 : face === "right" ? 61 : 49;
  for (const eye of [x - 10, x + 10])
    blob(c, eye, 21, 3.2, 3.8, "#422921", null);
  path(c, "M" + x + " 35 l-9 -8 q9 -7 18 0Z", "#ffb632", INK, 2);
}
function elf(c, side = 0, face = "front", blink = false, carrying = false, hats = false) {
  const outfit = side ? "#56805c" : "#ca6461", hair = "#e5ad70", skin = "#ffe0b7";
  blob(c, 50, 91, 29, 4, "#5f402d32", null);
  for (const x of [32, 54]) {
    box(c, x, 78, 13, 13, 4, "#995840");
    box(c, x - 3, 86, 18, 8, 4, "#76503d")
  }
  path(c, "M34 56 Q49 51 64 57 L72 80 Q52 90 27 80Z", outfit);
  if (!side && face !== "back")
    path(c, "M38 58 L59 58 L63 77 Q50 84 33 77Z", CREAM);
  if (side) {
    path(c, "M31 58 Q48 63 67 55 L68 61 Q56 68 34 65Z", "#d9a04e");
    line(c, 57, 64, 61, 74, "#b96845", 6)
  }
  for (const x of [25, 72]) blob(c, x, carrying ? 54 : 68, 6, 7, skin);
  path(c, "M25 41 L11 34 Q10 49 25 52 M71 41 L85 34 Q87 48 72 52", skin);
  blob(c, 49, 42, 28, 22, face === "back" ? hair : skin);
  if (face !== "back") {
    path(
        c,
        "M21 43 Q19 17 43 18 Q64 13 75 33 Q67 39 62 33 Q61 40 55 38 L51 31 Q47 42 33 41 L34 34 Q28 44 22 47Z",
        hair);
    const k = face === "left" ? -5 : face === "right" ? 5 : 0;
    for (const x of [39, 58]) {
      if (blink)
        path(c, "M" + (x + k - 2) + " 45 q2 -2 5 0", null, INK, 2);
      else {
        blob(c, x + k, 45, 2.7, 3.7, INK, null);
        blob(c, x + k - .7, 44, .8, 1, CREAM, null)
      }
    }
    for (const x of [32, 65]) blob(c, x + k, 50, 4.7, 2.4, "#eaa28c", null);
    path(c, "M" + (46 + k) + " 53 q3 3 6 -1", null, INK, 1.6);
  }
  if (hats)
    return chickenHat(c, face);
  path(c, "M19 33 Q21 12 43 8 Q62 3 76 15 Q83 21 82 31 Q75 25 70 27 Q47 21 22 37Z", outfit);
  if (!side) {
    path(
        c, "M31 20 Q42 10 54 9 L61 10 Q45 15 40 24Z M58 22 Q66 15 72 14 L76 18 Q70 19 67 24Z", CREAM,
        null);
    blob(c, 82, 29, 7, 7, CREAM)
  } else {
    path(c, "M48 10 Q34 7 36 1 Q46 0 49 9 Q51 -1 62 0 Q61 8 49 11Z", "#a3b577")
  }
  path(c, "M21 29 Q43 16 70 24 L71 29 Q43 24 22 36Z", side ? "#a0aa78" : "#f8e7c8");
  if (!side)
    holly(c, 27, 29, .42);
}
const GUEST_COLORS = [
  "#c99366", "#d9c5ad", "#edc794", "#b9b9ca", "#dda977", "#e0ddd0", "#f3e1d7", "#c5a08b", "#d4b0ba",
  "#cfa682", "#b6c8ad", "#bd987d"
];
function critter(c, i, face = "front") {
  const col = GUEST_COLORS[i % 12], bird = i < 4 || i === 5 || i === 6;
  if (!bird) {
    blob(c, 29, 28, 9, 13, col);
    blob(c, 69, 28, 9, 13, col)
  }
  blob(c, 50, 51, 31, 29, col);
  if (face !== "back") {
    c.save();
    if (face === "right") c.translate(10, 0);
    blob(c, 50, 68, 22, 11, "#f6e0c2", null);
    for (const x of [39, 60]) {
      blob(c, x, 47, 3, 4, INK, null);
      blob(c, x - 1, 46, 1, 1, CREAM, null)
    }
    blob(c, 32, 55, 5, 3, "#e4a291", null);
    blob(c, 67, 55, 5, 3, "#e4a291", null);
    path(c, bird ? "M46 53 L56 53 L50 59Z" : "M45 53 Q50 49 55 53 L50 58Z", bird ? GOLD : INK);
    c.restore();
  }
  if (i % 3 === 0) {
    path(c, "M27 30 Q35 9 55 12 L67 27Z", RED);
    blob(c, 55, 12, 4, 4, CREAM);
    box(c, 25, 26, 42, 6, 3, CREAM)
  } else if (i % 3 === 1) {
    path(c, "M33 29 Q39 18 45 23 Q50 11 54 23 Q62 16 64 29Z", PINE)
  } else
    holly(c, 30, 28, .58);
}
function bird(c, col, kind) {
  path(
      c, "M24 61 Q9 59 8 44 L29 48 Q32 31 48 33 Q54 16 67 22 Q82 28 73 45 Q78 64 61 72 Q38 80 24 61Z",
      col);
  path(c, "M33 52 Q46 44 57 51 Q49 67 35 60Z", "#cda879");
  path(c, "M74 31 L86 36 L74 40Z", GOLD);
  blob(c, 65, 32, 2.5, 3, INK, null);
  line(c, 46, 72, 44, 79, INK, 2.3);
  line(c, 57, 72, 57, 78, INK, 2.3);
  if (kind === "hen") {
    for (const x of [54, 61, 67]) blob(c, x, 22, 4, 6, RED)
  }
}
function gift(c, i) {
  if (i === 0) {
    local(c, 2, 2, .96, g => pine(g, "green"));
    for (const [x, y] of [[34, 49], [61, 62], [44, 75]]) blob(c, x, y, 5, 7, GOLD);
    local(c, 35, -2, .65, g => bird(g, "#dfaa75"))
  }
  if (i === 1 || i === 2 || i === 3) {
    const n = i + 1;
    for (let k = 0; k < n; k++) {
      const points = n === 2 ? [[0, 2], [34, 21]] :
          n === 3            ? [[0, 2], [39, 4], [19, 38]] :
                               [[0, -2], [41, 0], [0, 35], [41, 37]];
      const [x, y] = points[k];
      local(
          c, x, y, n === 2 ? .73 : .60,
          g => bird(
              g,
              i === 2     ? "#efd0a1" :
                  i === 3 ? "#bdc3da" :
                            "#f7ebd4",
              i === 2 ? "hen" : "dove"))
    }
    if (i === 3) {
      path(c, "M68 63 Q79 59 87 66 L83 71 L76 67 L71 69Z", "#47614f");
      box(c, 72, 71, 12, 7, 2, PINE)
    }
  }
  if (i === 4) {
    for (const [x, y] of [[28, 36], [50, 29], [72, 36], [38, 59], [62, 59]]) {
      blob(c, x, y, 13, 16, null, INK, 7);
      blob(c, x, y, 13, 16, null, GOLD, 4.5)
    }
  }
  if (i === 5 || i === 6) {
    path(
        c,
        "M13 52 Q23 59 47 50 Q53 48 56 35 Q56 16 70 17 Q83 18 84 30 L78 34 Q73 24 68 30 Q65 34 66 46 Q67 64 53 72 Q22 85 13 52Z",
        "#f7eddb");
    path(c, "M76 28 L91 34 L79 37Z", GOLD);
    blob(c, 74, 26, 2, 2, INK, null);
    path(c, "M26 58 Q40 63 52 53 Q50 69 33 67", null, "#bfa992", 2);
    if (i === 5) {
      for (const x of [64, 78]) blob(c, x, 73, 8, 11, GOLD)
    } else {
      path(c, "M12 79 Q24 72 36 79 T62 79 T88 78", null, "#73a8b5", 4);
      star(c, 30, 35, 8, GOLD, null, 4)
    }
  }
  if (i === 7) {
    path(c, "M29 33 Q17 26 17 15 L31 24 M62 27 Q75 14 72 13 L74 30Z", GOLD);
    blob(c, 22, 38, 12, 7, "#ad8067");
    blob(c, 72, 38, 12, 7, "#ad8067");
    blob(c, 47, 46, 24, 21, CREAM);
    blob(c, 37, 40, 8, 8, "#916d53", null);
    blob(c, 37, 43, 2.5, 3, INK, null);
    blob(c, 57, 43, 2.5, 3, INK, null);
    blob(c, 46, 57, 16, 9, "#e6aca2");
    path(c, "M55 65 Q56 39 75 46 Q86 49 80 70", null, INK, 3);
    path(c, "M49 62 L85 62 L79 85 L56 85Z", "#8faaa6");
    blob(c, 67, 62, 18, 5, CREAM);
  }
  if (i >= 8) {
    const body = ["#c47589", "#719d7c", "#d59c60", "#c76856"][i - 8];
    line(c, 46, 70, 36, 86, INK, 5);
    line(c, 55, 71, i === 9 ? 75 : 63, i === 9 ? 63 : 84, INK, 5);
    path(
        c,
        i === 8 ? "M43 43 Q48 49 55 43 Q59 60 77 69 Q51 83 24 69 Q40 56 43 43Z" :
                  "M40 42 L58 42 L65 70 Q50 76 34 69Z",
        body);
    line(c, 40, 48, 23, i === 8 ? 33 : 51, INK, 4);
    line(c, 57, 48, 74, 34, INK, 4);
    blob(c, 48, 31, 13, 14, "#f6d6af");
    blob(c, 51, 30, 2, 2, INK, null);
    if (i === 8) {
      blob(c, 34, 22, 7, 7, "#8b624c");
      holly(c, 42, 22, .45)
    } else {
      box(c, 34, 17, 28, 7, 3, PINE);
      path(c, "M38 17 L39 4 L55 4 L58 17Z", i === 11 ? RED : PINE)
    }
    if (i === 10) {
      for (const x of [53, 60, 67]) {
        line(c, x, 61, x + 9, 35, INK, 5);
        line(c, x, 60, x + 9, 35, GOLD, 2)
      }
      blob(c, 55, 60, 14, 10, RED)
    }
    if (i === 11) {
      box(c, 43, 55, 35, 22, 4, RED);
      for (const x of [45, 55, 65]) path(c, "M" + x + " 57 l5 16 l5 -16", null, GOLD, 2);
      line(c, 36, 40, 62, 55, INK, 3);
      line(c, 79, 38, 65, 56, INK, 3)
    }
  }
}
function equipment(c, type, arg) {
  switch (type) {
    case "cups":
      for (let i = 0; i < 3; i++) local(c, 10, 30 - i * 13, .78, g => mug(g));
      break;
    case "cocoa":
      path(c, "M26 42 Q21 6 51 9 Q71 10 71 41", null, INK, 6);
      path(c, "M26 50 L8 39 L12 53 L28 66Z", "#aa7558");
      blob(c, 51, 56, 31, 26, "#c68964");
      blob(c, 51, 37, 24, 6, "#e1b381");
      blob(c, 50, 30, 6, 5, INK);
      path(c, "M31 51 Q27 60 34 65", null, "#f6cca0", 4);
      break;
    case "espresso":
      box(c, 23, 15, 54, 65, 7, "#92a9a1");
      box(c, 24, 19, 52, 23, 5, RED);
      blob(c, 38, 29, 7, 7, CREAM);
      line(c, 38, 29, 41, 24, INK);
      box(c, 33, 47, 33, 22, 2, "#614b3d");
      local(c, 37, 40, .3, g => mug(g));
      box(c, 18, 73, 65, 9, 4, "#bda27e");
      break;
    case "steamedMilk":
    case "cart":
      path(c, "M57 36 Q87 29 80 54 Q74 65 62 61", null, INK, 6);
      path(
          c, "M30 23 L60 23 L61 36 Q70 42 70 53 L70 78 Q49 88 24 77 L25 50 Q24 39 32 35Z",
          type === "cart" ? "#e8e4cf" : "#9cbbb7");
      box(c, 29, 19, 33, 8, 3, type === "cart" ? "#7ca09b" : "#ccc7b2");
      blob(c, 47, 59, 12, 13, CREAM);
      path(c, "M47 49 Q36 63 47 66 Q58 63 47 49Z", "#83b7c0");
      break;
    case "eggnog":
      box(c, 27, 19, 46, 56, 8, "#dcb970");
      box(c, 23, 15, 54, 9, 4, INK);
      line(c, 51, 55, 77, 55, INK, 6);
      line(c, 77, 55, 77, 65, INK, 6);
      star(c, 49, 39, 9, CREAM);
      break;
    case "pot":
      path(c, "M23 50 L78 50 L69 82 Q50 89 32 80Z", "#bd8065");
      box(c, 18, 43, 65, 13, 4, "#da9d78");
      blob(c, 50, 44, 29, 7, "#6e5041");
      path(c, "M32 62 L35 72", null, "#ebbb94", 4);
      break;
    case "seeds":
      path(c, "M25 18 L73 15 L80 77 L29 83Z", "#f1ddaa");
      line(c, 29, 25, 69, 23, "#af8c61", 2);
      local(c, 28, 28, .5, g => pine(g, arg));
      break;
    case "bench":
      star(c, 50, 42, 23);
      blob(c, 28, 68, 9, 10, RED);
      blob(c, 68, 65, 8, 9, "#9bb8a5");
      break;
    case "trash":
      box(c, 26, 34, 49, 45, 6, "#91a59a");
      box(c, 20, 26, 60, 10, 4, "#b3bb9f");
      box(c, 41, 19, 18, 6, 3, INK);
      line(c, 40, 44, 40, 68, "#59756a", 3);
      line(c, 58, 44, 58, 68, "#59756a", 3);
      break;
    case "pass":
      path(c, "M14 40 H62 L56 30 L81 45 L56 58 L62 48 H14Z", CREAM);
      path(c, "M82 62 H37 L43 54 L19 68 L44 82 L38 71 H82Z", GOLD);
      break;
    case "window":
      mug(c, ["cocoa"]);
      break;
    case "dock":
      path(
          c, "M10 49 Q17 64 38 63 L72 58 L77 35 Q82 28 87 35 L83 60 Q78 72 60 73 L25 75 Q12 71 10 49Z",
          RED);
      path(c, "M13 79 Q19 85 35 83 L83 76 Q92 72 88 68", null, GOLD, 5);
      holly(c, 63, 54, .55);
      break;
    case "water":
      path(c, "M32 42 Q24 15 53 20 Q67 24 62 47", null, INK, 5);
      box(c, 22, 40, 44, 35, 7, "#9cbeb5");
      path(c, "M62 53 L83 35 L87 40 L66 67Z", "#91b1aa");
      break;
    case "axe":
      line(c, 29, 80, 68, 20, "#875f43", 8);
      path(c, "M48 29 Q61 31 71 19 L87 32 Q76 54 54 49Z", "#bfc9c0");
      break;
    case "hand":
      path(
          c,
          "M25 53 Q18 39 25 38 L36 48 L35 25 Q37 16 42 24 L45 40 L45 17 Q48 10 52 19 L55 40 L57 21 Q60 17 63 24 L63 43 L68 32 Q73 28 74 38 L71 60 Q68 77 50 80 Q34 78 25 53Z",
          CREAM);
      break;
    case "work":
      path(c, "M25 72 L55 37 L65 46 L37 81Z", "#c49360");
      path(c, "M40 36 L55 17 Q65 17 81 34 L70 48 L59 41 L51 47Z", "#abc2bb");
      break;
  }
}
function seedIcon(c, color) {
  blob(c, 49, 59, 20, 22, TREES[color].color);
  path(c, "M48 41 Q32 37 32 24 Q49 25 50 39 Q54 21 70 20 Q69 34 50 42Z", "#8db57a");
  if (color !== "green")
    star(c, 50, 60, 8, CREAM, null, color === "blue" ? 6 : color === "pink" ? 4 : 5);
}
function cacheSprite(key, draw, size = 115) {
  Art.queue.push(() => {
    const a = document.createElement("canvas");
    a.width = a.height = size;
    const g = a.getContext("2d");
    g.scale(size / 100, size / 100);
    draw(g);
    Art.cache.set(key, a);
    Art.done++
  });
}
function prepareArt() {
  cacheSprite("chicken-hat", g => local(g, 0, 31, 1, c => chickenHat(c, "front")));
  for (const side of [0, 1])
    for (const face of ["front", "left", "right", "back"])
      for (const blink of [0, 1])
        for (const carry of [0, 1]) {
          const key = "elf" + [side, face, blink, carry].join("-");
          cacheSprite(key, g => elf(g, side, face, blink, carry));
          cacheSprite("hat-" + key, g => elf(g, side, face, blink, carry, true));
        }
  for (let i = 0; i < 12; i++) {
    cacheSprite("gift" + i, g => gift(g, i), 288);
    cacheSprite("guest" + i, g => critter(g, i));
    for (const face of ["right", "back"])
      cacheSprite(face + "Guest" + i, g => critter(g, i, face));
  }
  for (const color of Object.keys(TREES)) {
    for (const o of [0, 1]) cacheSprite("tree" + color + o, g => pine(g, color, o), o ? 115 : 256);
    cacheSprite("seed" + color, g => seedIcon(g, color));
    cacheSprite("bin" + color, g => equipment(g, "seeds", color))
  }
  for (const k
           of ["cups", "cocoa", "espresso", "steamedMilk", "eggnog", "cart", "pot", "bench", "trash",
               "pass", "dock", "window", "water", "axe", "hand", "work"])
    cacheSprite("eq" + k, g => equipment(g, k));
  for (const k of ["marshmallow", "gingerbread", "peppermint", "whip", "cinnamon"])
    cacheSprite("top" + k, g => topping(g, k));
  const cups = new Map([["cup", []]]);
  for (const r of Object.values(DRINKS))
    for (let n = 1; n <= r.steps.length; n++) {
      const steps = r.steps.slice(0, n);
      cups.set("cup" + steps.join("-"), steps)
    }
  for (const [key, steps] of cups) cacheSprite(key, g => mug(g, steps), 256);
  Art.total = Art.queue.length + 3;
  Art.queue.push(() => {
    if (typeof AudioEngine !== "undefined")
      AudioEngine.prime();
    Art.done++
  });
  for (const k of ["splash", "logo"]) {
    const img = new Image();
    img.onload = () => {
      Art.images[k] = img;
      Art.done++
    };
    img.onerror = () => {
      Art.done++
    };
    img.src = CREDITS[k]
  }
}
function buildArt() {
  for (let i = 0; i < 9 && Art.queue.length; i++) Art.queue.shift()();
  Art.ready = Art.done >= Art.total
}
function sprite(c, key, x, y, size, h = size) {
  const a = Art.cache.get(key);
  if (a)
    c.drawImage(a, x - size / 2, y - h / 2, size, h)
}
function itemSprite(item) {
  if (!item)
    return "";
  if (item.kind === "cup")
    return "cup" + item.steps.join("-");
  if (item.kind === "tree")
    return "tree" + item.color + Number(item.ornament);
  return item.kind === "seed" ? "seed" + item.color : "eqcart";
}
function fitImage(c, img, x, y, w, h, zoom = 1) {
  if (!img)
    return;
  const s = Math.min(w / img.naturalWidth, h / img.naturalHeight) * zoom;
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.drawImage(
      img, x + (w - img.naturalWidth * s) / 2, y + (h - img.naturalHeight * s) / 2, img.naturalWidth * s,
      img.naturalHeight * s);
  c.restore()
}
