// Run after the installable bundle inside a real dedicated worker.
function check(ok, message) {
  if (!ok) throw Error(message);
}
function instance() {
  const canvas = new OffscreenCanvas(1, 1),
    api = self.ginnoScene();
  const positions = [];
  const sync = (result) =>
    check(result === undefined, "lifecycle must be synchronous");
  sync(api.mount({ canvas, place: (...p) => positions.push(p) }));
  const gl = canvas.getContext("webgl2");
  let actors = [],
    width,
    height;
  function resize(w, h, dpr) {
    width = w;
    height = h;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    sync(api.resize(w, h, dpr));
    check(
      gl.drawingBufferWidth === w * dpr && gl.drawingBufferHeight === h * dpr,
      "pixel ratio",
    );
  }
  resize(320, 260, 1);
  return {
    resize,
    update(list) {
      actors = list;
      sync(api.update(list));
    },
    frame(dt) {
      positions.length = 0;
      sync(api.render(dt));
      check(
        !gl.isContextLost() && gl.getError() === gl.NO_ERROR,
        "webgl error",
      );
      check(positions.length === actors.length, "count");
      for (const { id } of actors) {
        const found = positions.filter((p) => p[0] === id);
        check(found.length === 1, "missing or repeated id");
        const [, x, y] = found[0];
        check(x >= 0 && x <= width && y >= 0 && y <= height, "bounds");
      }
      return positions.map((p) => p.slice());
    },
    image() {
      const data = new Uint8Array(canvas.width * canvas.height * 4);
      gl.readPixels(
        0,
        0,
        canvas.width,
        canvas.height,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        data,
      );
      return data.reduce(
        (hash, n) => Math.imul(hash ^ n, 16777619),
        2166136261,
      );
    },
    destroy() {
      sync(api.destroy());
      sync(api.destroy());
      check(gl.isContextLost(), "context not released");
    },
  };
}
const a = instance(),
  b = instance();
const all = Array.from({ length: 12 }, (_, i) =>
  Object.freeze({
    id: "id" + i,
    number: i + 1,
    state: "running",
    selected: false,
  }),
);
const single = all.slice(0, 1);
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
a.update([]);
a.frame(0);
const empty = a.image();
a.update(single);
b.update(single);
const start = a.frame(0),
  first = a.image();
check(first !== empty, "missing organism");
for (let i = 0; i < 30; i++) a.frame(1 / 30);
const before = a.frame(0),
  hash = a.image();
check(
  !same(start, before) && same(before, a.frame(0)) && hash === a.image(),
  "pause",
);
check(same(b.frame(0), start) && b.image() === first, "isolation");
for (let i = 0; i < 60; i++) b.frame(1 / 60);
check(Math.abs(before[0][1] - b.frame(0)[0][1]) < 1e-6, "frame rate");
a.update([{ ...single[0], selected: true }]);
a.frame(0);
check(a.image() !== hash, "selection");
a.update(single);
a.frame(0);
check(a.image() === hash, "deselection");
a.update(all);
const full = a.frame(0);
a.update([...all].reverse());
check(same(full, a.frame(0)), "roster order");
a.update(single);
check(same(before, a.frame(0)), "phase reset");
check(!same(before, a.frame(0.05)), "resume");
const images = new Set();
for (const state of ["running", "waiting", "finished", "failed", "idle"]) {
  a.update([{ ...single[0], state }]);
  a.frame(0);
  images.add(a.image());
}
check(images.size === 5, "indistinguishable poses");
a.resize(480, 240, 2);
a.update(all);
a.frame(0);
a.update([]);
a.frame(0.033);
a.destroy();
b.frame(0.033);
b.destroy();
self.postMessage("contract passed");
