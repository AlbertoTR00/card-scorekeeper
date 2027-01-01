import { robinGame } from './robin'
import type { CardGameDefinition } from './types'

export const games: CardGameDefinition[] = [robinGame]

export function getGame(gameId: string): CardGameDefinition {
  const game = games.find((item) => item.id === gameId)
  if (!game) throw new Error(`Juego no disponible: ${gameId}`)
  return game
}
