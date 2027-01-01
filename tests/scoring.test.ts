import assert from 'node:assert/strict'
import test from 'node:test'
import { getCurrentTotals, getEliminatedPlayerIds, getTotalsBeforeRound } from '../src/games/robin.ts'
import type { GameSession } from '../src/games/types.ts'

function gameWithRounds(rounds: GameSession['rounds']): GameSession {
  return {
    id: 'g1',
    gameId: 'robin',
    players: [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Beto' }],
    pointLimit: 150,
    rounds,
    status: 'active',
    createdAt: '',
    updatedAt: '',
  }
}

test('calcula acumulados y considera Robin como cero puntos', () => {
  const game = gameWithRounds([
    { id: 'r1', createdAt: '', entries: { a: 'R', b: 3 } },
    { id: 'r2', createdAt: '', entries: { a: 10, b: 17 } },
  ])
  assert.deepEqual(getCurrentTotals(game), { a: 10, b: 20 })
})

test('editar una ronda anterior recalcula los acumulados siguientes y la eliminación', () => {
  const original = gameWithRounds([
    { id: 'r1', createdAt: '', entries: { a: 140, b: 40 } },
    { id: 'r2', createdAt: '', entries: { a: 10, b: 20 } },
  ])
  assert.deepEqual(getEliminatedPlayerIds(original), ['a'])
  const edited = { ...original, rounds: original.rounds.map((round, index) => index === 0 ? { ...round, entries: { ...round.entries, a: 100 } } : round) }
  assert.deepEqual(getTotalsBeforeRound(edited, 1), { a: 100, b: 40 })
  assert.deepEqual(getCurrentTotals(edited), { a: 110, b: 60 })
  assert.deepEqual(getEliminatedPlayerIds(edited), [])
})
