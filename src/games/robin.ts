import type { CardGameDefinition, GameSession, ScoreEntry } from './types'

export const robinGame: CardGameDefinition = {
  id: 'robin',
  name: 'Robin',
  description: 'Anota los puntos de cada ronda. Robin (R) registra cero puntos.',
  scoreValue: (entry: ScoreEntry) => entry === 'R' ? 0 : entry,
}

export function getRoundTotals(game: GameSession, roundIndex: number): Record<string, number> {
  const totals = Object.fromEntries(game.players.map((player) => [player.id, 0]))
  for (const round of game.rounds.slice(0, roundIndex + 1)) {
    for (const player of game.players) {
      totals[player.id] += robinGame.scoreValue(round.entries[player.id] ?? 0)
    }
  }
  return totals
}

export function getCurrentTotals(game: GameSession): Record<string, number> {
  return getRoundTotals(game, game.rounds.length - 1)
}

export function getTotalsBeforeRound(game: GameSession, roundIndex: number): Record<string, number> {
  return getRoundTotals(game, roundIndex - 1)
}

export function isEliminatedAtTotal(game: GameSession, total: number): boolean {
  if (!game.pointLimit) return false
  return game.eliminationRule === 'over-limit' ? total > game.pointLimit : total >= game.pointLimit
}

export function getEliminatedPlayerIds(game: GameSession): string[] {
  if (!game.pointLimit) return []
  const totals = getCurrentTotals(game)
  return game.players.filter((player) => isEliminatedAtTotal(game, totals[player.id])).map((player) => player.id)
}

export function formatEntry(entry: ScoreEntry | undefined): string {
  if (entry === undefined) return '—'
  return entry === 'R' ? 'R' : String(entry)
}
