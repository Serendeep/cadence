import { useEffect, useState } from 'react'
import { type Task, type tasks } from '../lib/analysis'
import { compute } from '../lib/compute'

/** Only display a reply for the selected dataset and window. */
export function useCalculation<T extends Task>(task: T, values: number[], size = 0, dates?: number[]) {
  type Result = ReturnType<typeof tasks[T]>
  const [reply, setReply] = useState<{ task: T; values: number[]; size: number; dates?: number[]; result: Result }>()
  useEffect(() => {
    let current = true
    void compute(task, values, size, dates).then((result) => {
      if (current) setReply({ task, values, size, dates, result })
    })
    return () => { current = false }
  }, [task, values, size, dates])
  return reply?.task === task && reply.values === values && reply.size === size && reply.dates === dates ? reply.result : undefined
}
