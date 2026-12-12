import { expect, it } from "vitest";
import { lineUp, stepRace } from "./raceTrack";
import { createSystem } from "./orbitThree";
import { buildHull } from "./courier";
const actors = Array.from({ length: 12 }, (_, i) => ({
  id: String(i),
  number: i + 1,
  state: i % 2 ? ("idle" as const) : ("running" as const),
  selected: i === 0,
}));
it("moves only active cyclists and freezes on zero time", () => {
  const riders = lineUp(actors),
    start = riders.map((b) => b.angle);
  stepRace(riders, 0);
  expect(riders.map((b) => b.angle)).toEqual(start);
  stepRace(riders, 0.05);
  expect(riders.some((b) => b.distance > 0)).toBe(true);
  riders.forEach((b, i) => {
    if (b.state === "idle") expect(b.angle).toBe(start[i]);
  });
});
it("projects the same roster at desktop and phone widths", () => {
  const scene = createSystem(false);
  scene.update(actors);
  for (const [w, h] of [
    [1200, 650],
    [360, 390],
  ]) {
    scene.resize(w, h);
    const ids: string[] = [];
    scene.advance(0.033, (id, x, y) => {
      ids.push(id);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(w);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(h);
    });
    expect(ids.sort()).toEqual(actors.map((a) => a.id).sort());
  }
  scene.dispose();
  expect(scene.world.children).toHaveLength(0);
});
it("builds a finite hull with normals and per-vertex paint", () => {
  const hull = buildHull();
  const { position, normal, color } = hull.attributes;
  expect(position.count).toBeGreaterThan(0);
  expect(normal.count).toBe(position.count);
  expect(color.count).toBe(position.count);
  expect(position.array.every(Number.isFinite)).toBe(true);
  hull.dispose();
});
