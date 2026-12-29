"use strict";
const CREDITS = {
  studio: "Rigg-Li Hatchery",
  creator: "MuMMaChuGGa",
  koFi: "https://ko-fi.com/mummachugga",
  testerThanks: "Thank you to all my friends for testing this game for me!",
  dedication: ["Made for my favorite gooses", "Made with love"],
  logo: "assets/logo.png",
  splash: "assets/splash.png"
};
const CONTROLS = [
  {up: "KeyW", left: "KeyA", down: "KeyS", right: "KeyD", action: "KeyF"}, {
    up: "ArrowUp",
    left: "ArrowLeft",
    down: "ArrowDown",
    right: "ArrowRight",
    action: "KeyK"
  }
];
const KEY_NAMES = {
  KeyW: "W",
  KeyA: "A",
  KeyS: "S",
  KeyD: "D",
  ArrowUp: "↑",
  ArrowLeft: "←",
  ArrowDown: "↓",
  ArrowRight: "→",
  KeyF: "F",
  KeyK: "K"
};
const CLOSING_SOON_SECONDS = 30;
const TREE_SHOP_NAME = "Tinsel Grove";
const LAST_PAIR_SECONDS = 12;
const HAT_FAILURES = 2;
function hatGoal(day) {
  const factor = day.difficulty === "hard" || day.difficulty === "finale" ? .5 : .7;
  return Math.round(day.stars[0] * factor);
}
const WIND_WARNING_SECONDS = 2;
const MAP = [
  "#####################", "#U=K=E=M==#=B=B=B===#", "#T........#.........#", "#T........#.P..P..P.#",
  "#=........#.........#", "#S.................D#", "#S........@........D#", "#S.................D#",
  "#=........#.P..P..P.#", "#.........#.........#", "#========X#=====X===#", "#####################"
];
if (MAP.length !== 12 || MAP.some(row => row.length !== 21))
  throw new Error("The shops must be 21 × 12 tiles.");
