export type RaceState = "running" | "waiting" | "finished" | "failed" | "idle";
export interface SceneEntry {
  id: string;
  state: RaceState;
}
export type PlaceRider = (id: string, x: number, y: number) => void;
