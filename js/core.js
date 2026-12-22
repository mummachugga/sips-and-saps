"use strict";
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
const pick = list => list[Math.floor(Math.random() * list.length)];
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const canvas = document.getElementById("game"), ctx = canvas.getContext("2d");
const stage = document.getElementById("stage"), ui = document.getElementById("interface");
const input = {
  held: new Set(),
  pressed: new Set(),
  released: new Set(),
  any: false,
  clear() {
    this.held.clear();
    this.flush()
  },
  flush() {
    this.pressed.clear();
    this.released.clear();
    this.any = false
  }
};
const Game = {
  scene: "boot",
  phone: false,
  age: 0,
  world: null,
  hints: true,
  scenes: {},
  transition: 0,
  go(name) {
    const previousScene = this.scene;
    this.scenes[previousScene]?.exit?.(name);
    this.scene = name;
    this.age = 0;
    this.transition = 0.16;
    ui.replaceChildren();
    ui.scrollTop = 0;
    input.flush();
    this.scenes[name]?.enter?.(previousScene)
  },
  update(dt) {
    this.age += dt;
    this.transition = Math.max(0, this.transition - dt);
    this.scenes[this.scene]?.update?.(dt);
    input.flush()
  },
  render() {
    ctx.clearRect(0, 0, 1280, 720);
    this.scenes[this.scene]?.render?.();
  }
};
function resize() {
  if (Game.phone) {
    stage.style.transform = "none";
    return
  }
  const scale = Math.min(innerWidth / 1280, innerHeight / 720), ratio = scale * (devicePixelRatio || 1);
  stage.style.transform = "scale(" + scale + ")";
  canvas.width = Math.max(1, Math.round(1280 * ratio));
  canvas.height = Math.max(1, Math.round(720 * ratio));
  ctx.setTransform(canvas.width / 1280, 0, 0, canvas.height / 720, 0, 0);
}
addEventListener("resize", resize);
resize();
addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey)
    return;
  if (["Space", "ArrowUp", "ArrowDown", "ArrowRight", "ArrowLeft", "Enter"].includes(e.code) &&
      e.target.type !== "range")
    e.preventDefault();
  if (e.repeat || input.held.has(e.code))
    return;
  input.held.add(e.code);
  input.pressed.add(e.code);
  input.any = true;
});
addEventListener("keyup", e => {
  if (input.held.delete(e.code)) input.released.add(e.code);
});
function loseFocus() {
  input.clear();
  Game.onHidden?.()
}
addEventListener("blur", loseFocus);
document.addEventListener("visibilitychange", () => {
  if (document.hidden)
    loseFocus()
});
function notice(message, ms = 2600) {
  const el = document.getElementById("notice");
  el.textContent = message;
  clearTimeout(notice.timer);
  notice.timer = setTimeout(() => el.textContent = "", ms)
}
