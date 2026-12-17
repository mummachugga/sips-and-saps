"use strict";
Game.go(Game.scenes.loading ? "loading" : "boot");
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
    Game.render();
    if (Game.transition > 0 && !Save.data.settings.reduceMotion) {
      ctx.fillStyle = "rgba(31,53,42," + (Game.transition / .16 * .27) + ")";
      ctx.fillRect(0, 0, 1280, 720);
    }
  } else
    accumulator = 0;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
