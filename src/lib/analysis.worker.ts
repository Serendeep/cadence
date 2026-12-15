import { tasks, type Job } from './analysis'

self.onmessage = ({ data }: MessageEvent<Job>) => {
  const { id, task, values, size, dates } = data
  self.postMessage({ id, result: tasks[task](values, size, dates) })
}
