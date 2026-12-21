import "./style.css";
import { createTide } from "../plugins/tidal-lanterns/tide";
import { createRaceScene } from "./raceScene";
import { lineUp, stepRace } from "./raceTrack";
import { createOrbitRenderer } from "./orbitThree";
import type { OrbitActor } from "./orbitScene";
import type { PlaceRider } from "./types";
let tide: ReturnType<typeof createTide> | undefined;
const isTide = () => location.hash === "#tidal-lanterns";
const el = (id: string) => document.getElementById(id)!;
const surface = el("surface"),
  markers = el("markers"),
  inspect = el("close"),
  play = el("play"),
  count = el("count") as HTMLSelectElement;
const names = {
  running: "运行中",
  waiting: "等待",
  finished: "完成",
  idle: "空闲",
  failed: "异常",
};
const colors = {
  running: "#65e2bb",
  waiting: "#ffbf62",
  finished: "#719cff",
  idle: "#b7c2d1",
  failed: "#ff656e",
};
const states = [
  "running",
  "running",
  "finished",
  "waiting",
  "running",
  "idle",
  "finished",
  "failed",
  "running",
  "running",
  "waiting",
  "running",
] as const;
let orbit = location.hash === "#orbit",
  close = false,
  selected = 0,
  paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
let actors: OrbitActor[] = [],
  bikes: ReturnType<typeof lineUp> = [];
let track: ReturnType<typeof createRaceScene> | undefined,
  space: ReturnType<typeof createOrbitRenderer> | undefined;
let frame = 0,
  last: number | undefined;
const place: PlaceRider = (id, x, y) => {
  const node = markers.children[Number(id)] as HTMLElement;
  node.style.left = `${Math.max(16, Math.min(surface.clientWidth - 16, x))}px`;
  node.style.top = `${Math.max(24, y - (orbit ? Math.min(surface.clientHeight * 0.074, surface.clientWidth * 0.047) : 0))}px`;
};
function draw(dt: number) {
  if (track) {
    stepRace(bikes, dt);
    track.draw(bikes, String(selected), place);
  }
  space?.draw(dt, place);
  tide?.render(dt);
}
function tick(now: number) {
  if (last === undefined || now - last >= 32) {
    draw(last === undefined ? 0 : Math.min(0.1, (now - last) / 1000));
    last = now;
  }
  frame = requestAnimationFrame(tick);
}
function clock() {
  cancelAnimationFrame(frame);
  last = undefined;
  play.textContent = paused ? "播放" : "暂停";
  if (!paused && !document.hidden && (track || space || tide))
    frame = requestAnimationFrame(tick);
}
function resize() {
  const { clientWidth: w, clientHeight: h } = surface;
  if (!w || !h) return;
  track?.resize(w, h, Math.min(devicePixelRatio, 1.6));
  space?.resize(w, h);
  tide?.resize(w, h, Math.min(devicePixelRatio, 2));
  draw(0);
}
function select(i: number) {
  selected = i;
  actors.forEach((a, j) => {
    a.selected = j === i;
    markers.children[j].setAttribute("aria-pressed", String(a.selected));
  });
  space?.update(actors);
  tide?.update(actors);
  el("hint").textContent = close
    ? "拖动旋转 · 滚轮缩放"
    : `#${String(i + 1).padStart(2, "0")}　${names[actors[i].state]}　/　点击编号切换角色`;
  draw(0);
}
function roster() {
  actors = states
    .slice(0, Number(count.value))
    .map((state, i) => ({
      id: String(i),
      number: i + 1,
      state,
      selected: false,
    }));
  bikes = lineUp(actors);
  markers.replaceChildren(
    ...actors.map(({ number, state }, i) => {
      const b = document.createElement("button");
      b.textContent = String(number).padStart(2, "0");
      b.style.setProperty("--dot", colors[state]);
      b.onclick = () => select(i);
      return b;
    }),
  );
  select(Math.min(selected, actors.length - 1));
}
function setView(value: boolean) {
  close = value;
  markers.hidden = close;
  space?.inspect(close);
  inspect.textContent = close ? "返回轨道" : "飞船近景";
  el("edition").textContent = close
    ? "02  /  KESTREL"
    : orbit
      ? "02  /  GOLDEN ORBIT"
      : isTide()
        ? "03  /  TIDAL LANTERNS"
        : "01  /  VELODROME";
  document.querySelector("h1")!.textContent = close
    ? "隼式运输艇"
    : orbit
      ? "暮金星环"
      : isTide()
        ? "潮汐灯海"
        : "自行车赛道";
  resize();
  select(selected);
}
function mount() {
  track?.dispose();
  space?.destroy();
  tide?.destroy();
  tide = undefined;
  track = undefined;
  space = undefined;
  const canvas = document.createElement("canvas");
  surface.replaceChildren(canvas);
  const name = orbit ? "orbit" : isTide() ? "tidal-lanterns" : "cycling";
  document.body.dataset.scene = name;
  for (const id of ["orbit", "cycling", "tidal-lanterns"])
    el(id).setAttribute("aria-pressed", String(name === id));
  el("error").hidden = true;
  inspect.hidden = !orbit;
  try {
    if (orbit) space = createOrbitRenderer(canvas, false);
    else if (isTide()) {
      tide = createTide();
      tide.mount({ canvas, place });
    } else track = createRaceScene(canvas);
  } catch {
    tide?.destroy();
    tide = undefined;
    el("error").hidden = false;
    inspect.hidden = true;
  }
  setView(false);
  clock();
}
new ResizeObserver(resize).observe(surface);
document.addEventListener("visibilitychange", clock);
play.onclick = () => {
  paused = !paused;
  clock();
};
inspect.onclick = () => setView(!close);
count.onchange = roster;
for (const id of ["orbit", "cycling", "tidal-lanterns"])
  el(id).onclick = () => {
    location.hash = id;
  };
window.onhashchange = () => {
  orbit = location.hash === "#orbit";
  mount();
};
roster();
mount();
