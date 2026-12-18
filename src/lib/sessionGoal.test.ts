import { expect, it } from 'vitest'
import { makeBackup, parseImport } from './importExport'
import { goalProgress, validGoal } from './sessionGoal'
import type { Solve } from './types'

const session = { id: 1, name: 'Main', created: 1, order: 0, event: '333', goal: 15 }
const row: Solve = { sessionId: 1, event: '333', date: 1, time: 14000, penalty: 'ok', scramble: 'U' }

it('checks only the latest five attempts after penalties and excludes exact ties', () => {
  expect(goalProgress(session, [row, row, { ...row, penalty: '+2' }, row, { ...row, time: 15000 }, { ...row, penalty: 'dnf' }]))
    .toBe('under 15s · 2 of last 5')
})
it('counts blind successes and includes the FMC move limit', () => {
  const fmc = { ...row, event: '333fm', solution: "U' R" }
  expect(goalProgress({ ...session, event: '333fm', goal: 2 }, [fmc, { ...fmc, penalty: 'dnf' }, { ...fmc, solution: undefined }]))
    .toBe('2 moves or fewer · 1 of last 3')
  expect(goalProgress({ ...session, event: '444bf', goal: 4 }, [row, { ...row, penalty: 'dnf' }]))
    .toBe('1/5 successful · target 4/5 · 2 attempted')
})
it('validates goals from session backups', () => {
  expect(validGoal('333bf', 6)).toBeUndefined()
  expect(validGoal('333fm', 25.5)).toBeUndefined()
  expect(validGoal('333', 0)).toBeUndefined()
  const backup = makeBackup([{ ...session, goal: 15.25 }, { ...session, id: 2, goal: -1 }], [row])
  expect(parseImport(JSON.stringify(backup)).sessions.map(s => s.goal)).toEqual([15.25, undefined])
})
