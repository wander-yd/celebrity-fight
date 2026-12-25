'use strict';

// Menu artwork and Boss portraits. Reuses the in-game characters; reads no combat state.
const VoidScene = (() => {
  const RIVALS = ['biden', 'pooh', 'mojtaba', 'putin', 'kim'];
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function rays(width, height, x, y) {
    ctx.fillStyle = '#16233f';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#1e3157';
    const reach = width + height, count = 14;
    for (let i = 0; i < count; i++) {
      const a = i * Math.PI * 2 / count + .1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * reach, y + Math.sin(a) * reach);
      ctx.lineTo(x + Math.cos(a + Math.PI / count) * reach, y + Math.sin(a + Math.PI / count) * reach);
      ctx.fill();
    }
  }
  // Portrait phones stack the art between title and buttons; wide screens put it on the right.
  function frame(width, height) {
    const tall = height > width;
    return tall
      ? { x: width / 2, y: height * .5, unit: Math.min(width / 150, height / 330) }
      : { x: width * .7, y: height * .8, unit: Math.min(width / 270, height / 135) };
  }
  function drawMenu(time) {
    const { width, height } = camera, at = frame(width, height), u = at.unit;
    if (VoidArt.supported) return VoidArt.menu(at, time);
    const bob = still ? 0 : Math.sin(time / 420);
    rays(width, height, at.x, at.y - 40 * u);
    // Debate stage.
    ctx.fillStyle = '#0f1a30';
    ctx.fillRect(0, at.y + 8 * u, width, height);
    ctx.fillStyle = '#d93a3f';
    ctx.fillRect(0, at.y + 8 * u, width, 2.5 * u);
    [[-46, 0, 1], [0, 1, 1.15], [46, 2, 1]].forEach(([dx, i, scale]) => {
      const lift = still ? 0 : Math.max(0, Math.sin(time / 520 + i * 1.7)) * 2.5;
      person(at.x + dx * u, at.y - (22 + lift) * u, RIVALS[i], u * scale * (i === 1 ? .86 : 1));
    });
    ctx.save();
    ctx.translate(at.x - 8 * u, at.y + 26 * u);
    ctx.scale(u * 1.35, u * 1.35);
    person(0, 0, 'trump', 1);
    downwardCash({ x: 0, y: 0, face: -.32 + bob * .06 }, 0);
    ctx.restore();
  }
  function drawPortrait(canvas, chapter) {
    const paint = canvas.getContext('2d');
    paint.clearRect(0, 0, canvas.width, canvas.height);
    if (VoidArt.supported) VoidArt.portrait(paint, canvas.width, canvas.height, chapter);
    else person(canvas.width / 2, canvas.height * .82, RIVALS[chapter - 1], canvas.height / (chapter === 2 ? 98 : 78), paint);
  }
  return { drawMenu, drawPortrait };
})();
