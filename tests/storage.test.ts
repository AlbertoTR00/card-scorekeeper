import assert from 'node:assert/strict'
import test from 'node:test'
import { exportBackup, importBackup, loadData, saveData } from '../src/data/storage.ts'
import type { AppData } from '../src/data/storage.ts'

const sample: AppData = {
  games: [{
    id: 'g1',
    gameId: 'robin',
    players: [{ id: 'p1', name: 'Ana' }, { id: 'p2', name: 'Beto' }],
    pointLimit: 150,
    rounds: [{ id: 'r1', createdAt: '2025-01-01T00:00:00.000Z', entries: { p1: 'R', p2: 6 } }],
    status: 'active',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  }],
  profiles: [],
  savedPlayers: ['Ana', 'Beto'],
  preferences: { theme: 'dark' },
}

test('guarda y carga partidas locales y preferencias', () => {
  const store = new Map<string, string>()
  globalThis.localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value) },
    removeItem: (key: string) => { store.delete(key) },
    clear: () => store.clear(),
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() { return store.size },
  }
  saveData(sample)
  assert.deepEqual(loadData(), sample)
})

test('exporta e importa una copia válida y rechaza datos corruptos', () => {
  assert.deepEqual(importBackup(exportBackup(sample)), sample)
  const oldBackup: Record<string, unknown> = JSON.parse(exportBackup(sample))
  delete oldBackup.profiles
  assert.deepEqual(importBackup(JSON.stringify(oldBackup)).profiles, [])
  const updatedRule = {
    ...sample,
    games: sample.games.map((game) => ({ ...game, eliminationRule: 'over-limit' as const })),
  }
  assert.deepEqual(importBackup(exportBackup(updatedRule)), updatedRule)
  assert.throws(() => importBackup('not json'), /JSON válido/)
  assert.throws(() => importBackup(JSON.stringify({ version: 1, games: [{ rounds: [{ entries: { x: -2 } }] }], savedPlayers: [] })), /formato/)
})
