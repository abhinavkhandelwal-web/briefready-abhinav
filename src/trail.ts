// Sticky notes trail behind the mouse on the first screen only.
const notes = ["Budget?", "Deadline?", "How many pages?", "Who writes the text?", "“ASAP”?", "“Modern”?"];
const colours = ["#ffe2a3", "#cdeccf", "#fde4e2", "#dfe6ff"];
let x = 0, y = 0, n = 0;

const calm = matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse)");

addEventListener("pointermove", (e) => {
  const overControl = (e.target as Element).closest?.(".panel");
  if (calm.matches || overControl || document.querySelector(".split")) return;
  if (Math.hypot(e.clientX - x, e.clientY - y) < 90) return;
  x = e.clientX;
  y = e.clientY;
  const el = document.createElement("span");
  el.className = "trail";
  el.setAttribute("aria-hidden", "true");
  el.textContent = notes[n % notes.length];
  el.style.cssText = `left:${x}px;top:${y}px;background:${colours[n % colours.length]};--turn:${(n % 5) * 5 - 10}deg`;
  n++;
  document.body.append(el);
  setTimeout(() => el.remove(), 900);
});
