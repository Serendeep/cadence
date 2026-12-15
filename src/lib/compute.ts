import { tasks, type Task } from './analysis'

let worker: Worker | undefined
let serial = 0
const waiting = new Map<number, (result?: unknown) => void>()

/** Share a single worker. Small sessions and environments without workers stay synchronous. */
export function compute<T extends Task>(task: T, values: number[], size = 0, dates?: number[]): Promise<ReturnType<typeof tasks[T]>> {
  type Result = ReturnType<typeof tasks[T]>
  const local = () => tasks[task](values, size, dates) as Result
  if (values.length < 1000 || typeof Worker === 'undefined') return Promise.resolve(local())
  try {
    if (!worker) {
      worker = new Worker(new URL('./analysis.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }) => {
        waiting.get(data.id)?.(data.result)
        waiting.delete(data.id)
      }
      worker.onerror = () => {
        worker?.terminate()
        worker = undefined
        waiting.forEach((finish) => finish())
        waiting.clear()
      }
    }
    const id = ++serial
    worker.postMessage({ id, task, values, size, dates })
    return new Promise<Result>((resolve) => waiting.set(id, (result) => resolve(result === undefined ? local() : result as Result)))
  } catch {
    return Promise.resolve(local())
  }
}
