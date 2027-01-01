import type { GameSession, PlayerProfile } from './types'
import { normalizeProfileName } from './profiles.ts'

export type PlayerStatistics = {
  profile: PlayerProfile
  games: number
  rounds: number
  points: number
  robins: number
}

export function getPlayerStatistics(games: GameSession[], profiles: PlayerProfile[]): PlayerStatistics[] {
  const byKey = new Map<string, PlayerStatistics>()
  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]))
  const profilesByName = new Map(profiles.map((profile) => [normalizeProfileName(profile.name), profile]))

  for (const game of games) {
    for (const player of game.players) {
      const normalizedName = normalizeProfileName(player.name)
      const profile = (player.profileId ? profilesById.get(player.profileId) : undefined)
        ?? profilesByName.get(normalizedName)
        ?? { id: normalizedName, name: player.name, createdAt: game.createdAt }
      const key = profile.id
      const stats = byKey.get(key) ?? { profile, games: 0, rounds: 0, points: 0, robins: 0 }
      stats.games += 1
      for (const round of game.rounds) {
        const entry = round.entries[player.id]
        if (entry === undefined) continue
        stats.rounds += 1
        if (entry === 'R') stats.robins += 1
        else stats.points += entry
      }
      byKey.set(key, stats)
    }
  }
  return [...byKey.values()].sort((a, b) => a.profile.name.localeCompare(b.profile.name, 'es'))
}