const DRINKS = {
  cocoa: {name: "Hot Cocoa", steps: ["cocoa"], day: 1, lastDay: 5},
  marshCocoa: {name: "Marshmallow Cocoa", steps: ["cocoa", "marshmallow"], day: 2},
  gingerLatte: {name: "Gingerbread Latte", steps: ["espresso", "steamedMilk", "gingerbread"], day: 4},
  pepMocha: {name: "Peppermint Mocha", steps: ["espresso", "cocoa", "peppermint", "whip"], day: 6},
  eggnog: {name: "Eggnog", steps: ["eggnog", "cinnamon"], day: 8},
  snowman: {name: "Snowman Special", steps: ["cocoa", "marshmallow", "whip", "cinnamon"], day: 10}
};
const TREES = {
  green: {name: "Spruce", color: "#69a779", day: 1},
  blue: {name: "Frost Fir", color: "#88b9c9", day: 2},
  pink: {name: "Candy Pine", color: "#e2a0ac", day: 4},
  gold: {name: "Golden Fir", color: "#e6bc58", day: 7}
};
const INGREDIENTS = {
  cocoa: "Cocoa",
  marshmallow: "Marshmallow",
  espresso: "Espresso",
  steamedMilk: "Steamed milk",
  gingerbread: "Gingerbread",
  peppermint: "Peppermint",
  whip: "Whip",
  eggnog: "Eggnog base",
  cinnamon: "Cinnamon"
};
const TIMINGS = {
  cocoa: 3,
  espresso: 2.5,
  steamedMilk: 3,
  eggnog: 3,
  water: 3,
  grow: 2,
  chop: 2,
  ornament: 1.5
};
const CHOP_RHYTHM = {swings: 4, beat: 0.5, tolerance: 0.09, maxTap: 0.22};
const GIFTS = [
  "partridge", "doves", "hens", "calling", "rings", "geese", "swans", "maids", "ladies", "lords",
  "pipers", "drummers"
];
const ORDINALS = [
  "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth",
  "eleventh", "twelfth"
];
const DAYS = [
  [
    "A Partridge in a Pear Tree", 90, 21, 24, 80, [40, 70, 90],
    "Brew hot cocoa and grow spruce trees for your first guests."
  ],
  [
    "Two Turtle Doves", 90, 19, 22, 75, [50, 85, 115],
    "Add marshmallows to cocoa and grow snowy Frost Firs."
  ],
  [
    "Three French Hens", 90, 17, 20, 70, [60, 95, 130],
    "Set a spare cup by the kettle while your partner grows the next tree."
  ],
  [
    "Four Calling Birds", 120, 14, 19, 65, [100, 155, 210],
    "Listen for the phone! Call-in guests can bring two tickets at once."
  ],
  [
    "Five Golden Rings", 120, 13, 18, 65, [110, 170, 230],
    "Use the ornament bench for trees ordered with a star."
  ],
  [
    "Six Geese a-Laying", 120, 13, 17, 60, [130, 195, 255],
    "Mind the ice by the arch. Plain Hot Cocoa is off the menu today and for the rest of Christmas."
  ],
  [
    "Seven Swans a-Swimming", 120, 12, 16, 60, [145, 215, 280],
    "Combos get 50% more time. Each elf can stay on their side! Trees go to the sleigh dock. Drinks can go to the café window or the dock."
  ],
  [
    "Eight Maids a-Milking", 120, 12, 16, 55, [150, 230, 305],
    `The eggnog tap and milk steamer each need a jug from ${TREE_SHOP_NAME} after three uses.`
  ],
  [
    "Nine Ladies Dancing", 150, 11, 15, 55, [195, 300, 395],
    "Tickets arrive in groups of three. Stock your counters between waves."
  ],
  [
    "Ten Lords a-Leaping", 150, 10, 14, 50, [215, 330, 430],
    "Make a Snowman Special with cocoa, marshmallow, whip and cinnamon."
  ],
  [
    "Eleven Pipers Piping", 150, 10, 14, 50, [220, 335, 440],
    "The pipers whistle just before each gust."
  ],
  [
    "Twelve Drummers Drumming", 180, 9, 12, 45, [300, 450, 600],
    "One last Christmas rush! Fill the shelf together."
  ]
].map(([title, time, min, max, patience, stars, news], i) => {
  const day = i + 1;
  const difficulty = day === 12 ? "finale" : day >= 9 ? "hard" : day >= 4 ? "mid" : "easy";
  const drinks = Object.keys(DRINKS).filter(k => DRINKS[k].day <= day && day <= (DRINKS[k].lastDay ?? Infinity));
  return {
    day,
    title,
    time,
    orderGap: [min, max],
    paired: day <= 3,
    patience,
    stars,
    news,
    drinks,
    newRecipe: drinks.map(id => DRINKS[id]).find(recipe => recipe.day === day),
    gift: GIFTS[i],
    trees: Object.keys(TREES).filter(k => TREES[k].day <= day),
    pots: Math.min(6, 3 + Math.floor(i / 2)),
    callIns: day >= 4,
    ornaments: day >= 5,
    ice: day >= 6,
    combos: day >= 7,
    milk: day >= 8,
    waves: day >= 9,
    wind: day >= 11,
    difficulty,
    music: difficulty,
    panicMusic: "panic-" + difficulty
  };
});
// DECISION: small silent MP3s reserve the slots. Replacing one enables music without a code change.
// Set any slot to null to omit its file entirely from a custom distribution.
const SONG_TITLES = {
  menu: "Main Menu",
  easy: "Easy", "panic-easy": "Easy · Panic",
  mid: "Mid", "panic-mid": "Mid · Panic",
  hard: "Hard", "panic-hard": "Hard · Panic",
  finale: "Finale", "panic-finale": "Finale · Panic",
  victory: "Victory", defeat: "Defeat", credits: "Credits"
};
const MUSIC = Object.fromEntries(Object.keys(SONG_TITLES).map(
    key => [key, "music/" + key + ".mp3"]));
