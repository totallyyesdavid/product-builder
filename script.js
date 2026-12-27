const $ = (id) => document.getElementById(id);
const DAY = 864e5;
const RAD = Math.PI / 180;
const DEG_PER_DAY = 360 / 29.530588853;
const mod = (n, m) => ((n % m) + m) % m;
const sin = (deg) => Math.sin(deg * RAD);
const fmt = (options) => new Intl.DateTimeFormat("en", options);

/* ---------- Astronomy ---------- */

// Moon's angle ahead of the sun: 0 new, 90 first quarter, 180 full, 270 last quarter.
// Main periodic terms from Meeus, "Astronomical Algorithms".
function elongation(time) {
  const T = (time / DAY + 2440587.5 - 2451545) / 36525;
  const D = 297.8501921 + 445267.1114034 * T;
  const M = 357.5291092 + 35999.0502909 * T;
  const N = 134.9633964 + 477198.8675055 * T;
  const F = 93.272095 + 483202.0175233 * T;
  const moon = 6.289 * sin(N) + 1.274 * sin(2 * D - N) + 0.658 * sin(2 * D)
    + 0.214 * sin(2 * N) - 0.185 * sin(M) - 0.114 * sin(2 * F)
    + 0.059 * sin(2 * D - 2 * N) + 0.057 * sin(2 * D - M - N)
    + 0.053 * sin(2 * D + N) + 0.046 * sin(2 * D - M)
    - 0.041 * sin(M - N) - 0.035 * sin(D) - 0.03 * sin(M + N);
  const sun = 1.915 * sin(M) + 0.02 * sin(2 * M);
  return mod(D + moon - sun, 360);
}

const nightOf = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 21);
const midnight = (d, add = 0) => +new Date(d.getFullYear(), d.getMonth(), d.getDate() + add);
const litFraction = (e) => (1 - Math.cos(e * RAD)) / 2;

function nextPhase(target, from) {
  let t = from + mod(target - elongation(from), 360) / DEG_PER_DAY * DAY;
  for (let i = 0; i < 6; i++) {
    t += (mod(target - elongation(t) + 180, 360) - 180) / DEG_PER_DAY * DAY;
  }
  // Near a boundary the estimate can settle on the phase just before `from`.
  return t < from ? nextPhase(target, from + 5 * DAY) : t;
}

// A day takes a principal phase's name when that exact moment falls within it.
function phaseName(date) {
  const start = elongation(midnight(date));
  const span = mod(elongation(midnight(date, 1)) - start, 360);
  const exact = [[0, "New moon"], [90, "First quarter"], [180, "Full moon"], [270, "Last quarter"]]
    .find(([angle]) => mod(angle - start, 360) < span);
  if (exact) return exact[1];
  return ["Waxing crescent", "Waxing gibbous", "Waning gibbous", "Waning crescent"][Math.floor(start / 90)];
}

/* ---------- Large moon ---------- */

const SIZE = 800;
const moon = $("moon");
moon.width = moon.height = SIZE;
const ctx = moon.getContext("2d");
const image = ctx.createImageData(SIZE, SIZE);

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (x, y) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  const u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u;
  const low = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
  return top * (1 - v) + low * v;
}
function fbm(x, y) {
  let sum = 0, amp = 0.5;
  for (let i = 0; i < 5; i++, amp /= 2, x *= 2.03, y *= 2.03) sum += amp * noise(x, y);
  return sum;
}

// Approximate near-side seas, north up: x, y, x radius, y radius, darkness.
const SEAS = [
  [-0.27, 0.52, 0.29, 0.25, 0.8], [0.27, 0.44, 0.19, 0.17, 0.85], [0.47, 0.15, 0.24, 0.19, 0.95],
  [0.82, 0.29, 0.07, 0.11, 0.9], [0.75, -0.1, 0.14, 0.19, 0.75], [0.54, -0.25, 0.11, 0.13, 0.7],
  [-0.67, 0.2, 0.25, 0.42, 0.8], [-0.4, 0.08, 0.26, 0.2, 0.65], [-0.24, -0.34, 0.2, 0.17, 0.7],
  [-0.58, -0.38, 0.12, 0.12, 0.8], [0.0, 0.83, 0.42, 0.045, 0.5], [0.05, 0.05, 0.12, 0.08, 0.4],
];
// Bright young craters: x, y, core radius, ray length.
const RAYED = [[-0.14, -0.68, 0.028, 0.75], [-0.33, 0.17, 0.026, 0.24], [-0.6, 0.14, 0.015, 0.16], [-0.67, 0.4, 0.018, 0.1]];

const craters = Array.from({ length: 420 }, (_, i) => {
  const r = Math.sqrt(hash(i, 11)) * 0.97, a = hash(i, 23) * 2 * Math.PI;
  return [r * Math.cos(a), r * Math.sin(a), 0.007 + 0.036 * hash(i, 37) ** 4];
});

const albedo = new Float32Array(SIZE * SIZE);
const relief = new Float32Array(SIZE * SIZE);
const R = SIZE / 2 - 2;
const toUnit = (px) => (px + 0.5 - SIZE / 2) / R;

