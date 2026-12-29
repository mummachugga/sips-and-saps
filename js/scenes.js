"use strict";
const scenes = Game.scenes;
const go = name => Game.go(name);
const edge = (...keys) => keys.some(k => input.pressed.has(k));
const menuState = {
  selected: 0,
  buttons: [],
  back: null
};
let dayNumber = 1, slide = 0, slideAge = 0, swapChoice = false,
    resetPending = false, returnScene = "play", bookFrom = "pause", pauseAge = 0;
const settings = () => Save.data.settings;
function music(name) {
  AudioEngine.track(name)
}
function artTag(key, size) {
  return "<canvas class=\"illustration\" aria-hidden=\"true\" data-sprite=\"" + key + "\" width=\"" +
      size + "\" height=\"" + size + "\"></canvas>"
}
function paintTags() {
  ui.querySelectorAll("[data-sprite]").forEach(el => {
    const img = Art.cache.get(el.dataset.sprite);
    if (img)
      el.getContext("2d").drawImage(img, 0, 0, el.width, el.height)
  })
}
function option(text, action, icon = "", disabled = false, sub = "") {
  return {
    text, action, icon, disabled, sub
  }
}
function registerChoice(slot, choice) {
  choice.onfocus = choice.onmouseenter = () => {
    if (!choice.disabled)
      highlight(menuState.buttons.indexOf(choice))
  };
  slot.append(choice);
  menuState.buttons.push(choice);
}
function addCoffeeLink() {
  const link = document.createElement("a");
  link.className = "coffee-link";
  link.href = CREDITS.koFi;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.title = "Buy me a coffee on Ko-fi (opens in a new tab)";
  link.setAttribute("aria-label", link.title);
  link.innerHTML = `<span><canvas class="illustration" width="100" height="100" aria-hidden="true"></canvas>
    Enjoyed the game?</span> <span>You can <span class="coffee-cta">buy me a coffee on Ko-fi ↗</span></span>`;
  mug(link.querySelector("canvas").getContext("2d"), ["espresso"]);
  registerChoice(ui, link);
}
function shell(html, options = [], back = null, initial = 0) {
  ui.innerHTML = html;
  menuState.buttons = [];
  menuState.back = back;
  const slots = ui.querySelectorAll("[data-options]");
  for (const slot of slots)
    for (const o of options) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "choice";
      if (o.icon) {
        const el = document.createElement("span");
        el.className = "choice-icon";
        if (o.icon === "book") {
          el.classList.add("book-icon");
          el.setAttribute("aria-hidden", "true");
        } else
          el.textContent = o.icon;
        b.append(el)
      }
      const words = document.createElement("span");
      words.className = "words";
      const title = document.createElement("strong");
      title.textContent = o.text;
      words.append(title);
      if (o.sub) {
        const small = document.createElement("small");
        small.textContent = o.sub;
        words.append(small)
      }
      b.append(words);
      const arrow = document.createElement("span");
      arrow.className = "arrow";
      arrow.textContent = "›";
      b.append(arrow);
      b.disabled = !!o.disabled;
      if (b.disabled)
        b.title = o.sub;
      b.onclick = () => {
        AudioEngine.unlock();
        AudioEngine.play("ui_confirm");
        o.action()
      };
      registerChoice(slot, b);
    }
  paintTags();
  highlight(initial, false);
}
function highlight(index, sound = true) {
  const list = menuState.buttons;
  if (!list.length)
    return;
  const next = clamp(index, 0, list.length - 1);
  if (list[next].disabled)
    return;
  if (sound && menuState.selected !== next)
    AudioEngine.play("ui_move");
  menuState.selected = next;
  list.forEach((el, i) => el.classList.toggle("selected", i === next));
}
function moveSelection(delta) {
  const list = menuState.buttons;
  if (!list.length)
    return;
  let i = menuState.selected;
  for (let tries = 0; tries < list.length; tries++) {
    i = (i + delta + list.length) % list.length;
    if (!list[i].disabled) {
      highlight(i);
      break
    }
  }
}
function navigate() {
  if (edge("Escape") && menuState.back) {
    AudioEngine.play("ui_back");
    menuState.back();
    return
  }
  if (edge("ArrowUp", "KeyW"))
    moveSelection(-1);
  if (edge("ArrowDown", "KeyS"))
    moveSelection(1);
  if (edge("Enter", "Space"))
    menuState.buttons[menuState.selected]?.click();
}
const READING_SECONDS = 5;
function showReadingProgress(button) {
  const elapsed = Math.min(Game.age, READING_SECONDS);
  button.style.setProperty("--read-progress", elapsed / READING_SECONDS);
  const remaining = Math.ceil(READING_SECONDS - elapsed) + "s";
  const indicator = button.querySelector(".arrow");
  if (indicator.textContent !== remaining)
    indicator.textContent = remaining;
}
function startReadingHold() {
  const button = menuState.buttons[0];
  button.classList.add("reading");
  showReadingProgress(button);
}
function waitingForReadingTime() {
  const button = menuState.buttons[0];
  if (!button.disabled)
    return false;
  if (Game.age >= READING_SECONDS) {
    button.disabled = false;
    button.classList.remove("reading");
    button.querySelector(".arrow").textContent = "›";
    highlight(0, false)
  } else
    showReadingProgress(button);
  // Let the enabling frame consume any press made during the hold.
  return true
}
function card(title, body, buttons, opts = {}) {
  shell(
      "<section class=\"paper " + (opts.className || "") +
          "\"><div class=\"floret\" aria-hidden=\"true\">✦</div><h1>" + title + "</h1>" + body +
          "<div data-options class=\"actions\"></div></section>",
      buttons, opts.back, opts.initial || 0);
}
function background(time = Game.age) {
  const c = ctx, grad = c.createLinearGradient(0, 0, 1280, 720);
  grad.addColorStop(0, "#254f43");
  grad.addColorStop(.55, "#365e4c");
  grad.addColorStop(1, "#223d34");
  c.fillStyle = grad;
  c.fillRect(0, 0, 1280, 720);
  c.save();
  c.globalAlpha = .16;
  for (let x = -45; x < 1325; x += 85)
    for (let y = 25; y < 730; y += 85) {
      const X = x + (y % 2) * 36;
      star(c, X, y, 4, "#e9d8a3", null, 4);
      path(c, "M" + (X + 30) + " " + y + " q10 -9 15 0 q-6 7 -15 0", null, "#c7ceab", 1)
    }
  c.restore();
  box(c, 15, 14, 1250, 692, 21, null, "#bda975", 1.6);
  box(c, 21, 20, 1238, 680, 17, null, "#bda97566", 1);
  for (const x of [37, 1243])
    for (const y of [37, 683]) holly(c, x, y, .8);
  winterSnow(c, time, 28);
}
function dimWorld() {
  if (Game.world)
    renderWorld(Game.world);
  else
    background();
  ctx.fillStyle = "#173b32bd";
  ctx.fillRect(0, 0, 1280, 720)
}
function header(c, left, right) {
  label(c, left, 55, 55, 21, "#f7e6c7", "left", "bold", serif);
  label(c, right, 1225, 55, 20, "#e1d9bd", "right");
  line(c, 55, 80, 1225, 80, "#c9b58288", 1);
}
function clickAnywhere(action) {
  ui.innerHTML = "<button class=\"cover-button\" aria-label=\"Continue\"></button>";
  ui.firstChild.onclick = () => {
    AudioEngine.unlock();
    action()
  }
}
scenes.loading = {
  enter() {
    if (!Art.total)
      prepareArt();
    clickAnywhere(() => {
      slide++;
      slideAge = 0
    })
  },
  update(dt) {
    buildArt();
    slideAge += dt;
    if (input.any || slideAge >= 2.35) {
      slideAge = 0;
      slide++
    }
    if (slide >= 6 && Art.ready)
      go("press")
  },
  render() {
    const c = ctx, i = Math.min(5, slide);
    background();
    header(c, "Rigg-Li Hatchery", "Sips & Saps");
    c.save();
    if (!settings().reduceMotion)
      c.globalAlpha = clamp(Math.min(slideAge * 6, (2.45 - slideAge) * 6), .15, 1);
    if (i === 0) {
      if (Art.images.logo)
        fitImage(c, Art.images.logo, 444, 112, 392, 392);
      else
        label(c, "Rigg-Li Hatchery", 640, 315, 55, CREAM, "center", "bold", serif);
      CREDITS.dedication.forEach((line, i) => {
        label(c, line, 640, 550 + i * 42, 32, CREAM, "center", "italic", serif);
      });
    } else if (i === 1) {
      if (Art.images.splash)
        fitImage(
            c, Art.images.splash, 165, 88, 950, 531,
            1 + (settings().reduceMotion ? 0 : slideAge * .006));
      else
        label(c, "Sips & Saps", 640, 340, 76, CREAM, "center", "bold", serif);
      winterSnow(c, Game.age)
    } else if (i === 2) {
      sprite(c, "gift0", 640, 254, 163);
      label(c, "Two little shops. One big Christmas.", 640, 403, 48, CREAM, "center", "bold", serif);
      label(c, "Twelve gifts to unwrawp together", 640, 476, 31, "#e7d3ad", "center", "italic", serif)
    } else if (i === 3 || i === 4) {
      label(
          c, i === 3 ? "Move together" : "One key for each elf", 640, 175, 49, CREAM, "center", "bold",
          serif);
      for (let id = 0; id < 2; id++) {
        const x = 400 + id * 480, b = CONTROLS[id];
        sprite(c, "elf" + id + "-front-0-" + Number(i === 4), x, 322 + Math.sin(Game.age * 4) * 3, 150);
        const keys = i === 3 ? [b.up, b.left, b.down, b.right] : [b.action];
        const labels = keys.map(k => KEY_NAMES[k]);
        const widths = labels.map(v => v.length > 2 ? 120 : 50),
              sum = widths.reduce((a, b) => a + b, 0) + 10 * (keys.length - 1);
        let left = x - sum / 2;
        labels.forEach((v, j) => {
          box(c, left, 420, widths[j], 48, 9, CREAM, "#bb9862", 3);
          label(c, v, left + widths[j] / 2, 445, 23, INK, "center", "bold");
          left += widths[j] + 10
        });
        const tip = id ? "Tap to plant  ·  Hold to water" : "Tap to take  ·  Hold to grind";
        label(c, i === 3 ? "Player " + (id + 1) : tip, x, 505, 24, CREAM, "center");
      }
    } else {
      sprite(c, "eqpass", 640, 277, 150);
      label(c, "Stuck? Run through the center arch", 640, 403, 46, CREAM, "center", "bold", serif);
      label(c, "and help your friend!", 640, 467, 43, "#f3ce88", "center", "italic", serif)
    }
    c.restore();
    const f = Art.done / Art.total;
    box(c, 320, 634, 640, 8, 4, "#172e29", null);
    if (f > 0)
      box(c, 320, 634, 640 * f, 8, 4, GOLD, null);
    label(
        c, Art.ready ? "Any key skips a card" : "Preparing the shops · " + Math.floor(f * 100) + "%",
        640, 671, 20, CREAM, "center");
  }
};
scenes.press = {
  enter() {
    clickAnywhere(() => go("menu"))
  },
  update() {
    if (input.any)
      go("menu")
  },
  render() {
    background();
    if (Art.images.splash)
      fitImage(ctx, Art.images.splash, 144, 47, 992, 558);
    else
      label(ctx, "Sips & Saps", 640, 318, 74, CREAM, "center", "bold", serif);
    label(ctx, "Press any key to start", 640, 652, 30, CREAM, "center", "bold")
  }
};
function menuPoster() {
  background();
  const c = ctx;
  header(c, "Rigg-Li Hatchery", "Two players  •  One keyboard");
  box(c, 47, 126, 759, 434, 12, "#ad8758", "#d9c192", 2);
  box(c, 53, 132, 747, 422, 8, "#f5dfb5", null);
  if (Art.images.splash)
    fitImage(c, Art.images.splash, 57, 136, 739, 414);
  else {
    label(c, "Sips & Saps", 428, 328, 68, PINE, "center", "bold", serif);
    holly(c, 427, 402, 2)
  }
  garland(c, 52, 117, 751);
  winterSnow(c, Game.age, 20, 510);
  for (const [x, side] of [[162, 0], [690, 1]])
    sprite(
        c, "elf" + side + "-front-" + Number(Game.age % 3.9 < .17) + "-0", x,
        614 + Math.sin(Game.age * 2 + side) * 1.5, 63);
  label(c, "Two little shops. One big Christmas.", 425, 615, 27, CREAM, "center", "italic", serif);
  label(c, "Close the tab to exit.", 55, 662, 20, "#e1d9bd", "left");
  label(c, "↑ ↓  Select      Enter  Choose", 1224, 662, 20, "#e1d9bd", "right");
}
scenes.menu = {
  enter(previousScene) {
    Game.world = null;
    if (Game.phone !== phoneScreen.matches) {
      Game.phone = phoneScreen.matches;
      stage.classList.toggle("phone", Game.phone);
      resize()
    }
    if (!Game.phone && !Art.ready) {
      go("loading");
      return
    }
    music("menu");
    const story = option("Story", () => go("story"), "book");
    const musicPlayer = option("Music Player", () => go("musicPlayer"), "♫");
    const credits = option("Credits", () => go("credits"), "✧");
    if (Game.phone) {
      shell(`<section class="menu-paper">
        <div class="phone-poster">
          <img src="${CREDITS.splash}" alt="Sips &amp; Saps">
          <p>Two little shops. One big Christmas.</p>
        </div>
        <div>
          <h1>Main menu</h1>
          <p class="computer-warning">Must play on a computer!</p>
          <div data-options class="menu-list"></div>
        </div>
      </section>`, [story, musicPlayer, credits]);
      addCoffeeLink();
      return
    }
    const d = Save.data;
    shell(
        "<section class=\"menu-paper\"><div class=\"menu-ornament\">✦</div><h1>Main menu</h1><div data-options class=\"menu-list\"></div></section>",
        [
          story,
          option(
              "New Game",
              () => {
                resetPending = d.started || Save.bad;
                if (resetPending)
                  go("confirmNew");
                else {
                  swapChoice = settings().swapSides;
                  go("setup")
                }
              },
              "✦"),
          option(
              "Load Game", () => go("select"), "❖", !d.started,
              d.started ? "Day " + Math.min(d.nextDay, 12) + " · " + d.gifts.length + " gifts" :
                          "No saved game yet"),
          option("Recipe Book", () => go("cookbook"), "book"),
          option("Sound Settings", () => go("sound"), "♪"),
          musicPlayer, credits
        ], null, previousScene === "story" ? 0 : previousScene === "cookbook" ? 3 : 1);
    addCoffeeLink();
    if (Save.bad)
      notice("This save could not be read. Choose New Game for a fresh start.", 5500);
    else if (Save.unavailable)
      notice("Saving unavailable · progress stays in this tab", 5000);
  },
  update: navigate,
  exit(nextScene) {
    if (!["select", "story", "cookbook"].includes(nextScene))
      music(null)
  },
  render: menuPoster
};
// Crop both 1024 × 1536 sheets at the cream gutters, keeping the planning panels together.
const storyPages = [
  {sheet: 0, top: 0, bottom: 554, description: "Minty and Fir discover an empty shop. Minty says, “Room for a cocoa counter.” Fir says, “And look at the light for my spruces!”"},
  {sheet: 0, top: 554, bottom: 1078, description: "Minty points to their sketch. “What if we shared it?” Fir says, “Leave a doorway here!” Together they set a wooden crate in the arch."},
  {sheet: 1, top: 0, bottom: 523, description: "Fir waters a magic seed in her pot. A tiny spruce sprouts in a swirl of golden sparks. “Take your time, little one.”"},
  {sheet: 1, top: 523, bottom: 1025, description: "An empty cup waits on the counter. Minty watches the coffee drip into the pot. “Drip faster!”"},
  {sheet: 0, top: 1078, bottom: 1536, description: "On opening morning, Minty slides a cup across the crate. “First coffee, coming through!” Fir welcomes a partridge. “Careful. It’s hot.”"},
  {sheet: 1, top: 1025, bottom: 1536, description: "Outside the window, a line of customers winds through the snow. Minty asks, “Who did you tell?” Fir replies, “Just the bird!”"}
];
scenes.story = {
  enter() {
    this.page = 0;
    const back = () => go("menu");
    shell(
        `<section class="paper story-paper" aria-label="The First Pass">
          <div class="story-heading"><h1>The First Pass</h1><span class="story-count" role="status"></span></div>
          <div class="story-art"><div class="story-row">
            <img src="assets/the-first-pass.png" alt="" draggable="false">
            <img src="assets/the-first-pass-opening.png" alt="" draggable="false" hidden>
          </div></div>
          ${Game.phone ? '<p class="story-caption"></p>' : ""}
          <div class="story-actions" data-options></div>
        </section>`,
        [option("Main menu", back), option("Previous", () => this.show(this.page - 1)),
         option("Next page", () => this.advance())], back, 2);
    this.row = ui.querySelector(".story-row");
    this.sheets = this.row.querySelectorAll("img");
    this.row.onclick = () => menuState.buttons[2].click();
    this.show(0);
    menuState.buttons[2].focus({preventScroll: true});
  },
  show(page) {
    this.page = page;
    const {sheet, top, bottom, description} = storyPages[page];
    this.sheets.forEach((image, i) => image.hidden = i !== sheet);
    const image = this.sheets[sheet];
    this.row.style.aspectRatio = "1024 / " + (bottom - top);
    image.style.transform = "translateY(-" + (100 * top / 1536) + "%)";
    if (Game.phone)
      ui.querySelector(".story-caption").textContent = description;
    else
      image.alt = description;
    ui.querySelector(".story-count").textContent = "Page " + (page + 1) + " of " + storyPages.length;
    const previous = menuState.buttons[1], next = menuState.buttons[2];
    previous.disabled = page === 0;
    next.querySelector("strong").textContent = page === storyPages.length - 1 ? "Finish" : "Next page";
    if (previous.disabled && menuState.selected === 1)
      next.focus();
  },
  advance() {
    if (this.page + 1 < storyPages.length)
      this.show(this.page + 1);
    else
      go("menu");
  },
  update() {
    if (edge("ArrowRight"))
      menuState.buttons[2].click();
    else if (edge("ArrowLeft"))
      menuState.buttons[1].click();
    else
      navigate();
  },
  render: backgroundScene
};
scenes.confirmNew = {
  enter() {
    card(
        "Start a new game?", "<p>Starting over erases your gifts. Are you sure?</p>",
        [
          option("Keep my save", () => go("menu")),
          option(
              "Start over",
              () => {
                swapChoice = settings().swapSides;
                go("setup")
              })
        ],
        {back: () => go("menu")})
  },
  update: navigate,
  render: backgroundScene
};
function backgroundScene() {
  background()
}
function controlLine(id) {
  const b = CONTROLS[id];
  return [b.up, b.left, b.down, b.right].map(k => "<kbd>" + KEY_NAMES[k] + "</kbd>").join("") +
      "<br><kbd>" + KEY_NAMES[b.action] + "</kbd> Tap or hold"
}
function setup() {
  card(
      "Open the shops",
      "<div class=\"partners\">" +
          [0, 1]
              .map(id => {
                const side = swapChoice ? 1 - id : id;
                return "<div>" + artTag("elf" + side + "-front-0-0", 93) + "<h3>P" + (id + 1) + " · " +
                    (side ? "Fir" : "Minty") + "</h3><p>" + controlLine(id) + "</p></div>";
              })
              .join("") +
          "</div><p>Face an open floor tile and tap your action key to drop an item. Either elf can pick it up.</p>",
      [
        option(
            "Start Day 1",
            () => {
              Save.start(swapChoice);
              dayNumber = 1;
              go("intro")
            }),
        option(
            "Swap sides · " + (swapChoice ? "On" : "Off"),
            () => {
              swapChoice = !swapChoice;
              setup();
              highlight(1, false)
            }),
        option("Back", () => go("menu"))
      ],
      {className: "wide", back: () => go("menu")})
}
scenes.setup = {
  enter: setup,
  update: navigate,
  render: backgroundScene
};
function enterDay(n) {
  dayNumber = n;
  go("intro")
}
scenes.select = {
  enter(previousScene) {
    const lastOpenDay = Math.min(DAYS.length, Save.data.nextDay);
    const newlyUnlocked = previousScene === "gift" && scenes.gift.unlockedNextDay;
    const initialDay = previousScene === "gift" && !newlyUnlocked ? Math.min(dayNumber, lastOpenDay) : lastOpenDay;
    if (previousScene === "gift")
      music(AudioEngine.wanted || "victory");
    shell(
        "<section class=\"paper wide\"><div class=\"floret\">✦</div><h1>The 12 Days of Christmas</h1><div class=\"grid-days\"></div><div data-options class=\"actions\"></div></section>",
        [], () => go("menu"));
    const grid = ui.querySelector(".grid-days");
    for (const d of DAYS) {
      const locked = d.day > Save.data.nextDay, record = Save.data.days[d.day];
      const stars = record?.stars || 0, hat = record?.chickenHats;
      const b = document.createElement("button");
      b.className = "day-slot";
      b.disabled = locked;
      let status = "Up next";
      if (locked)
        status = "Locked";
      else if (stars)
        status = "★".repeat(stars) + "☆".repeat(3 - stars);
      else if (newlyUnlocked && d.day === lastOpenDay)
        status = "Just unlocked!";
      b.innerHTML = artTag("gift" + (d.day - 1), 57) + (hat ? artTag("chicken-hat", 54) : "") +
          "<span>Day " + d.day + "</span><small>" + status + "</small>";
      const hatLabel = hat ? " with Chicken Hat mode" : "";
      b.setAttribute("aria-label", "Day " + d.day + ", " + (stars ? stars + " of 3 stars" + hatLabel : status));
      b.title = d.title + (hat ? " · Won" + hatLabel : "");
      b.onclick = () => enterDay(d.day);
      b.onfocus = b.onmouseenter = () => {
        if (!locked)
          highlight(d.day - 1)
      };
      grid.append(b);
      menuState.buttons.push(b);
    }
    const b = document.createElement("button");
    b.textContent = "Back";
    b.className = "back";
    b.onclick = () => go("menu");
    b.onfocus = b.onmouseenter = () => highlight(menuState.buttons.indexOf(b));
    ui.querySelector(".actions").append(b);
    menuState.buttons.push(b);
    paintTags();
    highlight(initialDay - 1, false);
  },
  update() {
    if (edge("ArrowLeft", "KeyA"))
      moveSelection(-1);
    else if (edge("ArrowRight", "KeyD"))
      moveSelection(1);
    else if (edge("ArrowUp", "KeyW", "ArrowDown", "KeyS")) {
      const sign = edge("ArrowUp", "KeyW") ? -1 : 1, i = menuState.selected, j = i + sign * 4;
      if (j >= 0 && j < 12 && !menuState.buttons[j].disabled)
        highlight(j);
      else
        moveSelection(sign);
    } else
      navigate()
  },
  render: backgroundScene
};
function guideSteps(steps) {
  return `<ol>${steps.map(([sprite, station, action]) =>
    `<li>${artTag(sprite, 39)}<div><strong>${station}</strong> ${action}</div></li>`).join("")}</ol>`;
}
function shopGuide(kind, heading, title, steps) {
  return `<section class="shop-guide ${kind}-guide">
    <header><span>${heading}</span><h2>${title}</h2></header>
    ${guideSteps(steps)}
  </section>`
}
function recipeSteps(recipe, day) {
  const steps = [["eqcups", "Cup stack", "Grab an empty cup."]];
  for (const ingredient of recipe.steps) {
    if (machineSpecs[ingredient]) {
      const action = ingredient === "espresso" ? "Hold to grind until the ding. Tap to take the cup." :
                                                "Set cup down. Grab it after the ding.";
      steps.push(["eq" + ingredient, STATIONS[ingredient].name, action]);
    } else {
      const action = ingredient === "cinnamon" ? "Tap at the bottom counter to finish the drink." :
                                                "With cup in hand, tap to add.";
      steps.push(["top" + ingredient, INGREDIENTS[ingredient], action]);
    }
  }
  steps.push(["cup" + recipe.steps.join("-"), "Serve window",
              day.combos && day.day <= (recipe.lastDay ?? Infinity) ?
                  "Serve all drinks here, including combos." : "Tap to serve the drink."]);
  return steps;
}
function treeSteps(day) {
  const steps = [
    ["eqpot", "Empty pot", "Press to plant. Keep holding to water."],
    ["eqaxe", "Chop after the ding", `Hold again or tap ${CHOP_RHYTHM.swings} times as the axe lands.`]
  ];
  if (day.ornaments)
    steps.push(["eqbench", "Star orders only", "Hold at the ornament bench. Tap to take the tree after the ding."]);
  steps.push(["eqdock", "Sleigh dock", "Tap to deliver the tree."]);
  return steps;
}
function treeGuide(day) {
  const color = day.trees.find(key => TREES[key].day === day.day);
  if (color)
    return shopGuide("tree", "Saps · New tree", TREES[color].name, [
      ["bin" + color, "Seed bin", "Grab the matching seed."],
      ...treeSteps(day)
    ]);
  if (day.ornaments && !DAYS[day.day - 2]?.ornaments)
    return shopGuide("tree", "Saps · Ornament bench", "Decorate a tree", [
      ["treegreen0", "Star ticket", "Grow and chop the requested tree."],
      ["eqbench", "Ornament bench", "Hold to add a star."],
      ["treegreen1", "Finished tree", "Grab it after the ding."],
      ["eqdock", "Sleigh dock", "Tap to deliver the decorated tree."]
    ]);
  return ""
}
const drinkPages = Object.values(DRINKS);
const cookbookPages = [
  ...drinkPages.map(recipe => ({...recipe, sprite: "cup" + recipe.steps.join("-")})),
  ...Object.entries(TREES).map(([seed, tree]) => ({...tree, seed, sprite: "tree" + seed + "0"}))
];
function cookbookTip(entry, day) {
  if (entry.seed)
    return day.ornaments ? "Check for a star on the ticket before decorating your tree." :
                           "While one tree grows, you can plant another seed in a spare pot.";
  if (entry.lastDay)
    return "Plain Hot Cocoa is on the menu through Day " + entry.lastDay + ".";
  if (day.milk && entry.steps.some(step => step === "steamedMilk" || step === "eggnog"))
    return `After three uses, bring a jug from ${TREE_SHOP_NAME} to refill the machine.`;
  if (entry.steps.includes("espresso"))
    return "Keep holding your action key until you hear the espresso machine ding.";
  return "Add toppings in the order shown. Tap once for each one.";
}
function cookbookSpread(entry, reached) {
  const locked = entry.day > reached, section = entry.seed ? "Saps · " + TREE_SHOP_NAME : "Sips · Café";
  const day = DAYS[Math.max(1, reached) - 1];
  let instructions;
  if (locked) {
    instructions = `<div class="discovery">${artTag("gift" + (entry.day - 1), 148)}
      <h2>Discover on Day ${entry.day}</h2>
      <p>${DAYS[entry.day - 1].title}</p></div>`;
  } else {
    const steps = entry.seed ?
        [["bin" + entry.seed, "Seed bin", "Grab a " + entry.name + " seed."], ...treeSteps(day)] :
        recipeSteps(entry, day);
    instructions = `<h2>${entry.seed ? "Grow & deliver" : "Make & serve"}</h2>
      ${guideSteps(steps)}
      <div class="cookbook-tip"><strong>${entry.seed ? "Fir" : "Minty"}’s tip</strong> · ${cookbookTip(entry, day)}</div>`;
  }
  return `<section class="portrait${locked ? " locked" : ""}">
    <span class="ribbon">${section}</span>
    <div class="medallion">${artTag(entry.sprite, 204)}</div>
    <h2>${locked ? (entry.seed ? "Mystery tree" : "Mystery drink") : entry.name}</h2>
    <span>${locked ? "Still to discover" : "Discovered on Day " + entry.day}</span>
  </section><section class="shop-guide">${instructions}</section>`;
}
scenes.cookbook = {
  enter() {
    const back = () => go("menu");
    this.reached = Save.data.started ? Math.min(Save.data.nextDay, DAYS.length) : 0;
    const found = entries => entries.filter(entry => entry.day <= this.reached).length;
    const trees = Object.values(TREES);
    shell(
        `<section class="paper cookbook">
          <header><h1>Recipe Book</h1>
            <span>${found(drinkPages)}/${drinkPages.length} drinks &nbsp; · &nbsp; ${found(trees)}/${trees.length} trees</span>
          </header>
          <div class="spread" aria-live="polite"></div>
          <footer><span class="page-number"></span><div data-options></div></footer>
        </section>`,
        [option("Main menu", back),
         option("Go to Saps", () => this.show(this.page < drinkPages.length ? drinkPages.length : 0)),
         option("← Previous", () => this.show(this.page - 1)),
         option("Next →", () => this.show(this.page + 1))], back, 3);
    this.show(0);
  },
  show(page) {
    const spread = ui.querySelector(".spread");
    const forward = page > this.page;
    const turning = spread.childElementCount > 0;
    this.page = page;
    spread.innerHTML = cookbookSpread(cookbookPages[page], this.reached);
    paintTags();
    if (turning && !settings().reduceMotion) {
      const leaf = forward ? spread.firstElementChild : spread.lastElementChild;
      leaf.animate([{transform: "rotateY(" + (forward ? 78 : -78) + "deg)"},
                    {transform: "none"}], {duration: 240, easing: "ease-out"});
    }
    ui.querySelector(".page-number").textContent = "Page " + (page + 1) + " of " + cookbookPages.length;
    const [, jump, previous, next] = menuState.buttons;
    jump.querySelector("strong").textContent = page < drinkPages.length ? "Go to Saps" : "Go to Sips";
    previous.disabled = page === 0;
    next.disabled = page === cookbookPages.length - 1;
    if (menuState.buttons[menuState.selected].disabled)
      highlight(next.disabled ? 2 : 3, false);
  },
  update() {
    if (edge("ArrowLeft", "KeyA"))
      menuState.buttons[2].click();
    else if (edge("ArrowRight", "KeyD"))
      menuState.buttons[3].click();
    else
      navigate();
  },
  render: backgroundScene
};
function windGuide() {
  return `<section class="wind-guide">
    <h2>Wind pushes both elves</h2>
    <div>
      <canvas class="illustration" width="426" height="40">Wind right in ${WIND_WARNING_SECONDS}s</canvas>
      <canvas class="illustration" width="426" height="40">Pushing right!</canvas>
    </div>
    Watch the countdown above each shop. When the signs turn blue, the wind pushes you in the direction of the arrows. Walk against them to resist.
  </section>`
}
scenes.intro = {
  enter() {
    const d = DAYS[dayNumber - 1];
    const recipe = d.newRecipe;
    const guides = (recipe ? shopGuide("recipe", "Sips · New recipe", recipe.name, recipeSteps(recipe, d)) : "") +
        treeGuide(d) + (d.wind ? windGuide() : "");
    music(d.music);
    card(
        d.title,
        "<div class=\"day-verse\">" + artTag("gift" + (dayNumber - 1), guides ? 62 : 153) +
            "<p class=\"verse\">On the " + ORDINALS[dayNumber - 1] +
            " day of Christmas,<br>my true love gave to me…</p></div><p>" + d.news + "</p>" +
            (guides ? '<div class="shop-guides">' + guides + '</div>' : "") +
            (recipe ? '<div class="recipe-hint">During play, press <kbd>R</kbd> for recipes. Both shops pause while you read!</div>' : "") +
            "<p class=\"meta\">Day " + d.day + " &nbsp; · &nbsp; " + d.time +
            " seconds &nbsp; · &nbsp; " + d.stars[0] + " coins for a star</p>",
        [option("Open the shops", () => Save.canWearHats(d) ? go("hats") : startShift(),
                "✦", true, "Press either action key")],
        {className: guides ? "shop-intro" : "wide", back: () => go("menu")});
    if (d.wind) {
      const [warning, gust] = ui.querySelectorAll(".wind-guide canvas");
      windBanner(warning.getContext("2d"), 0, 0, 1, WIND_WARNING_SECONDS);
      windBanner(gust.getContext("2d"), 0, 0, 1, 0);
    }
    startReadingHold();
  },
  update() {
    if (edge("Escape"))
      navigate();
    else if (waitingForReadingTime())
      return;
    else if (edge(CONTROLS[0].action, CONTROLS[1].action))
      menuState.buttons[0].click();
    else
      navigate()
  },
  render: backgroundScene
};
function startShift(hats = false) {
  Game.world = new World(DAYS[dayNumber - 1], settings().swapSides, hats);
  go("countdown");
}
function hatOffer(day) {
  return `<div class="hat-offer">
    ${artTag("hat-elf0-front-0-0", 90)}
    <div><h3>Reggie’s lucky chicken hats</h3>
    Wear them together for a first star at<br>
    <strong>${hatGoal(day)} coins</strong> instead of ${day.stars[0]}.</div>
    ${artTag("hat-elf1-front-0-0", 90)}
  </div>`;
}
function retryChoices(day, returning = false) {
  const hats = Save.canWearHats(day);
  return [
    ...(hats ? [option("Wear the chicken hats!", () => startShift(true), "✦")] : []),
    option(returning ? "Play normally" : hats ? "Try again normally" : "Try again", () => startShift()),
    option("Main menu", () => go("menu"))
  ];
}
scenes.hats = {
  enter() {
    const day = DAYS[dayNumber - 1];
    card("Day " + dayNumber + " · Choose your hats", hatOffer(day), retryChoices(day, true),
         {back: () => go("menu")});
  },
  update: navigate,
  render: backgroundScene
};
scenes.countdown = {
  enter() {
    const w = Game.world;
    music(w.left <= CLOSING_SOON_SECONDS ? w.day.panicMusic : w.day.music);
    AudioEngine.play("countdown");
    this.value = 3
  },
  update(dt) {
    if (edge("KeyR")) {
      returnScene = bookFrom = "countdown";
      pauseAge = Game.age;
      go("book");
      return;
    }
    updateGuests(Game.world, dt);
    const n = Math.ceil(3 - Game.age);
    if (n < this.value) {
      this.value = n;
      AudioEngine.play("countdown", n <= 0 ? 1.5 : 1)
    }
    if (Game.age >= 3.55)
      go("play")
  },
  render() {
    renderWorld(Game.world);
    ctx.fillStyle = "#294a3d65";
    ctx.fillRect(0, 0, 1280, 720);
    blob(ctx, 503, 375, 71, 71, CREAM, "#a8885a", 4);
    label(ctx, this.value > 0 ? String(this.value) : "Go!", 503, 376, 66, PINE, "center", "bold", serif)
  }
};
scenes.play = {
  exit() {
    for (const p of Game.world.players) p.chopTap = null;
  },
  update(dt) {
    const w = Game.world;
    if (edge("KeyP", "Escape")) {
      pauseGame();
      return
    }
    if (edge("KeyR")) {
      bookFrom = "play";
      go("book");
      return
    }
    const prev = w.left;
    w.tick(dt);
    updateGuests(w, dt);
    worldEffects(w, dt);
    if (prev > CLOSING_SOON_SECONDS && w.left <= CLOSING_SOON_SECONDS)
      music(w.day.panicMusic);
    if (!w.left)
      go("results")
  },
  render() {
    renderWorld(Game.world)
  }
};
function pauseGame() {
  returnScene = Game.scene;
  pauseAge = Game.age;
  AudioEngine.play("pause");
  go("pause")
}
function resumeGame() {
  AudioEngine.play("resume");
  const to = returnScene;
  if (to === "countdown") {
    Game.scene = to;
    Game.age = pauseAge;
    ui.replaceChildren();
    input.flush()
  } else
    go(to)
}
Game.onHidden = () => {
  if (["play", "countdown"].includes(Game.scene))
    pauseGame()
};
function soundCard(title, options, layout) {
  const s = settings();
  card(
      title,
      "<div class=\"volumes\">" +
          ["master", "music", "sfx"]
              .map(
                  k => "<label>" + ({master: "Master", music: "Music", sfx: "Sound effects"}[k]) +
                      " <input aria-label=\"" + k + " volume\" type=\"range\" data-volume=\"" + k +
                      "\" min=\"0\" max=\"100\" value=\"" + Math.round(s[k] * 100) + "\"><output>" +
                      Math.round(s[k] * 100) + "%</output></label>")
              .join("") +
          "</div>", options, layout);
  for (const el of ui.querySelectorAll("[data-volume]")) {
    el.oninput = () => {
      Save.setting(el.dataset.volume, Number(el.value) / 100);
      el.nextSibling.textContent = el.value + "%"
    }
  }
}
function toggleMute() {
  Save.setting("muted", !settings().muted);
  if (Game.scene === "pause")
    refreshPause(3);
  else if (Game.scene === "sound")
    refreshSoundSettings()
}
function muteOption() {
  return option("Mute · " + (settings().muted ? "On" : "Off"), toggleMute)
}
function refreshSoundSettings() {
  const back = () => go("menu");
  soundCard("Sound Settings", [muteOption(), option("Back to menu", back)], {back})
}
scenes.sound = {
  enter: refreshSoundSettings,
  update() {
    if (edge("Escape") || document.activeElement?.type !== "range")
      navigate()
  },
  render: backgroundScene
};
function refreshPause(index = 0) {
  const s = settings();
  soundCard(
      "Shops paused",
      [
        option("Resume", resumeGame),
        option(
            "Recipe cards",
            () => {
              bookFrom = "pause";
              go("book")
            }),
        option("Keyboard test", () => go("keys")),
        muteOption(),
        option(
            "Reduce motion · " + (s.reduceMotion ? "On" : "Off"),
            () => {
              Save.setting("reduceMotion", !s.reduceMotion);
              refreshPause(4)
            }),
        option("Quit to menu", () => go("confirmQuit"))
      ],
      {className: "pause-paper", back: resumeGame, initial: index});
}
scenes.pause = {
  enter() {
    refreshPause()
  },
  update() {
    if (edge("KeyP", "Escape"))
      resumeGame();
    else if (document.activeElement?.type !== "range")
      navigate()
  },
  render: dimWorld
};
scenes.confirmQuit = {
  enter() {
    card(
        "Close the shops?", "<p>Leaving now loses this shift. Your earlier gifts are safe.</p>",
        [option("Keep playing", resumeGame), option("Quit to menu", () => go("menu"))],
        {back: () => go("pause")})
  },
  update: navigate,
  render: dimWorld
};
scenes.keys = {
  enter() {
    card(
        "Keyboard test",
        "<p>Hold keys together. Each elf’s keys light up as you press them.</p><div class=\"partners\">" +
            CONTROLS
                .map(
                    (b, i) => "<div><h3>Player " + (i + 1) + "</h3>" +
                        Object.entries(b)
                            .map(
                                ([a, k]) => "<span class=\"key-test\" data-code=\"" + k + "\"><kbd>" +
                                    KEY_NAMES[k] + "</kbd> " + a + "</span>")
                            .join("") +
                        "</div>")
                .join("") +
            "</div>",
        [option("Back to pause", () => go("pause"))], {className: "wide"})
  },
  update() {
    for (const el of ui.querySelectorAll("[data-code]"))
      el.classList.toggle("lit", input.held.has(el.dataset.code));
    if (edge("Escape", "KeyP"))
      go("pause")
  },
  render: dimWorld
};
function drinkCards(day) {
  const steps = new Set(day.drinks.flatMap(id => DRINKS[id].steps));
  const directions = ["Start with an empty cup."];
  directions.push(steps.has("espresso") ? "Hold only for espresso." : "Place it on the cocoa kettle.");
  directions.push("Tap to take the cup after each ding.");
  if ([...steps].some(step => !machineSpecs[step])) directions.push("Tap to add toppings in order.");
  const cards = day.drinks.map(id => {
    const recipe = DRINKS[id];
    const ingredients = recipe.steps.map(step => INGREDIENTS[step]).join(" → ");
    return `<div class="recipe">${artTag("cup" + recipe.steps.join("-"), 50)}
      <div><strong>${recipe.name}</strong><span>${ingredients}</span></div></div>`;
  });
  return `<section class="shop-guide">
    <h2>Café · Serve window</h2>
    <p>${directions.join(" ")}</p>
    ${cards.join("")}
    ${day.milk ? `<p>Steamer and eggnog tap · After 3 uses, fetch a milk jug from ${TREE_SHOP_NAME}. You can leave your cup in place.</p>` : ""}
  </section>`;
}
function treeCards(day) {
  const bins = day.trees.map(color =>
    `<div>${artTag("bin" + color, 44)}${TREES[color].name}${artTag("tree" + color + "0", 44)}</div>`);
  return `<section class="shop-guide">
    <h2>${TREE_SHOP_NAME} · Sleigh dock</h2>
    <p>Take the seed that matches the ticket.</p>
    <div class="seed-bins">${bins.join("")}</div>
    ${guideSteps(treeSteps(day))}
  </section>`;
}
function closeBook() {
  if (bookFrom === "countdown")
    resumeGame();
  else
    go(bookFrom);
}
scenes.book = {
  enter() {
    const d = Game.world.day;
    const orders =
        Game.world.orders.rail.filter(t => t.kind === "combo")
            .map(
                t => (t.gotDrink ? "✓ " : "") + DRINKS[t.drink].name + " + " + (t.gotTree ? "✓ " : "") +
                    (t.ornament ? "star " : "") + TREES[t.tree].name);
    card(
        "Recipe cards",
        '<div class="book-paused">Both shops are paused. Take your time!</div>' +
        `<div class="recipes">${drinkCards(d)}${treeCards(d)}</div>` +
            (d.combos ? "<h3>Combos · Either item first. Serve drinks at the window or dock. Deliver trees at the dock.</h3>" : "") +
            (orders.length ? `<div class="combo-list">${orders.map(order => `<div>${order}</div>`).join("")}</div>` : ""),
        [option(bookFrom === "pause" ? "R · Back to pause" : "R · Return to your shops", closeBook)],
        {className: "book-paper", back: closeBook});
  },
  update() {
    if (edge("KeyR"))
      closeBook();
    else
      navigate()
  },
  render: dimWorld
};
scenes.results = {
  enter() {
    const w = Game.world, n = w.stars();
    // Save at the result so closing during the celebration also preserves the win.
    const previousNextDay = Save.data.nextDay;
    Save.recordResult(w.day, w.coins, n, w.chickenHats);
    this.unlockedNextDay = Save.data.nextDay > previousNextDay && Save.data.nextDay <= DAYS.length;
    if (n > 0 && dayNumber === 12)
      music("credits");
    else
      AudioEngine.track(n > 0 ? "victory" : "defeat", () => music(null));
    AudioEngine.play("day_end");
    this.shown = 0;
    const guests = [...new Set([dayNumber - 1, ...w.served])].slice(0, 7);
    card(
        n ? "A lovely day’s work" : "A little more cheer",
        "<p class=\"meta\">Day " + dayNumber + " · " + w.day.title +
            "</p><div class=\"result-stars\" aria-label=\"" + n +
            " stars\">☆☆☆</div><p class=\"score\">" + w.coins + " coins</p><div class=\"guests\">" +
            guests.map(i => artTag("guest" + i, 60)).join("") + "</div>" +
            (n ? "<p>" + w.served.length + " happy guests. A gift is waiting for you!</p>" :
             Save.canWearHats(w.day) ? hatOffer(w.day) :
             "<p>The guests need a little more cheer! Aim for " + w.goals[0] + " coins together.</p>"),
        n ? [option("Unwrap your gift", () => go("gift"), "", true)] :
            retryChoices(w.day));
    if (n)
      startReadingHold();
  },
  update() {
    const n = Math.min(Game.world.stars(), Math.floor(Game.age / .38));
    if (n > this.shown) {
      this.shown = n;
      ui.querySelector(".result-stars").textContent = "★".repeat(n) + "☆".repeat(3 - n);
      AudioEngine.play("star", 1 + n * .12)
    }
    if (!waitingForReadingTime())
      navigate()
  },
  render: backgroundScene
};
scenes.gift = {
  enter() {
    this.unlockedNextDay = scenes.results.unlockedNextDay;
    AudioEngine.play("gift_reveal")
  },
  update() {
    if (Game.age >= 3.4) {
      if (dayNumber === 12)
        go("finale");
      else
        go("select")
    }
  },
  render() {
    background();
    header(ctx, "The Christmas gift shelf", "Day " + dayNumber + " of 12");
    label(ctx, DAYS[dayNumber - 1].title, 640, 151, 45, CREAM, "center", "bold", serif);
    const progress =
              settings().reduceMotion ? Number(Game.age >= 2.2) : clamp((Game.age - 1.3) / 1, 0, 1),
          f = progress * progress * (3 - 2 * progress);
    for (let i = 0; i < 12; i++) {
      const x = 157 + i % 6 * 193, y = 463 + Math.floor(i / 6) * 99;
      box(ctx, x - 65, y - 41, 130, 76, 10, "#ead8b4", "#aa8654", 2);
      if (i !== dayNumber - 1 && Save.data.gifts.includes(GIFTS[i]))
        sprite(ctx, "gift" + i, x, y, 74);
      else
        label(ctx, String(i + 1), x, y, 24, "#9d8363", "center", "bold", serif)
    }
    const targetX = 157 + (dayNumber - 1) % 6 * 193,
          targetY = 463 + Math.floor((dayNumber - 1) / 6) * 99, x = 640 + (targetX - 640) * f,
          y = 303 + (targetY - 303) * f;
    sprite(ctx, "gift" + (dayNumber - 1), x, y, 188 - 114 * f);
    if (!settings().reduceMotion)
      for (let i = 0; i < 12; i++) {
        const a = Game.age + i * .524;
        star(
            ctx, x + Math.cos(a) * (105 - 63 * f), y + Math.sin(a) * (81 - 42 * f), 3 + i % 4, GOLD,
            null, 4)
      }
  }
};
scenes.finale = {
  enter() {
    AudioEngine.play("finale")
  },
  update() {
    const burst = Math.floor(Game.age / 1.8);
    if (burst !== this.burst) {
      this.burst = burst;
      AudioEngine.play("firework")
    }
    if (Game.age >= 9 || (Game.age >= 3 && input.any))
      go("credits")
    else if (Game.age >= 3 && !ui.firstChild) {
      clickAnywhere(() => go("credits"));
      ui.firstChild.textContent = "Click or press any key to continue";
      ui.firstChild.setAttribute("aria-label", ui.firstChild.textContent);
      ui.firstChild.classList.add("finale-continue")
    }
  },
  render() {
    background();
    label(ctx, "Merry Christmas!", 640, 132, 76, CREAM, "center", "bold", serif);
    for (let i = 0; i < 12; i++) {
      const x = 190 + i % 6 * 180, y = 294 + Math.floor(i / 6) * 155;
      wood(ctx, x - 66, y + 49, 132, 12, "#b89166");
      if (Game.age > i * .25)
        sprite(
            ctx, "gift" + i, x, y, 114 + (!settings().reduceMotion ? Math.sin(Game.age * 2 + i) * 4 : 0))
    }
    if (!settings().reduceMotion) {
      for (let j = 0; j < 4; j++) {
        const a = (Game.age + j * .4) % 1.8 / 1.8;
        for (let i = 0; i < 10; i++) {
          const th = i * .628;
          star(
              ctx, 150 + j * 328 + Math.cos(th) * 64 * a, 142 + (j % 2) * 115 + Math.sin(th) * 64 * a,
              4 * (1 - a) + .1, GOLD, null, 4)
        }
      }
      for (let i = 0; i < 44; i++) {
        ctx.fillStyle = [GOLD, RED, "#c4dfaf"][i % 3];
        ctx.fillRect(
            (i * 173 + Math.sin(Game.age + i) * 20) % 1280, (i * 61 + Game.age * 45) % 720, 4, 8)
      }
    }
    label(
        ctx, "Twelve days, twelve gifts, two little elves.", 640, 621, 29, CREAM, "center", "italic",
        serif);
  }
};
scenes.credits = {
  startY: 620,
  scrollSpeed: 71,
  conceptCredit: "Game concept, name, and ideas by " + CREDITS.creator,
  aiCreditY: 566,
  aiCredits: [
    "Game built by ChatGPT (AI).",
    "Artwork and music generated using ChatGPT and Google Gemini.",
    "Selected music tracks edited by " + CREDITS.creator + "."
  ],
  lineSpacing: 46,
  enter(previousScene) {
    music("credits");
    if (Game.phone) {
      const back = () => go("menu");
      card("Sips &amp; Saps", `
        <p class="verse">A Christmas co-op</p>
        <h3>Minty &amp; Fir</h3>
        <p>A ${CREDITS.studio} Game<br>${this.conceptCredit}</p>
        ${this.aiCredits.map(line => `<p>${line}</p>`).join("")}
        <p>${CREDITS.testerThanks}</p>
        <img src="${CREDITS.logo}" alt="${CREDITS.studio}">
        <p class="verse">${CREDITS.dedication.join("<br>")}</p>`,
        [option("Main menu", back)], {className: "credits-paper", back});
      addCoffeeLink();
      return
    }
    const lastCreditY = this.aiCreditY + (this.aiCredits.length - 1) * this.lineSpacing;
    this.testerThanksY = lastCreditY + 106;
    this.logoOffset = this.testerThanksY + 180;
    this.scrollSeconds = (this.startY + this.logoOffset - 102) / this.scrollSpeed;
    this.finished = false;
    if (previousScene === "finale")
      shell("");
    else
      this.showMenuButton()
  },
  showMenuButton(afterFinale = false) {
    const options = [option("Main Menu", () => go("menu"))];
    if (afterFinale)
      options.push(option("Level Select", () => go("select")));
    shell(
        `<div class="corner-actions">
          <span class="return-hint${settings().reduceMotion ? "" : " pulse"}" aria-hidden="true">${afterFinale ? "Choose where to go" : "Return to menu →"}</span>
          <div data-options></div>
        </div>`, options)
  },
  update() {
    if (!Game.phone && !this.finished && Game.age >= this.scrollSeconds) {
      this.finished = true;
      if (!menuState.buttons.length)
        this.showMenuButton(true);
      addCoffeeLink();
    } else
      navigate()
  },
  render() {
    background();
    const y = this.startY - this.scrollSpeed * Math.min(Game.age, this.scrollSeconds);
    label(ctx, "Sips & Saps", 640, y, 64, CREAM, "center", "bold", serif);
    label(ctx, "A Christmas co-op", 640, y + 78, 30, GOLD, "center", "italic", serif);
    label(ctx, "Minty & Fir", 640, y + 192, 34, CREAM, "center", "bold", serif);
    sprite(ctx, "elf0-front-0-0", 565, y + 292, 108);
    sprite(ctx, "elf1-front-0-0", 712, y + 292, 108);
    label(ctx, "A " + CREDITS.studio + " Game", 640, y + 428, 30, GOLD, "center", "normal", serif);
    label(ctx, this.conceptCredit, 640, y + 484, 34, CREAM, "center", "bold", serif, 1080);
    this.aiCredits.forEach((line, i) => {
      label(ctx, line, 640, y + this.aiCreditY + i * this.lineSpacing, 28, CREAM, "center", "normal", serif, 1080);
    });
    label(ctx, CREDITS.testerThanks, 640, y + this.testerThanksY, 32, GOLD, "center", "normal", serif, 1080);
    const logoY = y + this.logoOffset;
    if (Art.images.logo)
      fitImage(ctx, Art.images.logo, 485, logoY, 310, 310);
    else
      label(ctx, CREDITS.studio, 640, logoY + 188, 46, CREAM, "center", "bold", serif);
    CREDITS.dedication.forEach((line, i) => {
      label(ctx, line, 640, logoY + 358 + i * 52, 41, CREAM, "center", "italic", serif);
    });
  }
};
scenes.musicPlayer = {
  enter() {
    const songs = Object.entries(SONG_TITLES);
    const back = () => go("menu");
    shell(`<section class="paper music-paper" aria-label="Music Player">
      <div class="record-panel">
        <h1>Music Player</h1>
        <div class="record-art" aria-hidden="true"><div class="disc"></div><div class="sleeve"></div></div>
        <p class="playback-status" role="status">Choose a song</p>
      </div>
      <div class="song-list" data-options></div>
    </section>`, [
      ...songs.map(([key, title]) => option(title, () => this.select(key), "▶", !MUSIC[key])),
      option("Back to menu", back, "‹")
    ], back);
    this.status = ui.querySelector(".playback-status");
    this.buttons = new Map(songs.map(([key, title], i) => {
      const button = menuState.buttons[i];
      button.setAttribute("aria-label", title);
      button.setAttribute("aria-pressed", "false");
      return [key, button]
    }));
  },
  select(key) {
    if (AudioEngine.wanted === key) {
      this.stop();
      return
    }
    this.showTrack(key, "Playing · " + SONG_TITLES[key]);
    AudioEngine.track(key, () => this.stop());
  },
  showTrack(key, message) {
    this.status.textContent = message;
    for (const [id, button] of this.buttons) {
      const playing = id === key;
      button.setAttribute("aria-pressed", String(playing));
      button.querySelector(".choice-icon").textContent = playing ? "■" : "▶";
    }
  },
  stop() {
    music(null);
    this.showTrack(null, "Choose a song");
  },
  update() {
    const key = AudioEngine.wanted;
    if (key && AudioEngine.missing.has(MUSIC[key])) {
      music(null);
      this.showTrack(null, SONG_TITLES[key] + " is unavailable");
    }
    navigate()
  },
  exit() {
    music(null)
  },
  render: backgroundScene
};
const updateScenes = Game.update.bind(Game);
Game.update = function(dt) {
  if (edge("KeyM")) {
    toggleMute();
    notice(settings().muted ? "Sound muted" : "Sound on", 1100)
  }
  if (edge("KeyH"))
    this.hints = !this.hints;
  if (this.scene === "countdown" && edge("Escape", "KeyP")) {
    pauseGame();
    return
  }
  updateScenes(dt);
  AudioEngine.update(dt);
};
