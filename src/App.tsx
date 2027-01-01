import { useEffect, useRef, useState } from 'react'
import { exportBackup, importBackup, loadData, saveData, type AppData } from './data/storage'
import { formatEntry, getCurrentTotals, getEliminatedPlayerIds, getTotalsBeforeRound, isEliminatedAtTotal } from './games/robin'
import { games } from './games/registry'
import type { GameSession, Player, ScoreEntry, ScoreRound } from './games/types'
import './App.css'

type Page = 'home' | 'game' | 'history'
type Draft = { roundIndex: number | null; playerIds: string[]; entries: Partial<Record<string, ScoreEntry>> }

function createId(): string {
  return crypto.randomUUID()
}

function makeInitialData(): { data: AppData; error: string } {
  try {
    return { data: loadData(), error: '' }
  } catch {
    return { data: { games: [], savedPlayers: [], preferences: { theme: 'system' } }, error: 'No se pudieron leer los datos guardados. Exporta una copia de seguridad si tienes una y vuelve a importarla.' }
  }
}

function App() {
  const [initial] = useState(makeInitialData)
  const [data, setData] = useState(initial.data)
  const [notice, setNotice] = useState(initial.error)
  const [page, setPage] = useState<Page>('home')
  const [selectedGameId, setSelectedGameId] = useState<string>()
  const [showSetup, setShowSetup] = useState(false)
  const [setupPlayers, setSetupPlayers] = useState<string[]>(['', '', ''])
  const [setupLimit, setSetupLimit] = useState('150')
  const [draft, setDraft] = useState<Draft>()
  const [draftStep, setDraftStep] = useState(0)
  const [roundEditor, setRoundEditor] = useState<number | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = data.preferences.theme
  }, [data])

  const selectedGame = data.games.find((item) => item.id === selectedGameId)
  const totals = selectedGame ? getCurrentTotals(selectedGame) : {}
  const eliminated = selectedGame ? getEliminatedPlayerIds(selectedGame) : []
  const activeGames = data.games.filter((item) => item.status === 'active').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const finishedGames = data.games.filter((item) => item.status === 'completed').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  function persistData(next: AppData) {
    try {
      saveData(next)
      setNotice('')
    } catch {
      setNotice('No se pudieron guardar los cambios en este dispositivo. Comprueba el espacio disponible en el navegador.')
    }
    setData(next)
  }

  function openSetup() {
    setSetupPlayers(data.savedPlayers.length
      ? [...data.savedPlayers, ...Array.from({ length: Math.max(0, 3 - data.savedPlayers.length) }, () => '')]
      : ['', '', ''])
    setSetupLimit('150')
    setShowSetup(true)
  }

  function startGame() {
    const players: Player[] = setupPlayers.map((name) => name.trim()).filter(Boolean).map((name) => ({ id: createId(), name }))
    if (players.length < 2) {
      setNotice('Añade al menos dos jugadores para comenzar.')
      return
    }
    const parsedLimit = setupLimit.trim() ? Number(setupLimit) : undefined
    if (parsedLimit !== undefined && (!Number.isInteger(parsedLimit) || parsedLimit <= 0)) {
      setNotice('El límite debe ser un número entero mayor que cero, o quedar vacío.')
      return
    }
    const now = new Date().toISOString()
    const game: GameSession = {
      id: createId(), gameId: 'robin', players, ...(parsedLimit ? { pointLimit: parsedLimit, eliminationRule: 'over-limit' as const } : {}),
      rounds: [], status: 'active', createdAt: now, updatedAt: now,
    }
    persistData({
      ...data,
      games: [game, ...data.games],
      savedPlayers: [...new Set([...data.savedPlayers, ...players.map((player) => player.name)])],
    })
    setSelectedGameId(game.id)
    setPage('game')
    setShowSetup(false)
    setNotice('')
  }

  function openGame(gameId: string) {
    setSelectedGameId(gameId)
    setPage('game')
    setDraft(undefined)
    setRoundEditor(null)
  }

  function startRound(roundIndex: number | null = null) {
    if (!selectedGame) return
    const before = roundIndex === null ? getCurrentTotals(selectedGame) : getTotalsBeforeRound(selectedGame, roundIndex)
    const playerIds = selectedGame.players
      .filter((player) => !isEliminatedAtTotal(selectedGame, before[player.id]))
      .map((player) => player.id)
    if (playerIds.length === 0) {
      setNotice('No quedan jugadores en la partida.')
      return
    }
    const entries = roundIndex === null
      ? {}
      : { ...selectedGame.rounds[roundIndex].entries }
    setDraft({ roundIndex, playerIds, entries })
    setDraftStep(0)
    setRoundEditor(null)
  }

  const currentPlayer = selectedGame && draft ? selectedGame.players.find((player) => player.id === draft.playerIds[draftStep]) : undefined

  function updateEntry(entry: ScoreEntry) {
    if (!draft || !currentPlayer) return
    setDraft({ ...draft, entries: { ...draft.entries, [currentPlayer.id]: entry } })
  }

  function chooseRobin() {
    if (!draft || !currentPlayer) return
    const updatedDraft = { ...draft, entries: { ...draft.entries, [currentPlayer.id]: 'R' as const } }
    if (draftStep < draft.playerIds.length - 1) {
      setDraft(updatedDraft)
      setDraftStep((step) => step + 1)
    } else {
      setDraft(updatedDraft)
      setRoundEditor(0)
    }
  }

  function advanceDraft() {
    if (!draft) return
    if (!currentPlayer || draft.entries[currentPlayer.id] === undefined) {
      setNotice('Introduce los puntos o marca Robin (R) para continuar.')
      return
    }
    if (draftStep < draft.playerIds.length - 1) setDraftStep((step) => step + 1)
    else setRoundEditor(0)
  }

  function saveRound() {
    if (!selectedGame || !draft) return
    if (draft.playerIds.some((playerId) => draft.entries[playerId] === undefined)) {
      setNotice('Completa la puntuación de cada jugador antes de guardar la ronda.')
      setRoundEditor(null)
      return
    }
    const round: ScoreRound = {
      id: draft.roundIndex === null ? createId() : selectedGame.rounds[draft.roundIndex].id,
      entries: Object.fromEntries(draft.playerIds.map((playerId) => [playerId, draft.entries[playerId]!])),
      createdAt: draft.roundIndex === null ? new Date().toISOString() : selectedGame.rounds[draft.roundIndex].createdAt,
    }
    const rounds = [...selectedGame.rounds]
    if (draft.roundIndex === null) rounds.push(round)
    else rounds[draft.roundIndex] = round
    updateSelectedGame({ ...selectedGame, rounds, updatedAt: new Date().toISOString() })
    setDraft(undefined)
    setRoundEditor(null)
    setNotice('')
  }

  function updateSelectedGame(updated: GameSession) {
    persistData({ ...data, games: data.games.map((game) => game.id === updated.id ? updated : game) })
  }

  function undoRound() {
    if (!selectedGame?.rounds.length) return
    if (!window.confirm('¿Deshacer la última ronda?')) return
    updateSelectedGame({ ...selectedGame, rounds: selectedGame.rounds.slice(0, -1), updatedAt: new Date().toISOString() })
  }

  function finishGame() {
    if (!selectedGame || !window.confirm('¿Finalizar esta partida? Podrás consultarla en el historial.')) return
    const now = new Date().toISOString()
    updateSelectedGame({ ...selectedGame, status: 'completed', updatedAt: now, finishedAt: now })
    setPage('home')
  }

  function downloadBackup() {
    const blob = new Blob([exportBackup(data)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `card-scorekeeper-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  function readBackup(file?: File) {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const imported = importBackup(String(reader.result))
        if (!window.confirm('Importar esta copia reemplazará todos los datos guardados en este dispositivo. ¿Continuar?')) return
        persistData(imported)
        setSelectedGameId(undefined)
        setPage('home')
        setNotice('Copia de seguridad importada.')
      } catch (error) {
        setNotice(error instanceof Error ? error.message : 'No se pudo importar la copia de seguridad.')
      }
    }
    reader.onerror = () => setNotice('No se pudo leer el archivo seleccionado.')
    reader.readAsText(file)
    if (fileInput.current) fileInput.current.value = ''
  }

  function editSetupName(index: number, name: string) {
    setSetupPlayers((players) => players.map((player, itemIndex) => itemIndex === index ? name : player))
  }

  function moveSetupPlayer(index: number, direction: -1 | 1) {
    setSetupPlayers((players) => {
      const next = [...players]
      const target = index + direction
      if (target < 0 || target >= next.length) return players
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  function setTheme(theme: AppData['preferences']['theme']) {
    persistData({ ...data, preferences: { ...data.preferences, theme } })
  }

  const gameTitle = selectedGame ? games.find((game) => game.id === selectedGame.gameId)?.name ?? 'Partida' : ''

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => { setPage('home'); setDraft(undefined) }} aria-label="Ir al inicio">
          <span className="brand-mark">R</span>
          <span>libreta</span>
        </button>
        <label className="theme-picker">
          <span className="sr-only">Apariencia</span>
          <select value={data.preferences.theme} onChange={(event) => setTheme(event.target.value as AppData['preferences']['theme'])} aria-label="Apariencia">
            <option value="system">◐ Sistema</option>
            <option value="light">☼ Claro</option>
            <option value="dark">☾ Oscuro</option>
          </select>
        </label>
      </header>

      {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Cerrar aviso">×</button></div>}

      {page === 'home' && (
        <section className="home-page">
          <div className="welcome">
            <p className="eyebrow">TU LIBRETA DE PARTIDAS</p>
            <h1>Que empiece<br /><em>la partida.</em></h1>
            <p className="intro">Puntuaciones claras, buenos momentos.</p>
            <button className="primary-button large" onClick={openSetup}><span>＋</span> Nueva partida</button>
          </div>
          <section className="home-section">
            <div className="section-heading"><div><p className="eyebrow">JUEGO DISPONIBLE</p><h2>Elige tu juego</h2></div></div>
            <button className="game-card selected" onClick={openSetup}>
              <span className="game-icon">R</span><span className="game-card-copy"><strong>Robin</strong><small>Clásico · Puntuación por rondas</small></span><span className="chevron">›</span>
            </button>
          </section>
          <section className="home-section">
            <div className="section-heading"><div><p className="eyebrow">EN JUEGO</p><h2>Partidas activas <span className="count">{activeGames.length}</span></h2></div></div>
            {activeGames.length ? activeGames.map((game) => (
              <button className="list-card" key={game.id} onClick={() => openGame(game.id)}>
                <span><strong>Robin</strong><small>{game.players.map((player) => player.name).join(' · ')}</small></span>
                <span className="list-meta">{game.rounds.length} rondas <b>›</b></span>
              </button>
            )) : <div className="empty-card"><span className="empty-icon">✳</span><p>Aún no hay partidas en curso.<br />Crea una para empezar a anotar.</p></div>}
          </section>
          <section className="home-section">
            <div className="section-heading">
              <div><p className="eyebrow">RECUERDOS</p><h2>Historial <span className="count">{finishedGames.length}</span></h2></div>
              {finishedGames.length > 0 && <button className="text-button" onClick={() => setPage('history')}>Ver todo <span>›</span></button>}
            </div>
            {finishedGames.length ? finishedGames.slice(0, 2).map((game) => (
              <button className="list-card" key={game.id} onClick={() => openGame(game.id)}>
                <span><strong>Robin</strong><small>{game.players.map((player) => player.name).join(' · ')}</small></span>
                <span className="list-meta">{game.rounds.length} rondas <b>›</b></span>
              </button>
            )) : <div className="empty-card compact"><p>Las partidas finalizadas aparecerán aquí.</p></div>}
          </section>
          <footer className="home-footer">
            <span>Los datos se guardan solo en este dispositivo.</span>
            <div><button onClick={downloadBackup}>Exportar copia</button><button onClick={() => fileInput.current?.click()}>Importar</button></div>
            <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(event) => readBackup(event.target.files?.[0])} />
          </footer>
        </section>
      )}

      {page === 'history' && (
        <section className="content-page">
          <button className="back-button" onClick={() => setPage('home')}>‹ Inicio</button>
          <p className="eyebrow">TUS RECUERDOS</p><h1>Historial</h1>
          {finishedGames.length ? finishedGames.map((game) => (
            <button className="list-card" key={game.id} onClick={() => openGame(game.id)}>
              <span><strong>Robin · {new Date(game.createdAt).toLocaleDateString('es-ES')}</strong><small>{game.players.map((player) => player.name).join(' · ')}</small></span>
              <span className="list-meta">{game.rounds.length} rondas <b>›</b></span>
            </button>
          )) : <div className="empty-card"><p>Tu historial está vacío por ahora.</p></div>}
        </section>
      )}

      {page === 'game' && selectedGame && (
        <section className="game-page">
          <div className="game-toolbar">
            <button className="back-button" onClick={() => setPage('home')}>‹ Partidas</button>
            <span className={`status-pill ${selectedGame.status}`}>{selectedGame.status === 'active' ? 'En curso' : 'Finalizada'}</span>
          </div>
          <div className="game-title-row">
            <div><p className="eyebrow">{gameTitle.toUpperCase()} · {new Date(selectedGame.createdAt).toLocaleDateString('es-ES')}</p><h1>Marcador</h1></div>
            {selectedGame.pointLimit && <span className="limit-chip">Límite <strong>{selectedGame.pointLimit}</strong></span>}
          </div>
          {eliminated.length > 0 && (
            <div className="elimination-note"><span>✳</span><div><strong>Fuera de la partida</strong><small>{selectedGame.players.filter((player) => eliminated.includes(player.id)).map((player) => player.name).join(', ')} {eliminated.length > 1 ? 'han quedado eliminados' : 'ha quedado eliminado'} al alcanzar el límite.</small></div></div>
          )}
          <div className="scorecard-scroll">
            <table className="scorecard">
              <thead><tr><th className="round-heading">Ronda</th>{selectedGame.players.map((player) => (
                <th key={player.id}><span className="player-name">{player.name}</span>{eliminated.includes(player.id) && <small className="eliminated-label">ELIMINADO</small>}</th>
              ))}</tr></thead>
              <tbody>
                {selectedGame.rounds.map((round, index) => {
                  const rowTotals = getCurrentTotals({ ...selectedGame, rounds: selectedGame.rounds.slice(0, index + 1) })
                  return <tr key={round.id} className="score-row" onClick={() => startRound(index)} title="Pulsa para editar esta ronda">
                    <th><span>{String(index + 1).padStart(2, '0')}</span><small>R{index + 1}</small></th>
                    {selectedGame.players.map((player) => <td key={player.id}><span className="round-score">{formatEntry(round.entries[player.id])}</span><span className="score-separator">·</span><span className="total-score">{rowTotals[player.id] ?? 0}</span></td>)}
                  </tr>
                })}
              </tbody>
              {selectedGame.rounds.length > 0 && <tfoot><tr><th>Total</th>{selectedGame.players.map((player) => <td key={player.id}><strong className="total-score">{totals[player.id] ?? 0}</strong></td>)}</tr></tfoot>}
            </table>
          </div>
          {selectedGame.rounds.length === 0 && <div className="scorecard-empty"><span>✳</span><strong>Tu libreta está lista</strong><p>Las rondas se irán sumando aquí.</p></div>}
          <p className="scorecard-hint">Toca una ronda para corregirla · los puntos acumulados se recalculan solos</p>
          {selectedGame.status === 'active' && (
            <div className="game-actions">
              <button className="primary-button large" onClick={() => startRound()}><span>＋</span> Nueva ronda</button>
              <div className="secondary-actions">
                <button className="secondary-button" onClick={undoRound} disabled={!selectedGame.rounds.length}>↶ Deshacer ronda</button>
                <button className="text-button" onClick={finishGame}>Finalizar partida</button>
              </div>
            </div>
          )}
          {selectedGame.status === 'completed' && <button className="secondary-button full-width" onClick={() => setPage('history')}>Volver al historial</button>}
        </section>
      )}

      {showSetup && (
        <div className="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setShowSetup(false) }}>
          <section className="modal setup-modal" role="dialog" aria-modal="true" aria-labelledby="setup-title">
            <button className="modal-close" onClick={() => setShowSetup(false)} aria-label="Cerrar">×</button>
            <p className="eyebrow">PREPARA LA MESA</p><h2 id="setup-title">Nueva partida</h2>
            <label className="field-label">Juego</label>
            <select className="select-field" aria-label="Juego de cartas"><option>Robin</option></select>
            <div className="setup-heading"><label className="field-label">Jugadores <span>({setupPlayers.filter((name) => name.trim()).length})</span></label><button className="text-button" onClick={() => setSetupPlayers((players) => [...players, ''])}>＋ Añadir</button></div>
            <div className="player-setup-list">
              {setupPlayers.map((name, index) => <div className="player-setup-row" key={index}>
                <span className="drag-handle" aria-hidden="true">⠿</span>
                <input value={name} onChange={(event) => editSetupName(index, event.target.value)} placeholder={`Jugador ${index + 1}`} aria-label={`Nombre del jugador ${index + 1}`} />
                <button onClick={() => moveSetupPlayer(index, -1)} disabled={index === 0} aria-label={`Subir jugador ${index + 1}`}>↑</button>
                <button onClick={() => moveSetupPlayer(index, 1)} disabled={index === setupPlayers.length - 1} aria-label={`Bajar jugador ${index + 1}`}>↓</button>
                <button className="remove-player" onClick={() => setSetupPlayers((players) => players.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Eliminar jugador ${index + 1}`}>×</button>
              </div>)}
            </div>
            <label className="field-label limit-label" htmlFor="point-limit">Límite de puntos <span>· Robin</span></label>
            <div className="limit-input"><input id="point-limit" value={setupLimit} onChange={(event) => setSetupLimit(event.target.value)} type="number" min="1" step="1" inputMode="numeric" /><span>Al superar el límite, el jugador queda eliminado.</span></div>
            <button className="primary-button large full-width" onClick={startGame}>Empezar partida <span>→</span></button>
          </section>
        </div>
      )}

      {draft && selectedGame && (
        <div className="modal-backdrop">
          <section className="modal score-modal" role="dialog" aria-modal="true" aria-labelledby="score-title">
            <button className="modal-close" onClick={() => setDraft(undefined)} aria-label="Cerrar">×</button>
            {roundEditor === 0 ? (
              <>
                <p className="eyebrow">{draft.roundIndex === null ? `RONDA ${selectedGame.rounds.length + 1}` : `CORREGIR RONDA ${draft.roundIndex + 1}`}</p>
                <h2 id="score-title">Revisa los puntos</h2>
                <p className="modal-subtitle">Comprueba las puntuaciones antes de guardarlas.</p>
                <div className="review-list">{draft.playerIds.map((playerId) => {
                  const player = selectedGame.players.find((item) => item.id === playerId)!
                  return <button className="review-row" key={playerId} onClick={() => { setDraftStep(draft.playerIds.indexOf(playerId)); setRoundEditor(null) }}>
                    <span>{player.name}</span><strong>{draft.entries[playerId] === 'R' ? 'Robin (R)' : <>{formatEntry(draft.entries[playerId])}<small> pts</small></>}</strong><b>✎</b>
                  </button>
                })}</div>
                <div className="modal-buttons"><button className="secondary-button" onClick={() => { setDraftStep(0); setRoundEditor(null) }}>Corregir</button><button className="primary-button" onClick={saveRound}>Guardar ronda</button></div>
              </>
            ) : currentPlayer && (
              <>
                <p className="eyebrow">{draft.roundIndex === null ? `NUEVA RONDA · ${draftStep + 1} DE ${draft.playerIds.length}` : `EDITAR RONDA · ${draftStep + 1} DE ${draft.playerIds.length}`}</p>
                <h2 id="score-title">¿Cuántos puntos<br /><em>hizo {currentPlayer.name}?</em></h2>
                <div className="score-input-wrap">
                  <input autoFocus key={`${currentPlayer.id}-${draftStep}`} type="number" inputMode="numeric" min="0" step="1" value={draft.entries[currentPlayer.id] === 'R' ? '' : draft.entries[currentPlayer.id] ?? ''} aria-label={`Puntos de ${currentPlayer.name}`} onChange={(event) => {
                    if (event.target.value === '') {
                      if (!draft || !currentPlayer) return
                      const entries = { ...draft.entries }
                      delete entries[currentPlayer.id]
                      setDraft({ ...draft, entries })
                    } else {
                      updateEntry(Math.max(0, Number(event.target.value)))
                    }
                  }} />
                  <span>puntos</span>
                </div>
                <button className={`robin-button ${draft.entries[currentPlayer.id] === 'R' ? 'robin-selected' : ''}`} onClick={chooseRobin}><span>R</span><span><strong>Robin (R)</strong><small>Marcar Robin y continuar · 0 puntos</small></span><b>→</b></button>
                <div className="modal-buttons"><button className="secondary-button" onClick={() => setDraft(undefined)}>Cancelar</button><button className="primary-button" onClick={advanceDraft}>{draftStep === draft.playerIds.length - 1 ? 'Revisar' : 'Siguiente'} <span>→</span></button></div>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  )
}

export default App
