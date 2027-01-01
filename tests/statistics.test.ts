import assert from 'node:assert/strict'
import test from 'node:test'
import { getPlayerStatistics } from '../src/games/statistics.ts'
import type { GameSession } from '../src/games/types.ts'

const game: GameSession = {
  id: 'g1',
  gameId: 'robin',
  players: [
    { id: 'ana-game-1', profileId: 'ana', name: 'Ana' },
    { id: 'beto-game-1', profileId: 'beto', name: 'Beto' },
  ],
  rounds: [
    { id: 'r1', createdAt: '', entries: { 'ana-game-1': 'R', 'beto-game-1': 8 } },
    { id: 'r2', createdAt: '', entries: { 'ana-game-1': 5, 'beto-game-1': 3 } },
  ],
  status: 'active',
  createdAt: '',
  updatedAt: '',
}

test('agrupa las estadísticas por perfil reutilizado', () => {
  const statistics = getPlayerStatistics([game, { ...game, id: 'g2' }], [
    { id: 'ana', name: 'Ana', createdAt: '' },
    { id: 'beto', name: 'Beto', createdAt: '' },
  ])
  assert.deepEqual(statistics.map(({ profile, games, rounds, points, robins }) => ({
    id: profile.id, games, rounds, points, robins,
  })), [
    { id: 'ana', games: 2, rounds: 4, points: 10, robins: 2 },
    { id: 'beto', games: 2, rounds: 4, points: 22, robins: 0 },
  ])
})

test('asocia partidas antiguas por nombre al perfil reutilizable', () => {
  const legacyGame: GameSession = {
    ...game,
    players: [{ id: 'legacy-ana', name: 'ÁNA' }],
    rounds: [{ id: 'legacy-round', createdAt: '', entries: { 'legacy-ana': 12 } }],
  }
  const stats = getPlayerStatistics([legacyGame], [{ id: 'ana', name: 'Ana', createdAt: '' }])
  assert.equal(stats.length, 1)
  assert.equal(stats[0].profile.id, 'ana')
  assert.equal(stats[0].points, 12)
})
