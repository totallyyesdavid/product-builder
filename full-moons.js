// The full moon list. Needs moon.js.

const NAMES = ["Wolf Moon", "Snow Moon", "Worm Moon", "Pink Moon", "Flower Moon", "Strawberry Moon",
  "Buck Moon", "Sturgeon Moon", "Corn Moon", "Hunter's Moon", "Beaver Moon", "Cold Moon"];

function fullMoons(year) {
  const moons = [];
  for (let t = nextPhase(180, +new Date(year, 0, 1)); new Date(t).getFullYear() === year; t = nextPhase(180, t + DAY)) {
    moons.push(new Date(t));
  }
  // The equinox moves by less than a day, which is close enough to pick the nearest full moon.
  const equinox = Date.UTC(year, 8, 22, 18);
  const harvest = moons.reduce((a, b) => (Math.abs(b - equinox) < Math.abs(a - equinox) ? b : a));
  // The Hunter's Moon is the one after the Harvest Moon, so it is sometimes in November.
  const hunter = moons[moons.indexOf(harvest) + 1];
  return moons.map((date, i) => {
    const blue = i > 0 && moons[i - 1].getMonth() === date.getMonth();
    const name = date === harvest ? "Harvest Moon" : date === hunter ? "Hunter's Moon" : blue ? "Blue Moon" : NAMES[date.getMonth()];
    return { date, name };
  });
}

const day = fmt({ weekday: "short", month: "long", day: "numeric" });
const clock = fmt({ hour: "numeric", minute: "2-digit" });
let year = new Date().getFullYear();

function showYear() {
  $("year").textContent = year;
  $("year-list").replaceChildren(...fullMoons(year).map(({ date, name }) => {
    const pad = (n) => String(n).padStart(2, "0");
    const item = document.createElement("li");
    const link = document.createElement("a");
    const title = document.createElement("strong");
    const time = document.createElement("span");
    link.href = `/?date=${year}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    title.textContent = name;
    time.textContent = `${day.format(date)}, ${clock.format(date)}`;
    link.append(title, " ", time);
    item.append(link);
    return item;
  }));
}

$("prev").onclick = () => { year--; showYear(); };
$("next").onclick = () => { year++; showYear(); };
showYear();
