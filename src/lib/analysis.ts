import { byDay, practiceGrid } from './insights'
import { averageRecords, histogram, median, rollingAverage, sessionStats, subX } from './stats'

export function analyse(values: number[], _size: number, dates: number[] = []) {
  const days = byDay(dates, values)
  return {
    dayCount: days.length,
    days: days.slice(-60),
    grid: practiceGrid(dates),
    records: averageRecords(values),
    mid: median(values),
    sub: subX(values),
    bins: histogram(values),
  }
}

export const tasks = { stats: sessionStats, analyse, rolling: rollingAverage }
export type Task = keyof typeof tasks
export type Job = { id: number; task: Task; values: number[]; size: number; dates?: number[] }
