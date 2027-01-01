import { isGameSession } from '../data/storage'
import type { GameSession, PlayerProfile } from '../games/types'
import { normalizeProfileName } from '../games/profiles'
import { supabase } from './client'

type CloudProfile = { id: string; name: string; created_at: string }

function requireSupabase() {
  if (!supabase) throw new Error('La nube no está configurada en esta instalación.')
  return supabase
}

function mapProfile(profile: CloudProfile): PlayerProfile {
  return { id: profile.id, name: profile.name, createdAt: profile.created_at }
}

export async function fetchSharedData(): Promise<{ games: GameSession[]; profiles: PlayerProfile[] }> {
  const client = requireSupabase()
  const [gameResult, profileResult] = await Promise.all([
    client.from('games').select('game_data').order('updated_at', { ascending: false }),
    client.from('player_profiles').select('id,name,created_at').order('name'),
  ])
  if (gameResult.error) throw gameResult.error
  if (profileResult.error) throw profileResult.error

  if (!gameResult.data.every((row) => isGameSession(row.game_data))) {
    throw new Error('El servidor devolvió una partida con formato inesperado.')
  }
  const games = gameResult.data.map((row) => row.game_data)
  const profiles = (profileResult.data as CloudProfile[]).map(mapProfile)
  return { games, profiles }
}

async function ensureProfile(name: string): Promise<PlayerProfile> {
  const client = requireSupabase()
  const trimmedName = name.trim()
  const nameKey = normalizeProfileName(trimmedName)
  const existing = await client.from('player_profiles')
    .select('id,name,created_at').eq('name_key', nameKey).maybeSingle()
  if (existing.error) throw existing.error
  if (existing.data) return mapProfile(existing.data as CloudProfile)

  const createdAt = new Date().toISOString()
  const profile = {
    id: crypto.randomUUID(),
    name: trimmedName,
    name_key: nameKey,
    created_at: createdAt,
  }
  const inserted = await client.from('player_profiles')
    .insert(profile).select('id,name,created_at').single()
  if (!inserted.error) return mapProfile(inserted.data as CloudProfile)

  if (inserted.error.code === '23505') {
    const duplicate = await client.from('player_profiles')
      .select('id,name,created_at').eq('name_key', nameKey).single()
    if (!duplicate.error) return mapProfile(duplicate.data as CloudProfile)
  }
  throw inserted.error
}

export async function publishGame(game: GameSession): Promise<{ game: GameSession; profiles: PlayerProfile[] }> {
  const client = requireSupabase()
  const profilesById = new Map<string, PlayerProfile>()
  const players = await Promise.all(game.players.map(async (player) => {
    const profile = await ensureProfile(player.name)
    profilesById.set(profile.id, profile)
    return { ...player, name: profile.name, profileId: profile.id }
  }))
  const publishedGame = { ...game, players }
  const result = await client.from('games')
    .upsert({ id: publishedGame.id, game_data: publishedGame, updated_at: publishedGame.updatedAt })
    .select('game_data').single()
  if (result.error) throw result.error
  if (!isGameSession(result.data.game_data)) throw new Error('El servidor devolvió una partida con formato inesperado.')
  return { game: result.data.game_data, profiles: [...profilesById.values()] }
}

export async function publishGames(games: GameSession[]): Promise<{ games: GameSession[]; profiles: PlayerProfile[] }> {
  const published = await Promise.all(games.map((game) => publishGame(game)))
  return {
    games: published.map((entry) => entry.game),
    profiles: published.flatMap((entry) => entry.profiles),
  }
}
