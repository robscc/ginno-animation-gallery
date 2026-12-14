import { createTide } from "./tide";
(self as unknown as { ginnoScene: typeof createTide }).ginnoScene = createTide;