(function buildSurface() {
  for (let py = 0; py < SIZE; py++) {
    for (let px = 0; px < SIZE; px++) {
      const x = toUnit(px), y = -toUnit(py);
      if (x * x + y * y > 1.02) continue;
      const wx = x + (fbm(x * 5 + 40, y * 5 + 9) - 0.48) * 0.22;
      const wy = y + (fbm(x * 5 + 7, y * 5 + 60) - 0.48) * 0.22;
      let land = 1;
      for (const [cx, cy, rx, ry, dark] of SEAS) {
        land *= 1 - dark * 0.5 * (1 - smooth(0.7, 1.15, Math.hypot((wx - cx) / rx, (wy - cy) / ry)));
      }
      const grain = fbm(x * 16 + 90, y * 16 + 30);
      let a = Math.max(land, 0.48) * (0.8 + 0.36 * grain);
      for (const [cx, cy, core, reach] of RAYED) {
        const d = Math.hypot(x - cx, y - cy);
        if (d > reach) continue;
        // Sampling around a circle keeps the rays seamless; the wobble keeps them ragged.
        const angle = Math.atan2(y - cy, x - cx) + (grain - 0.48) * 0.35;
        const streak = noise(Math.cos(angle) * 3.5 + 50, Math.sin(angle) * 3.5 + core * 999);
        a += 0.2 * (1 - smooth(core * 0.6, core * 2, d));
        a += 0.2 * smooth(0.35, 0.95, streak) * (0.5 + grain) * (1 - d / reach) ** 1.5;
      }
      const i = py * SIZE + px;
      albedo[i] = a;
      relief[i] = (grain - fbm(x * 16 + 90.12, y * 16 + 30)) * 1.1 * land;
    }
  }
  for (const [cx, cy, r] of craters) {
    const reach = Math.ceil(r * 1.3 * R);
    const ox = Math.round(cx * R + SIZE / 2), oy = Math.round(SIZE / 2 - cy * R);
    for (let py = Math.max(0, oy - reach); py <= Math.min(SIZE - 1, oy + reach); py++) {
      for (let px = Math.max(0, ox - reach); px <= Math.min(SIZE - 1, ox + reach); px++) {
        const dx = (toUnit(px) - cx) / r, d = Math.hypot(dx, (-toUnit(py) - cy) / r);
        if (d > 1.3) continue;
        const wall = d < 1 ? -d * d : (1.3 - d) / 0.3;
        relief[py * SIZE + px] += 0.17 * wall * (dx / (d || 1));
      }
    }
  }
})();

function drawMoon(e) {
  const sx = Math.sin(e * RAD), sz = -Math.cos(e * RAD);
  const data = image.data;
  for (let py = 0, i = 0; py < SIZE; py++) {
    const y = toUnit(py);
    for (let px = 0; px < SIZE; px++, i++) {
      const x = toUnit(px), rr = x * x + y * y;
      const edge = Math.min(1, Math.max(0, (1 - Math.sqrt(rr)) * R + 0.5));
      const o = i * 4;
      if (!edge) { data[o + 3] = 0; continue; }
      const sun = x * sx + Math.sqrt(Math.max(0, 1 - rr)) * sz;
      // Relief shows in the long shadows near the terminator and washes out under high sun.
      const facing = sun + relief[i] * sx * (1 - 0.85 * smooth(0, 0.6, sun));
      const light = facing > 0 ? Math.min(1, facing ** 0.55 * 1.08) : 0;
      const tone = albedo[i] * (0.13 + 0.87 * light) * 255;
      data[o] = tone;
      data[o + 1] = tone * (0.97 + 0.05 * (1 - light));
      data[o + 2] = tone * (0.89 + 0.3 * (1 - light));
      // The unlit side stays faintly visible, as it does by earthshine.
      data[o + 3] = 255 * edge * Math.min(1, 0.4 + light * 3);
    }
  }
  ctx.putImageData(image, 0, 0);
}

