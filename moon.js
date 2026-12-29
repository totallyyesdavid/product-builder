// Shared by every page that shows moon phases.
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

/* ---------- Small moon icons ---------- */

function smallMoon(e, size = 84) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  g.scale(size / 84, size / 84);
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

document.querySelectorAll("[data-angle]").forEach((icon) => icon.append(smallMoon(+icon.dataset.angle)));
