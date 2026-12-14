// Ginno session-scene plugin, protocol v2 (renderer "webgl").
// Built with `pnpm build:plugin` into ./scene.mjs next to this file's manifest.
import {createRaceScene} from '../../src/raceScene'
import {lineUp, stepRace} from '../../src/raceTrack'
import type {OrbitActor} from '../../src/orbitScene'

// Bundled plugins carry no `export default` (a minifier rewrites it); the host looks here.

function createScene() {
  let scene: ReturnType<typeof createRaceScene>
  let place: (id: string, x: number, y: number) => void
  let bikes: ReturnType<typeof lineUp> = []
  let selected: string | undefined
  return {
    mount(context: {canvas: OffscreenCanvas; place: typeof place}) {
      place = context.place
      scene = createRaceScene(context.canvas as unknown as HTMLCanvasElement)
    },
    resize(width: number, height: number, pixelRatio: number) { scene.resize(width, height, pixelRatio) },
    update(actors: OrbitActor[]) { bikes = lineUp(actors); selected = actors.find(actor => actor.selected)?.id },
    render(dt: number) { stepRace(bikes, dt); scene.draw(bikes, selected, place) },
    destroy() { scene.dispose() },
  }
}

;(self as unknown as { ginnoScene: typeof createScene }).ginnoScene = createScene