let shown = null;
let frame = 0;
function turnMoon(to) {
  cancelAnimationFrame(frame);
  if (shown === null || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    shown = to;
    return drawMoon(to);
  }
  const from = shown, delta = mod(to - from + 180, 360) - 180, start = performance.now();
  const step = (now) => {
    const t = Math.min(1, Math.max(0, (now - start) / 450));
    shown = mod(from + delta * (1 - (1 - t) ** 3), 360);
    drawMoon(shown);
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}

/* ---------- Calendar ---------- */

function smallMoon(e) {
  const c = document.createElement("canvas");
  c.width = c.height = 84;
  const g = c.getContext("2d");
  g.translate(42, 42);
  g.fillStyle = "#2f4b5a";
  g.beginPath();
  g.arc(0, 0, 38, 0, 2 * Math.PI);
  g.fill();
  if (e > 180) g.scale(-1, 1);
  const k = Math.cos(e * RAD);
  g.fillStyle = "#f3ead8";
  g.beginPath();
  g.arc(0, 0, 38, -Math.PI / 2, Math.PI / 2);
  g.ellipse(0, 0, 38 * Math.abs(k), 38, 0, Math.PI / 2, -Math.PI / 2, k > 0);
  g.fill();
  return c;
}

let selected = nightOf(new Date());
let view = new Date(selected.getFullYear(), selected.getMonth(), 1);
const sameDay = (a, b) => a.toDateString() === b.toDateString();

function showDay() {
  const e = elongation(+selected);
  const lit = `${Math.round(litFraction(e) * 100)}% illuminated`;
  const short = fmt({ weekday: "short", month: "short", day: "numeric" });
  $("date").textContent = fmt({ dateStyle: "full" }).format(selected);
  $("phase").textContent = phaseName(selected);
  $("lit").textContent = lit;
  $("full").textContent = short.format(nextPhase(180, midnight(selected)));
  $("new").textContent = short.format(nextPhase(0, midnight(selected)));
  moon.setAttribute("aria-label", `${phaseName(selected)}, ${lit}`);
  turnMoon(e);
}

function showMonth() {
  const year = view.getFullYear(), month = view.getMonth();
  const count = new Date(year, month + 1, 0).getDate();
  const today = new Date();
  const hasSelected = selected.getFullYear() === year && selected.getMonth() === month;
  $("month").textContent = fmt({ month: "long", year: "numeric" }).format(view);
  $("days").replaceChildren(...Array.from({ length: count }, (_, i) => {
    const date = new Date(year, month, i + 1, 21);
    const button = document.createElement("button");
    button.type = "button";
    button.append(smallMoon(elongation(+date)), String(i + 1));
    button.setAttribute("aria-label", `${fmt({ dateStyle: "full" }).format(date)}, ${phaseName(date)}`);
    button.setAttribute("aria-pressed", sameDay(date, selected));
    if (sameDay(date, today)) button.setAttribute("aria-current", "date");
    button.tabIndex = (hasSelected ? sameDay(date, selected) : i === 0) ? 0 : -1;
    if (i === 0) button.style.gridColumnStart = view.getDay() + 1;
    button.onclick = () => select(date, true);
    return button;
  }));
  if ($("year").textContent !== String(year)) showYear(year);
}

function showYear(year) {
  const day = fmt({ weekday: "short", month: "long", day: "numeric" });
  const clock = fmt({ hour: "numeric", minute: "2-digit" });
  const items = [];
  let lastMonth = -1;
  for (let t = nextPhase(180, +new Date(year, 0, 1)); new Date(t).getFullYear() === year; t = nextPhase(180, t + DAY)) {
    const date = new Date(t);
    const button = document.createElement("button");
    const time = document.createElement("span");
    button.type = "button";
    time.textContent = clock.format(date);
    button.append(day.format(date), " ", time);
    if (date.getMonth() === lastMonth) {
      const blue = document.createElement("small");
      blue.textContent = "Blue moon, second this month";
      button.append(" ", blue);
    }
    lastMonth = date.getMonth();
    button.onclick = () => {
      select(date);
      $("days").children[date.getDate() - 1].focus({ preventScroll: true });
      // Instant: a smooth scroll stalls while the large moon is being redrawn.
      $("top").scrollIntoView({ behavior: "instant" });
    };
    const item = document.createElement("li");
    item.append(button);
    items.push(item);
  }
  $("year").textContent = year;
  $("year-list").replaceChildren(...items);
}

function select(date, focus) {
  selected = nightOf(date);
  view = new Date(selected.getFullYear(), selected.getMonth(), 1);
  showMonth();
  showDay();
  if (focus) $("days").children[selected.getDate() - 1].focus();
}

function moveMonth(by) {
  view = new Date(view.getFullYear(), view.getMonth() + by, 1);
  showMonth();
}

$("prev").onclick = () => moveMonth(-1);
$("next").onclick = () => moveMonth(1);
$("today").onclick = () => select(new Date());
$("days").onkeydown = (event) => {
  const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
  const index = [...$("days").children].indexOf(document.activeElement);
  if (!by || index < 0) return;
  event.preventDefault();
  select(new Date(view.getFullYear(), view.getMonth(), index + 1 + by), true);
};

$("week").append(...["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((name) => {
  const cell = document.createElement("span");
  cell.textContent = name;
  return cell;
}));
document.querySelectorAll("[data-angle]").forEach((icon) => icon.append(smallMoon(+icon.dataset.angle)));
showMonth();
showDay();

/* ---------- Contact form ---------- */

// Without JavaScript the form still posts to Formspree and shows its thank-you page.
$("contact").onsubmit = async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  button.disabled = true;
  $("sent").textContent = "Sending…";
  try {
    const reply = await fetch(form.action, {
      method: "POST",
      body: new FormData(form),
      headers: { Accept: "application/json" },
    });
    if (!reply.ok) throw new Error(`Formspree replied ${reply.status}`);
    form.reset();
    $("sent").textContent = "Message sent. Thank you!";
  } catch {
    $("sent").textContent = "Your message wasn't sent. Please try again.";
  } finally {
    button.disabled = false;
  }
};
