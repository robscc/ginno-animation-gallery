import * as T from "three";
import type { OrbitActor } from "../../src/orbitScene";
import type { PlaceRider } from "../../src/types";
import { medusa, ocean, plankton, tissue } from "./reef";

// Frequency, contraction, trailing length, spread, resting roll and emitted light.
export const poses = {
  running: [2.7, 1, 1, 0.36, 0, 0x38dcec],
  waiting: [0.82, 0.24, 0.68, 0.88, 0, 0xffad44],
  finished: [0.45, 0.07, 0.49, 1.48, 0, 0xb99cff],
  failed: [1.7, 0.32, 0.5, 0.13, -0.82, 0xff4755],
  idle: [0, 0, 0.83, 0.1, 0.12, 0x6588ab],
} as const;

export function layout(index: number, n: number, w: number, h: number) {
  const cols = Math.min(
    n,
    Math.max(1, Math.ceil(Math.sqrt(((n * w) / h) * 0.88))),
  );
  const rows = Math.ceil(n / cols);
  const short = Math.floor(n / rows),
    extra = n % rows,
    split = extra * (short + 1);
  const across = index < split ? short + 1 : short;
  const row =
    index < split
      ? Math.floor(index / across)
      : extra + Math.floor((index - split) / across);
  const col = index < split ? index % across : (index - split) % across;
  const cw = w / Math.ceil(n / rows),
    ch = h / rows;
  const stagger = Math.sin(index * 4.1 + 0.7);
  return {
    x: w / 2 + (col - (across - 1) / 2) * cw + cw * 0.055 * Math.cos(index * 2),
    y: (row + 0.475 + 0.05 * stagger) * ch,
    radius: Math.min(cw * 0.255, ch * 0.175) * (1 + 0.13 * stagger),
  };
}

export function createTide() {
  const world = new T.Scene(),
    lens = new T.OrthographicCamera(0, 1, 1, 0, 0.1, 4000);
  lens.position.z = 2000;
  const sea = ocean(),
    dust = plankton(),
    body = medusa(),
    crown = new T.TorusGeometry(1, 0.035, 6, 64);
  const gold = new T.MeshBasicMaterial({ color: 0xffe4a3 });
  world.add(sea, dust);
  function spawn(actor: OrbitActor) {
    const jelly = new T.Mesh(body, tissue());
    jelly.frustumCulled = false;
    const halo = new T.Mesh(crown, gold);
    halo.position.y = 0.06;
    halo.rotation.x = 1.32;
    halo.scale.setScalar(1.28);
    jelly.add(halo);
    world.add(jelly);
    return {
      jelly,
      halo,
      actor,
      phase: actor.number * 2.4,
      slot: undefined as ReturnType<typeof layout> | undefined,
    };
  }
  const school = new Map<string, ReturnType<typeof spawn>>();
  let renderer: T.WebGLRenderer | undefined, place: PlaceRider | undefined;
  let changed = false;
  let time = 0,
    w = 1,
    h = 1,
    disposed = false;
  function remove(id: string) {
    const { jelly } = school.get(id)!;
    world.remove(jelly);
    jelly.material.dispose();
    school.delete(id);
  }
  return {
    mount(context: {
      canvas: HTMLCanvasElement | OffscreenCanvas;
      place: PlaceRider;
    }) {
      renderer = new T.WebGLRenderer({
        canvas: context.canvas,
        antialias: true,
      });
      place = context.place;
    },
    resize(width: number, height: number, pixelRatio: number) {
      if (w !== width || h !== height)
        for (const item of school.values()) item.slot = undefined;
      w = width;
      h = height;
      lens.right = w;
      lens.top = h;
      lens.updateProjectionMatrix();
      renderer!.setDrawingBufferSize(w, h, pixelRatio);
      sea.material.uniforms.aspect.value = w / h;
      dust.material.uniforms.pixel.value = pixelRatio;
    },
    update(actors: readonly OrbitActor[]) {
      const ids = new Set(actors.map((a) => a.id));
      changed ||=
        ids.size !== school.size || actors.some((a) => !school.has(a.id));
      for (const id of school.keys()) if (!ids.has(id)) remove(id);
      for (const actor of actors) {
        const item = school.get(actor.id) ?? spawn(actor);
        item.actor = actor;
        school.set(actor.id, item);
      }
    },
    render(dt: number) {
      time += dt;
      sea.material.uniforms.time.value = dust.material.uniforms.time.value =
        time;
      let i = 0;
      for (const item of school.values()) {
        const { jelly, actor, halo } = item;
        const [speed, pump, length, spread, roll, rgb] = poses[actor.state];
        item.phase += dt * speed;
        const t = item.phase;
        const target = layout(i++, school.size, w, h);
        // The host may send only a static frame for an edited roster.
        if (changed && !dt) item.slot = target;
        const slot = (item.slot ??= target);
        for (const key of ["x", "y", "radius"] as const)
          slot[key] += (target[key] - slot[key]) * (1 - Math.exp(-6 * dt));
        const { x, y, radius: r } = slot;
        const active = actor.state === "running";
        const dx = r * (active ? 0.42 * Math.sin(t * 0.32) : 0);
        const dy =
          r *
          (active
            ? 0.24 * Math.cos(t * 0.58) - 0.09 * Math.sin(t)
            : actor.state === "waiting"
              ? 0.13 * Math.sin(t)
              : 0);
        const centerY = Math.max(y - dy, 26 + 1.15 * r);
        jelly.position.set(x + dx, h - centerY, 12 * Math.sin(t * 0.25));
        jelly.scale.setScalar(r);
        jelly.rotation.set(
          -0.23,
          t * 0.12,
          roll + (active ? 0.18 * Math.cos(t * 0.32) : 0),
          "ZXY",
        );
        const u = jelly.material.uniforms;
        u.phase.value = t;
        u.pose.value.set(pump, length, spread);
        const tone = active && actor.number % 3 === 2 ? 0xff7ac7 : rgb;
        u.tint.value
          .set(tone >> 16, (tone >> 8) & 255, tone & 255)
          .divideScalar(255);
        u.focus.value = Number(actor.selected);
        halo.visible = actor.selected;
        place!(
          actor.id,
          Math.min(w, Math.max(0, x + dx)),
          Math.min(h, Math.max(Math.min(26, h), centerY - r * 1.18)),
        );
      }
      changed = false;
      renderer!.render(world, lens);
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      for (const id of school.keys()) remove(id);
      for (const m of [sea, dust]) {
        m.geometry.dispose();
        m.material.dispose();
      }
      body.dispose();
      crown.dispose();
      gold.dispose();
      world.clear();
      renderer?.dispose();
      renderer?.forceContextLoss();
      renderer = undefined;
      place = undefined;
    },
  };
}
