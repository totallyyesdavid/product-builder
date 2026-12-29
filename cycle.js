// The animated lunar month on the phases page. Needs moon.js.
const slider = $("cycle-day");
const play = $("cycle-play");
let timer = 0;

function showCycle() {
  const days = +slider.value;
  const e = mod(days * DEG_PER_DAY, 360);
  const names = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous",
    "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];
  $("cycle-moon").replaceChildren(smallMoon(e, 440));
  $("cycle-label").textContent = `Day ${Math.floor(days)}: ${names[Math.round(e / 45) % 8]}, ${Math.round(litFraction(e) * 100)}% lit`;
}

function stop() {
  clearInterval(timer);
  timer = 0;
  play.textContent = "Play";
}

play.onclick = () => {
  if (timer) return stop();
  play.textContent = "Pause";
  timer = setInterval(() => {
    slider.value = (+slider.value + 0.2) % 29.5;
    showCycle();
  }, 50);
};
slider.oninput = () => { stop(); showCycle(); };
showCycle();
