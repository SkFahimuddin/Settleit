import { useState, useEffect, useRef } from 'react'
import socket from './socket'
import styles from './App.module.css'

const SCREEN = {
  LOADING: 'loading',
  LANDING: 'landing',
  CHOOSE: 'choose',
  WAITING: 'waiting',
  ARENA: 'arena',
  VERDICT: 'verdict',
  DISCONNECTED: 'disconnected',
}

export default function App() {
  const [screen, setScreen] = useState(SCREEN.LOADING)
  const [loadingPhase, setLoadingPhase] = useState(0) // 0=connecting, 1=ready, 2=done
  const [myName, setMyName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [roomCode, setRoomCode] = useState('')
  const [role, setRole] = useState(null)
  const [players, setPlayers] = useState({ player1: '', player2: '' })
  const [myArgument, setMyArgument] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [oppSubmitted, setOppSubmitted] = useState(false)
  const [judging, setJudging] = useState(false)
  const [verdict, setVerdict] = useState(null)
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(socket.connected)
  const [copied, setCopied] = useState(false)

  // ── Loading screen logic ──
  useEffect(() => {
    // If already connected when component mounts, skip loading quickly
    if (socket.connected) {
      setConnected(true)
      setLoadingPhase(1)
      const t = setTimeout(() => {
        setLoadingPhase(2)
        setTimeout(() => setScreen(SCREEN.LANDING), 400)
      }, 800)
      return () => clearTimeout(t)
    }

    // Show connecting phase, wait for connect event
    const onEarlyConnect = () => {
      setConnected(true)
      setLoadingPhase(1)
      setTimeout(() => {
        setLoadingPhase(2)
        setTimeout(() => setScreen(SCREEN.LANDING), 400)
      }, 900)
    }

    // Fallback: if no connect within 4s, still proceed
    const fallback = setTimeout(() => {
      setLoadingPhase(1)
      setTimeout(() => {
        setLoadingPhase(2)
        setTimeout(() => setScreen(SCREEN.LANDING), 400)
      }, 700)
    }, 4000)

    socket.once('connect', () => {
      clearTimeout(fallback)
      onEarlyConnect()
    })

    return () => clearTimeout(fallback)
  }, [])

  // ── Socket events ──
  useEffect(() => {
    const onConnect = () => setConnected(true)
    const onDisconnect = () => setConnected(false)
    const onPlayerJoined = ({ player1, player2 }) => {
      setPlayers({ player1, player2 })
      setScreen(SCREEN.ARENA)
    }
    const onOppSubmitted = () => setOppSubmitted(true)
    const onJudgingStarted = () => setJudging(true)
    const onVerdict = (result) => {
      setJudging(false)
      setVerdict(result)
      setScreen(SCREEN.VERDICT)
    }
    const onRematch = ({ player1, player2 }) => {
      setPlayers({ player1, player2 })
      setMyArgument('')
      setSubmitted(false)
      setOppSubmitted(false)
      setJudging(false)
      setVerdict(null)
      setScreen(SCREEN.ARENA)
    }
    const onOppDisconnected = () => setScreen(SCREEN.DISCONNECTED)

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('player_joined', onPlayerJoined)
    socket.on('opponent_submitted', onOppSubmitted)
    socket.on('judging_started', onJudgingStarted)
    socket.on('verdict', onVerdict)
    socket.on('rematch_started', onRematch)
    socket.on('opponent_disconnected', onOppDisconnected)

    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('player_joined', onPlayerJoined)
      socket.off('opponent_submitted', onOppSubmitted)
      socket.off('judging_started', onJudgingStarted)
      socket.off('verdict', onVerdict)
      socket.off('rematch_started', onRematch)
      socket.off('opponent_disconnected', onOppDisconnected)
    }
  }, [])

  // ── Actions ──
  const createRoom = () => {
    if (!myName.trim()) return
    socket.emit('create_room', { name: myName.trim() }, ({ success, code, error }) => {
      if (!success) return setError(error)
      setRoomCode(code)
      setRole('player1')
      setPlayers(p => ({ ...p, player1: myName.trim() }))
      setScreen(SCREEN.WAITING)
    })
  }

  const joinRoom = () => {
    const code = joinCode.trim().toUpperCase()
    if (!myName.trim() || !code) return setError('Enter your name and the room code.')
    socket.emit('join_room', { name: myName.trim(), code }, ({ success, error, player1 }) => {
      if (!success) return setError(error)
      setRoomCode(code)
      setRole('player2')
      setPlayers({ player1, player2: myName.trim() })
      setScreen(SCREEN.ARENA)
    })
  }

  const submitArgument = () => {
    if (!myArgument.trim() || myArgument.trim().length < 5) return
    socket.emit('submit_argument', { argument: myArgument.trim() }, ({ success, error }) => {
      if (!success) return setError(error)
      setSubmitted(true)
    })
  }

  const requestRematch = () => socket.emit('request_rematch')

  const copyCode = () => {
    navigator.clipboard?.writeText(roomCode).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const resetAll = () => {
    setScreen(SCREEN.LANDING)
    setMyName(''); setJoinCode(''); setRoomCode(''); setRole(null)
    setPlayers({ player1: '', player2: '' }); setMyArgument('')
    setSubmitted(false); setOppSubmitted(false); setJudging(false)
    setVerdict(null); setError('')
  }

  const myPlayer = role === 'player1' ? 'player1' : 'player2'
  const oppPlayer = role === 'player1' ? 'player2' : 'player1'

  return (
    <div className={styles.app}>

      {/* ── Loading Screen ── */}
      {screen === SCREEN.LOADING && (
        <div className={`${styles.loadingScreen} ${loadingPhase === 2 ? styles.loadingExit : ''}`}>
          {/* Ambient red glow */}
          <div className={styles.loadingGlow} />

          {/* Scanlines overlay */}
          <div className={styles.scanlines} />

          {/* Main content */}
          <div className={styles.loadingContent}>

            {/* Logo */}
            <div className={styles.loadingLogoWrap}>
              <div className={styles.loadingLogoLine} />
              <h1 className={styles.loadingLogo}>
                SETTLE<span>IT</span>
              </h1>
              <div className={styles.loadingLogoLine} />
            </div>

            <p className={styles.loadingTagline}>No ties. No mercy. The AI always picks a side.</p>

            {/* Status bar */}
            <div className={styles.loadingStatusWrap}>
              <div className={styles.loadingBar}>
                <div
                  className={styles.loadingBarFill}
                  data-phase={loadingPhase}
                />
              </div>
              <p className={styles.loadingStatus}>
                {loadingPhase === 0 && (
                  <><span className={styles.loadingDot} />CONNECTING TO SERVER</>
                )}
                {loadingPhase === 1 && (
                  <><span className={styles.loadingDotGreen} />READY</>
                )}
                {loadingPhase === 2 && (
                  <><span className={styles.loadingDotGreen} />ENTERING ARENA</>
                )}
              </p>
            </div>

            {/* Decorative VS badge */}
            <div className={styles.loadingVsBadge}>VS</div>

            {/* Bottom tagline */}
            <p className={styles.loadingFooter}>
              POWERED BY GROQ · LLAMA-3.3-70B
            </p>
          </div>
        </div>
      )}

      {/* ── App (hidden during loading) ── */}
      {screen !== SCREEN.LOADING && (
        <>
          {/* ── Header ── */}
          <header className={styles.header}>
            <h1 className={styles.logo}>SETTLE<span>IT</span></h1>
            <p className={styles.tagline}>No ties. No mercy. The AI always picks a side.</p>
            <div className={styles.connDot} data-connected={connected} />
          </header>

          <main className={styles.main}>

            {/* ── Landing ── */}
            {screen === SCREEN.LANDING && (
              <div className={`${styles.card} ${styles.centerCard} animate-fadeUp`}>
                <p className={styles.stepHint}>Your name</p>
                <input
                  className={styles.input}
                  placeholder="What do people call you?"
                  value={myName}
                  onChange={e => setMyName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && myName.trim() && setScreen(SCREEN.CHOOSE)}
                  maxLength={24}
                  autoFocus
                  autoComplete="nickname"
                />
                <button
                  className={styles.btnPrimary}
                  disabled={!myName.trim()}
                  onClick={() => { setError(''); setScreen(SCREEN.CHOOSE) }}
                >
                  Continue →
                </button>
              </div>
            )}

            {/* ── Choose ── */}
            {screen === SCREEN.CHOOSE && (
              <div className={`${styles.card} ${styles.centerCard} animate-fadeUp`}>
                <p className={styles.stepHint}>How do you want to play?</p>
                <button className={styles.btnPrimary} onClick={createRoom}>
                  Start a new room
                </button>
                <div className={styles.orDivider}>— or join one —</div>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Room Code</label>
                  <input
                    className={`${styles.input} ${styles.codeInput}`}
                    placeholder="ABCD12"
                    value={joinCode}
                    onChange={e => { setJoinCode(e.target.value.toUpperCase()); setError('') }}
                    maxLength={6}
                    autoCapitalize="characters"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                  />
                </div>
                <button className={styles.btnSecondary} onClick={joinRoom}>
                  Join Room
                </button>
                {error && <p className={styles.errorMsg}>{error}</p>}
                <button className={styles.backBtn} onClick={() => { setError(''); setScreen(SCREEN.LANDING) }}>
                  ← back
                </button>
              </div>
            )}

            {/* ── Waiting ── */}
            {screen === SCREEN.WAITING && (
              <div className={`${styles.card} ${styles.centerCard} animate-fadeUp`}>
                <p className={styles.stepHint}>Share this code with your opponent</p>
                <div className={styles.bigCode}>{roomCode}</div>
                <button className={styles.copyBtn} onClick={copyCode}>
                  {copied ? '✓ Copied!' : 'Copy code'}
                </button>
                <div className={styles.waitingRow}>
                  <span className={styles.dot} />
                  Waiting for opponent to join...
                </div>
                <button className={styles.backBtn} onClick={resetAll}>Cancel</button>
              </div>
            )}

            {/* ── Arena ── */}
            {screen === SCREEN.ARENA && (
              <div className={`${styles.arena} animate-fadeUp`}>
                <div className={styles.arenaHeader}>
                  <h2 className={styles.arenaTitle}>THE ARENA</h2>
                  <span className={styles.roomBadge}>#{roomCode}</span>
                </div>

                <div className={styles.fighters}>
                  {/* My side */}
                  <div className={`${styles.fighterCard} ${styles.myCard}`}>
                    <div className={styles.fighterHeader}>
                      <span className={styles.fighterName}>{players[myPlayer] || myName}</span>
                      <span className={`${styles.roleBadge} ${styles.myBadge}`}>You</span>
                    </div>

                    {!submitted ? (
                      <>
                        <textarea
                          className={styles.argTextarea}
                          placeholder="State your case. Be specific, be clear. The judge sees everything."
                          value={myArgument}
                          onChange={e => setMyArgument(e.target.value)}
                          maxLength={600}
                          autoComplete="off"
                          autoCorrect="on"
                          spellCheck={true}
                        />
                        <div className={styles.textareaFooter}>
                          <span className={styles.charCount}>{myArgument.length}/600</span>
                          <button
                            className={styles.lockBtn}
                            disabled={myArgument.trim().length < 5}
                            onClick={submitArgument}
                          >
                            Lock in
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className={styles.submittedView}>{myArgument}</div>
                        <div className={styles.submittedBadge}>
                          <span className={styles.greenDot} /> Argument locked
                        </div>
                      </>
                    )}
                  </div>

                  {/* VS */}
                  <div className={styles.vsDivider}>
                    <span className={styles.vsText}>VS</span>
                  </div>

                  {/* Opponent */}
                  <div className={`${styles.fighterCard} ${styles.oppCard}`}>
                    <div className={styles.fighterHeader}>
                      <span className={styles.fighterName}>{players[oppPlayer] || '...'}</span>
                      <span className={`${styles.roleBadge} ${styles.oppBadge}`}>Opp</span>
                    </div>

                    {oppSubmitted ? (
                      <>
                        <div className={`${styles.submittedView} ${styles.hidden}`}>
                          Hidden until verdict
                        </div>
                        <div className={styles.submittedBadge}>
                          <span className={styles.greenDot} /> Argument locked
                        </div>
                      </>
                    ) : (
                      <div className={styles.oppWaiting}>
                        {players[oppPlayer]
                          ? <><span className={styles.dot} /> Writing...</>
                          : <><span className={styles.dot} /> Waiting...</>
                        }
                      </div>
                    )}
                  </div>
                </div>

                {/* Judging */}
                {(judging || (submitted && oppSubmitted && !judging && !verdict)) && (
                  <div className={styles.judgingBox}>
                    <div className={styles.spinner} />
                    <p>The AI judge is deliberating...</p>
                    <p className={styles.judgingSmall}>Powered by Groq · llama-3.3-70b</p>
                  </div>
                )}
              </div>
            )}

            {/* ── Verdict ── */}
            {screen === SCREEN.VERDICT && verdict && (
              <div className={`${styles.verdictPage} animate-fadeUp`}>
                <div className={styles.arenaHeader}>
                  <h2 className={styles.arenaTitle}>THE VERDICT</h2>
                  <span className={styles.roomBadge}>#{roomCode}</span>
                </div>

                <div className={styles.winnerBanner}>
                  <p className={styles.crownLabel}>🏆 Winner</p>
                  <h2 className={styles.winnerName}>{verdict.winner}</h2>
                  <p className={styles.oneLiner}>"{verdict.one_liner}"</p>
                </div>

                <div className={styles.scoreBars}>
                  {[
                    {
                      name: players.player1,
                      score: verdict.winner === players.player1 ? verdict.winner_score : verdict.loser_score,
                      note: verdict.winner === players.player1 ? verdict.winner_strength : verdict.loser_weakness,
                      isWinner: verdict.winner === players.player1,
                      color: 'red',
                    },
                    {
                      name: players.player2,
                      score: verdict.winner === players.player2 ? verdict.winner_score : verdict.loser_score,
                      note: verdict.winner === players.player2 ? verdict.winner_strength : verdict.loser_weakness,
                      isWinner: verdict.winner === players.player2,
                      color: 'blue',
                    },
                  ].map(p => (
                    <div key={p.name} className={styles.scoreBarWrap}>
                      <div className={styles.scoreBarTop}>
                        <span className={styles.scoreBarName} data-winner={p.isWinner}>{p.name}</span>
                        <span className={styles.scoreBarPct}>{p.score}%</span>
                      </div>
                      <div className={styles.scoreBarTrack}>
                        <div
                          className={`${styles.scoreBarFill} ${p.color === 'red' ? styles.fillRed : styles.fillBlue}`}
                          style={{ '--score': `${p.score}%` }}
                        />
                      </div>
                      <p className={styles.scoreBarNote}>{p.note}</p>
                    </div>
                  ))}
                </div>

                <div className={styles.ruling}>
                  <p className={styles.rulingLabel}>Judge's Ruling</p>
                  <p className={styles.rulingText}>{verdict.verdict}</p>
                </div>

                <div className={styles.verdictActions}>
                  <button className={styles.btnPrimary} onClick={requestRematch}>Rematch →</button>
                  <button className={styles.btnGhost} onClick={resetAll}>New game</button>
                </div>
              </div>
            )}

            {/* ── Disconnected ── */}
            {screen === SCREEN.DISCONNECTED && (
              <div className={`${styles.card} ${styles.centerCard} animate-fadeUp`}>
                <p className={styles.disconnectIcon}>⚡</p>
                <p className={styles.disconnectTitle}>Opponent disconnected</p>
                <p className={styles.disconnectSub}>Looks like they rage-quit.</p>
                <button className={styles.btnPrimary} onClick={resetAll}>Start fresh</button>
              </div>
            )}

          </main>
          <footer className={styles.footer}>
            <span>© {new Date().getFullYear()} Fahim Industries </span>
          </footer>
        </>
      )}
    </div>
  )
}
