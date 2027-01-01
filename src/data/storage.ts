import type { GameSession, Player, PlayerProfile } from '../games/types'

const STORAGE_KEY = 'card-scorekeeper-v1'

export type Preferences = { theme: 'system' | 'light' | 'dark' }
export type AppData = {
  games: GameSession[]
  profiles: PlayerProfile[]
  savedPlayers: string[]
  preferences: Preferences
}

export const emptyData: AppData = {
  games: [],
  profiles: [],
  savedPlayers: [],
  preferences: { theme: 'system' },
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPlayer(value: unknown): value is Player {
  return isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string'
    && (value.profileId === undefined || typeof value.profileId === 'string')
}

function isProfile(value: unknown): value is PlayerProfile {
  return isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string'
    && typeof value.createdAt === 'string'
}

function isRound(value: unknown): boolean {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.createdAt === 'string'
    && isRecord(value.entries)
    && Object.values(value.entries).every((entry) => entry === 'R' || (typeof entry === 'number' && Number.isFinite(entry) && entry >= 0))
}

export function isGameSession(value: unknown): value is GameSession {
  if (!isRecord(value)) return false
  return typeof value.id === 'string'
    && typeof value.gameId === 'string'
    && Array.isArray(value.players) && value.players.every(isPlayer)
    && Array.isArray(value.rounds) && value.rounds.every(isRound)
    && (value.status === 'active' || value.status === 'completed')
    && typeof value.createdAt === 'string'
    && typeof value.updatedAt === 'string'
    && (value.pointLimit === undefined || (typeof value.pointLimit === 'number' && Number.isInteger(value.pointLimit) && value.pointLimit > 0))
    && (value.eliminationRule === undefined || value.eliminationRule === 'at-or-over-limit' || value.eliminationRule === 'over-limit')
}

export function parseBackup(value: unknown): AppData {
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.games)
    || !value.games.every(isGameSession) || !Array.isArray(value.savedPlayers)
    || !value.savedPlayers.every((name) => typeof name === 'string')
    || (value.profiles !== undefined && (!Array.isArray(value.profiles) || !value.profiles.every(isProfile)))) {
    throw new Error('El archivo no tiene un formato de copia de seguridad válido.')
  }
  const theme = isRecord(value.preferences) ? value.preferences.theme : undefined
  return {
    games: value.games,
    profiles: value.profiles ?? [],
    savedPlayers: value.savedPlayers,
    preferences: {
      theme: theme === 'light' || theme === 'dark' ? theme : 'system',
    },
  }
}

export function loadData(): AppData {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (!stored) return emptyData
  const parsed: unknown = JSON.parse(stored)
  return parseBackup(parsed)
}

export function saveData(data: AppData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, ...data }))
}

export function exportBackup(data: AppData): string {
  return JSON.stringify({ version: 1, ...data }, null, 2)
}

export function importBackup(json: string): AppData {
  let decoded: unknown
  try {
    decoded = JSON.parse(json)
  } catch {
    throw new Error('El archivo no contiene un JSON válido.')
  }
  return parseBackup(decoded)
}
