import { planCross } from './crossPlanner'
import type { Face } from './cube'

self.onmessage = ({ data }: MessageEvent<{ scramble: string; face: Face }>) => {
  try {
    self.postMessage({ plans: planCross(data.scramble, data.face) })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Could not plan this cross.' })
  }
}
