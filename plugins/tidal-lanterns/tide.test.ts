import { expect, it } from "vitest";
import { createTide, layout, poses } from "./tide";
import manifest from "./manifest.json";

it("exports the synchronous host API on independent scenes", () => {
  const a = createTide(),
    b = createTide();
  expect(Object.keys(a)).toEqual([
    "mount",
    "resize",
    "update",
    "render",
    "destroy",
  ]);
  expect(a.render).not.toBe(b.render);
  a.destroy();
  a.destroy();
  b.destroy();
});
it("distinguishes each pose even without light colour", () => {
  expect(Object.keys(poses).sort()).toEqual([
    "failed",
    "finished",
    "idle",
    "running",
    "waiting",
  ]);
  expect(
    new Set(Object.values(poses).map((p) => p.slice(1, 5).join("/"))).size,
  ).toBe(5);
  expect(poses.idle[0]).toBe(0);
});
it.each([
  [320, 260],
  [368, 456],
  [960, 480],
  [1204, 526],
])("spaces the school at %i by %i", (w, h) => {
  for (let n = 1; n <= manifest.maxActors; n++) {
    const slots = Array.from({ length: n }, (_, i) => layout(i, n, w, h));
    for (const [i, a] of slots.entries()) {
      expect(a.x).toBeGreaterThan(a.radius);
      expect(a.x).toBeLessThan(w - a.radius);
      expect(a.y).toBeGreaterThan(a.radius);
      expect(a.y).toBeLessThan(h - a.radius);
      for (const b of slots.slice(i + 1))
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(
          1.4 * (a.radius + b.radius),
        );
    }
  }
});
it("balances nine actors across two rows at desktop width", () => {
  expect(
    Array.from({ length: 9 }, (_, i) => layout(i, 9, 1204, 526)).filter(
      (a) => a.y < 263,
    ),
  ).toHaveLength(5);
});
