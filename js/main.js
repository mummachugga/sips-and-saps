"use strict";
const phoneScreen = matchMedia(
    "(max-width: 600px), (pointer: coarse) and (max-width: 1024px) and (max-height: 600px)");
// Switch layouts at the menu so resizing never interrupts a game or a song.
phoneScreen.addEventListener("change", () => {
  if (["loading", "press", "menu"].includes(Game.scene))
    Game.go("menu")
});
Game.go(phoneScreen.matches ? "menu" : "loading");
let lastFrame = 0, accumulator = 0;
function frame(stamp) {
  const elapsed = lastFrame ? Math.min((stamp - lastFrame) / 1000, 0.15) : 0;
  lastFrame = stamp;
  if (!document.hidden) {
    accumulator += elapsed;
    while (accumulator >= 1 / 60) {
      Game.update(1 / 60);
      accumulator -= 1 / 60
    }
    if (!Game.phone) {
      Game.render();
      if (Game.transition > 0 && !Save.data.settings.reduceMotion) {
        ctx.fillStyle = "rgba(31,53,42," + (Game.transition / .16 * .27) + ")";
        ctx.fillRect(0, 0, 1280, 720);
      }
    }
  } else
    accumulator = 0;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
