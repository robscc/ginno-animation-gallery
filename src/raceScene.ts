import * as THREE from "three";
import type { PlaceRider } from "./types";
import { INNER_PARKING, OUTER_PARKING, TRACK_COLORS, trackPoint, trackRadii, type Bike } from "./raceTrack";

// The scene shares geometry across riders and uses the same track coordinates as the 2D cover.
export function createRaceScene(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  // The pixel ratio arrives with resize(), so the scene also works in a worker (plugin protocol v2).
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#dde5cc");
  const camera = new THREE.OrthographicCamera();
  camera.position.set(2.1, 17.1, 21.5);
  camera.lookAt(0, 0.38, 0);
  scene.add(new THREE.HemisphereLight("#fff8ec", "#d0d7ad", 1.8));
  const sun = new THREE.DirectionalLight("#fff0d4", 2.4);
  sun.position.set(-8, 18, 7);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 15, bottom: -15, far: 48 });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.025;
  scene.add(sun);

  const sphere = new THREE.SphereGeometry(1, 14, 10);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const rodGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
  const disc = new THREE.CylinderGeometry(1, 1, 1, 128);
  const tire = new THREE.TorusGeometry(0.4, 0.052, 8, 28);
  const materials = new Map<string, THREE.MeshStandardMaterial>();
  const geometries = [sphere, cube, rodGeo, disc, tire];
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const up = V(0, 1, 0);
  const delta = V(0, 0, 0);
  type Paint = string | THREE.Material;

  function material(color: Paint): THREE.Material {
    if (typeof color !== "string") return color;
    let found = materials.get(color);
    if (!found) {
      found = new THREE.MeshStandardMaterial({ color, roughness: 0.86 });
      materials.set(color, found);
    }
    return found;
  }
  function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, color: Paint, x: number, y: number, z: number) {
    const value = new THREE.Mesh(geometry, material(color));
    value.position.set(x, y, z);
    value.castShadow = value.receiveShadow = true;
    parent.add(value);
    return value;
  }
  function ell(parent: THREE.Object3D, color: Paint, x: number, y: number, z: number, a: number, b: number, c: number) {
    const value = mesh(parent, sphere, color, x, y, z);
    value.scale.set(a, b, c);
    return value;
  }
  function box(parent: THREE.Object3D, color: Paint, x: number, y: number, z: number, a: number, b: number, c: number) {
    const value = mesh(parent, cube, color, x, y, z);
    value.scale.set(a, b, c);
    return value;
  }
  function group(parent: THREE.Object3D, x: number, y: number, z: number) {
    const value = new THREE.Group();
    value.position.set(x, y, z);
    parent.add(value);
    return value;
  }
  function align(object: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, radius: number) {
    delta.subVectors(b, a);
    object.scale.set(radius, delta.length(), radius);
    object.quaternion.setFromUnitVectors(up, delta.normalize());
    object.position.addVectors(a, b).multiplyScalar(0.5);
  }
  function rod(parent: THREE.Object3D, color: Paint, a: THREE.Vector3, b: THREE.Vector3, radius: number) {
    const value = mesh(parent, rodGeo, color, 0, 0, 0);
    align(value, a, b, radius);
    return value;
  }
  function layer(lane: number, color: string, top: number, height = 0.013, shadow = false) {
    const radius = trackRadii(lane);
    const value = mesh(scene, disc, color, 0, top - height / 2, 0);
    value.scale.set(radius.x, height, radius.z);
    value.castShadow = shadow;
  }

  box(scene, "#d8e2c5", 0, -0.57, 0, 200, 0.12, 200).castShadow = false;
  layer(3.7, "#8e9f75", -0.04, 0.47, true);
  layer(3.68, "#b2c099", 0, 0.05);
  layer(3.53, "#cbbd96", 0.014);
  layer(2.67, "#e7cc9e", 0.029);
  layer(2.54, "#ab604b", 0.044);
  layer(1.5, "#b86d51", 0.055);
  layer(0.5, "#ae654c", 0.066);
  layer(-0.51, "#e8cea1", 0.075);
  layer(-0.73, "#c0c49f", 0.083);
  layer(-1.45, "#94ad7c", 0.094);

  for (const lane of [0.5, 1.5, INNER_PARKING, OUTER_PARKING]) {
    const segments = lane < 0 ? 55 : 76;
    for (let index = 0; index < segments; index += 1) {
      const point = trackPoint((index * Math.PI * 2) / segments, lane);
      const stripe = box(scene, "#f2d8ae", point.x, 0.1, point.z, 0.3, 0.003, 0.035);
      stripe.rotation.y = point.yaw;
      stripe.castShadow = false;
    }
  }
  for (let column = 0; column < 14; column += 1) {
    for (let row = 0; row < 3; row += 1) {
      const tile = trackPoint(1.24 + 0.026 * row, -0.43 + column * 0.218);
      const stripe = box(scene, (column + row) % 2 ? "#644842" : "#faf0d1", tile.x, 0.102, tile.z, 0.17, 0.003, 0.35);
      stripe.rotation.y = tile.yaw;
      stripe.castShadow = false;
    }
  }
  const trees = [
    [-10.9, -8.0, 2.1],
    [-11.7, -6.7, 1.55],
    [10.1, -8.0, 1.7],
    [11.3, -7.2, 2.15],
    [-3, 0.52, 1.12],
    [3.3, -0.76, 1.35],
    [1.9, -1.3, 0.84],
  ];
  trees.forEach(([x, z, height], index) => {
    rod(scene, "#806b51", V(x, 0.08, z), V(x, height, z), 0.095);
    ell(scene, index % 2 ? "#739365" : "#63865c", x - 0.16, height * 0.82, z, 0.5, height * 0.36, 0.48);
    ell(scene, "#9cae77", x + 0.21, height * 0.91, z + 0.09, 0.4, height * 0.27, 0.36);
  });

  // An OffscreenCanvas keeps the billboard texture worker-safe as well as page-safe.
  const signCanvas = new OffscreenCanvas(512, 160);
  const ink = signCanvas.getContext("2d")!;
  ink.fillStyle = "#3b543e";
  ink.fillRect(0, 0, 512, 160);
  ink.strokeStyle = "#aeba91";
  ink.lineWidth = 3;
  ink.strokeRect(12, 12, 488, 136);
  ink.fillStyle = "#fff2d6";
  ink.font = "italic 97px Georgia, serif";
  ink.textBaseline = "middle";
  ink.textAlign = "center";
  ink.fillText("Ginno", 256, 80);
  const signTexture = new THREE.CanvasTexture(signCanvas);
  signTexture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 1.16), new THREE.MeshBasicMaterial({ map: signTexture }));
  sign.position.set(0, 0.97, -0.37);
  scene.add(sign);
  box(scene, "#806e51", -1.64, 0.46, -0.39, 0.1, 0.85, 0.12);
  box(scene, "#806e51", 1.64, 0.46, -0.39, 0.1, 0.85, 0.12);

  const skinPalette = ["#e3b88f", "#ce9674", "#efc59f", "#c59470", "#dfb283", "#ebc1a3"];
  function makeRider(index: number) {
    const body = group(scene, 0, 0.11, 0);
    const paint = new THREE.MeshStandardMaterial({ roughness: 0.86 });
    const dark = "#33413c",
      metal = "#bdc0ac",
      skin = skinPalette[index % skinPalette.length];
    const rear = V(-0.72, 0.45, 0),
      front = V(0.74, 0.45, 0),
      crank = V(-0.04, 0.48, 0);
    const seat = V(-0.33, 1.15, 0),
      stem = V(0.55, 1.04, 0);
    const wheels = [rear, front].map((hub) => {
      const wheel = group(body, hub.x, hub.y, 0);
      mesh(wheel, tire, dark, 0, 0, 0);
      for (let i = 0; i < 4; i += 1) {
        const angle = (Math.PI * i) / 4;
        const tip = V(0.39 * Math.cos(angle), 0.39 * Math.sin(angle), 0);
        rod(wheel, metal, tip, tip.clone().negate(), 0.015);
      }
      return wheel;
    });
    for (const [a, b] of [
      [rear, seat],
      [rear, crank],
      [crank, seat],
      [crank, stem],
      [seat, stem],
      [stem, front],
    ]) {
      rod(body, paint, a, b, 0.045);
    }
    ell(body, dark, -0.33, 1.18, 0, 0.22, 0.064, 0.14);
    rod(body, dark, stem, V(0.61, 1.34, 0), 0.034);
    rod(body, dark, V(0.61, 1.34, -0.28), V(0.61, 1.34, 0.28), 0.037);
    ell(body, paint, -0.09, 1.56, 0, 0.29, 0.44, 0.25).rotation.z = -0.45;
    const head = group(body, 0.13, 2.04, 0);
    ell(head, skin, 0, 0, 0, 0.265, 0.29, 0.26);
    ell(head, paint, -0.025, 0.15, 0, 0.32, 0.195, 0.285);
    ell(head, "#f9efd4", -0.025, 0.305, 0, 0.23, 0.055, 0.047);
    const legs = [-1, 1].map((side) => {
      const z = 0.265 * side;
      const elbow = V(0.25, 1.46, z);
      rod(body, paint, V(0.06, 1.72, z), elbow, 0.095);
      rod(body, skin, elbow, V(0.61, 1.34, z), 0.069);
      ell(head, dark, 0.205, 0.014, side * 0.165, 0.027, 0.039, 0.026);
      const hip = V(-0.31, 1.26, z),
        knee = V(0, 1, z),
        foot = V(0.1, 0.57, z);
      return {
        side,
        hip,
        knee,
        foot,
        pivot: V(crank.x, crank.y, z),
        thigh: rod(body, dark, hip, knee, 0.1),
        shin: rod(body, skin, knee, foot, 0.073),
        shoe: ell(body, "#f9efd4", 0, 0, 0, 0.145, 0.066, 0.078),
      };
    });
    return { body, paint, head, wheels, legs, phase: index * 1.2 };
  }
  const actors: ReturnType<typeof makeRider>[] = [];
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.12, 1.21, 40),
    new THREE.MeshBasicMaterial({ color: "#fff2c5", side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);
  const anchor = V(0, 0, 0);
  let width = 1;
  let height = 1;

  return {
    resize(w: number, h: number, pixelRatio = 1) {
      width = w;
      height = h;
      renderer.setPixelRatio(Math.min(pixelRatio, 1.6));
      const aspect = width / height;
      const viewHeight = Math.max(18.8, 31 / aspect);
      Object.assign(camera, {
        left: (-viewHeight * aspect) / 2,
        right: (viewHeight * aspect) / 2,
        top: viewHeight / 2,
        bottom: -viewHeight / 2,
        near: 0.1,
        far: 100,
      });
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      renderer.setSize(w, h, false);
    },
    draw(bikes: readonly Bike[], selected: string | undefined, place: PlaceRider) {
      ring.visible = false;
      while (actors.length < bikes.length) actors.push(makeRider(actors.length));
      actors.forEach((actor, index) => {
        const bike = bikes[index];
        actor.body.visible = Boolean(bike);
        if (!bike) return;
        actor.body.position.set(bike.pose.x, 0.115, bike.pose.z);
        actor.body.rotation.y = bike.pose.yaw;
        actor.body.scale.setScalar(bike.scale);
        actor.paint.color.set(TRACK_COLORS[bike.state]);
        actor.head.rotation.z = bike.state === "waiting" ? 0.21 : 0;
        actor.phase -= (bike.distance * 2.65) / bike.scale;
        for (const wheel of actor.wheels) wheel.rotation.z -= bike.distance / 0.452 / bike.scale;
        for (const leg of actor.legs) {
          const { foot, hip, knee, pivot } = leg;
          const phase = actor.phase + (leg.side === -1 ? Math.PI : 0);
          foot.set(pivot.x + 0.195 * Math.cos(phase), pivot.y + 0.195 * Math.sin(phase), pivot.z);
          const dx = foot.x - hip.x,
            dy = foot.y - hip.y;
          const reach = Math.hypot(dx, dy);
          const bend = Math.sqrt(Math.max(0, 0.53 ** 2 - reach ** 2 / 4));
          knee.set((hip.x + foot.x) / 2 - (dy * bend) / reach, (hip.y + foot.y) / 2 + (dx * bend) / reach, hip.z);
          align(leg.thigh, hip, knee, 0.1);
          align(leg.shin, knee, foot, 0.073);
          leg.shoe.position.copy(foot);
        }
        if (bike.id === selected) {
          ring.visible = true;
          ring.position.set(bike.pose.x, 0.108, bike.pose.z);
          ring.scale.setScalar(bike.scale);
        }
        anchor.set(bike.pose.x, 2.69 * bike.scale + 0.115, bike.pose.z).project(camera);
        place(bike.id, ((anchor.x + 1) * width) / 2, ((1 - anchor.y) * height) / 2);
      });
      renderer.render(scene, camera);
    },
    dispose() {
      for (const geometry of geometries) geometry.dispose();
      for (const paint of materials.values()) paint.dispose();
      for (const actor of actors) actor.paint.dispose();
      ring.geometry.dispose();
      ring.material.dispose();
      sign.geometry.dispose();
      sign.material.dispose();
      signTexture.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
