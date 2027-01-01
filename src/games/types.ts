export type Player = { id: string; name: string; profileId?: string }
export type PlayerProfile = { id: string; name: string; createdAt: string }
export type ScoreEntry = number | 'R'
export type ScoreRound = { id: string; entries: Record<string, ScoreEntry>; createdAt: string }
export type GameStatus = 'active' | 'completed'
export type EliminationRule = 'at-or-over-limit' | 'over-limit'

export type GameSession = {
  id: string
  gameId: string
  players: Player[]
  pointLimit?: number
  eliminationRule?: EliminationRule
  rounds: ScoreRound[]
  status: GameStatus
  createdAt: string
  updatedAt: string
  finishedAt?: string
}

export interface CardGameDefinition {
  id: string
  name: string
  description: string
  scoreValue(entry: ScoreEntry): number
}
