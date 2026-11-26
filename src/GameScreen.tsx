import { useCallback, useRef, useState } from 'react'
import { cardsWith, drawNumber, newRound, progress, RULE_LABELS, setRule, undoNumber, winningCards, type BingoCard, type Game, type WinRule } from './engine'
import { isMuted, play, setMuted } from './sound'
import { Button, CardGrid, Confetti, RoundPicker, RuleOptions, Sheet, SyncStatus, Toast, type ToastData } from './ui'
import { Icon, type IconName } from './icons'

type Panel = 'history' | 'number' | 'config' | 'newRound' | null

export function GameScreen({ game, setGame, onManageCards, onChangeGame }: { game: Game; setGame: (g: Game) => void; onManageCards: () => void; onChangeGame: () => void }) {
  const [panel, setPanel] = useState<Panel>(null)
  const [view, setView] = useState<'carousel' | 'grid'>('carousel')
  const [current, setCurrent] = useState(0)
  const [toast, setToast] = useState<ToastData | null>(null)
  const [muted, setMutedState] = useState(isMuted)
  const slides = useRef<(HTMLElement | null)[]>([])
  const closeToast = useCallback(() => setToast(null), [])
  const closePanel = useCallback(() => setPanel(null), [])

  const round = game.rounds[game.rounds.length - 1]
  const drawn = new Set(round.drawn)
  const last = round.drawn.at(-1)
  const winners = winningCards(game.cards, round)
  const toastId = useRef(0)
  const say = (tone: ToastData['tone'], text: string) => {
    setToast({ id: ++toastId.current, tone, text })
    play(tone)
  }

  const goTo = (i: number) => {
    setCurrent(i)
    setView('carousel')
    // espera o carrossel existir (pode estar vindo da visão em grade)
    requestAnimationFrame(() => slides.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }))
  }

  /** Aplica a jogada e anuncia BINGOU! se alguma cartela passou a bater; senão mostra a mensagem. */
  const apply = (next: Game, tone: ToastData['tone'], text: string) => {
    setGame(next)
    const nextRound = next.rounds[next.rounds.length - 1]
    const newWinners = winningCards(next.cards, nextRound).filter((c) => !winners.includes(c))
    if (newWinners.length) {
      say('bingo', `BINGOU! ${newWinners.map((c) => c.name).join(', ')} — ${RULE_LABELS[nextRound.rule]}`)
      goTo(game.cards.indexOf(newWinners[0]))
    } else say(tone, text)
  }

  const confirmNumber = (n: number) => {
    setPanel(null)
    if (drawn.has(n)) return say('warn', `O ${n} já foi informado nesta rodada.`)
    const hits = cardsWith(game.cards, n)
    if (hits.length && view === 'carousel') goTo(game.cards.indexOf(hits[0])) // antes do apply: um BINGOU! leva para a cartela vencedora
    apply(
      drawNumber(game, n),
      hits.length ? 'hit' : 'miss',
      hits.length === 0 ? `${n} não está nas suas cartelas.` : hits.length === 1 ? `${n} encontrado na ${hits[0].name}!` : `${n} encontrado em ${hits.length} cartelas!`,
    )
  }

  const undo = () => {
    if (last === undefined) return
    setGame(undoNumber(game))
    say('warn', `Número ${last} desfeito.`)
  }

  const changeRule = (rule: WinRule) => {
    setPanel(null)
    if (rule !== round.rule) apply(setRule(game, rule), 'warn', `Regra da rodada: ${RULE_LABELS[rule]}.`)
  }

  const startRound = (rule: WinRule) => {
    setGame(newRound(game, rule))
    setPanel(null)
    say('warn', `Rodada ${round.index + 1} — ${RULE_LABELS[rule]}`)
  }

  return (
    <div className="-m-4 flex min-h-dvh flex-col">
      <Toast toast={toast} onDone={closeToast} />
      {toast?.tone === 'bingo' && <Confetti key={toast.id} />}

      <header className="flex items-center gap-3 bg-roxo px-4 py-3 text-white">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-white/75">Rodada {round.index}</p>
          <p className="truncate text-lg font-bold">{RULE_LABELS[round.rule]}</p>
        </div>
        <div className="text-right text-sm text-white/75">
          {round.drawn.length} {round.drawn.length === 1 ? 'sorteado' : 'sorteados'}
        </div>
        <div
          className={`grid size-12 place-items-center rounded-full text-xl font-bold tabular-nums ${last === undefined ? 'bg-white/15 text-white/60' : 'bg-amarelo text-roxo-escuro'}`}
          aria-label={last === undefined ? 'Nenhum número sorteado' : `Último número: ${last}`}
        >
          {last ?? '–'}
        </div>
      </header>
      <SyncStatus className="bg-roxo-escuro px-4 py-1 text-center text-white" />

      <div className="flex items-center justify-between px-4 pt-3">
        <h2 className="text-lg font-bold">
          {view === 'carousel' ? `${game.cards[current]?.name ?? ''} · ${current + 1} de ${game.cards.length}` : `Todas as cartelas (${game.cards.length})`}
        </h2>
        <button
          type="button"
          onClick={() => (view === 'grid' ? goTo(current) : setView('grid'))}
          className="flex min-h-10 items-center gap-1.5 rounded-xl bg-white px-3 font-semibold text-roxo ring-2 ring-roxo/15"
        >
          <Icon name={view === 'grid' ? 'carousel' : 'grid'} className="size-5" />
          {view === 'grid' ? 'Ver uma a uma' : 'Ver todas'}
        </button>
      </div>

      <div className="flex-1 pb-28">
        {view === 'carousel' ? (
          <>
            <div
              className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-4 py-3"
              onScroll={(e) => {
                const el = e.currentTarget
                setCurrent(Math.round(el.scrollLeft / (el.firstElementChild?.clientWidth ?? el.clientWidth)))
              }}
            >
              {game.cards.map((card, i) => (
                <CardSlide key={card.id} ref={(el) => void (slides.current[i] = el)} card={card} drawn={drawn} last={last} won={winners.includes(card)} />
              ))}
            </div>
            {game.cards.length > 1 && (
              <div className="flex justify-center gap-2" aria-hidden>
                {game.cards.map((c, i) => (
                  <span key={c.id} className={`h-2 rounded-full transition-all ${i === current ? 'w-6 bg-roxo' : winners.includes(c) ? 'w-2 bg-verde' : 'w-2 bg-roxo/25'}`} />
                ))}
              </div>
            )}
          </>
        ) : (
          <ul className="grid grid-cols-2 gap-3 p-4">
            {game.cards.map((card, i) => {
              const p = progress(card, round.drawn)
              const pct = p.total ? Math.round((p.marked / p.total) * 100) : 0
              const won = winners.includes(card)
              return (
                <li key={card.id}>
                  <button type="button" onClick={() => goTo(i)} className={`w-full rounded-2xl bg-white p-2.5 text-left ring-2 ${won ? 'ring-verde' : 'ring-roxo/10'}`}>
                    <div className="mb-1.5 flex items-center justify-between gap-1">
                      <span className="truncate font-bold">{card.name}</span>
                      <span className={`shrink-0 text-sm font-bold ${won ? 'text-verde' : 'text-roxo'}`}>{won ? (
                          <span className="flex items-center gap-1">
                            <Icon name="trophy" className="size-4" />
                            Bateu!
                          </span>
                        ) : (
                          `${pct}%`
                        )}</span>
                    </div>
                    <CardGrid card={card} drawn={drawn} compact />
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-roxo/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${card.name}: ${p.marked} de ${p.total}`}>
                      <div className={`h-full rounded-full ${won ? 'bg-verde' : 'bg-laranja'}`} style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-roxo-escuro/70">
                      {p.marked} de {p.total} marcados
                    </p>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <nav aria-label="Ações do jogo" className="fixed inset-x-0 bottom-0 z-20 border-t border-roxo/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto grid max-w-lg grid-cols-3 items-end px-4 pt-2 pb-3">
          <NavButton icon="history" label="Histórico" onClick={() => setPanel('history')} />
          <button
            type="button"
            onClick={() => setPanel('number')}
            className="mx-auto -mt-8 grid size-20 place-items-center rounded-full bg-amarelo text-roxo-escuro shadow-[0_4px_0_#d9a900] ring-4 ring-white active:translate-y-1 active:shadow-none"
          >
            <Icon name="plus" className="mt-2 size-9 stroke-[2.75]" />
            <span className="-mt-2 text-xs font-bold">Número</span>
          </button>
          <NavButton icon="sliders" label="Regra" onClick={() => setPanel('config')} />
        </div>
      </nav>

      {panel === 'number' && <NumberSheet onConfirm={confirmNumber} onClose={closePanel} />}

      {panel === 'history' && (
        <Sheet title={`Histórico · Rodada ${round.index}`} onClose={closePanel}>
          <p className="mb-3 font-semibold">
            {round.drawn.length} {round.drawn.length === 1 ? 'número sorteado' : 'números sorteados'}
          </p>
          {round.drawn.length ? (
            <ol className="flex max-h-60 flex-wrap gap-1.5 overflow-y-auto" aria-label="Números, do mais recente">
              {[...round.drawn].reverse().map((n, i) => (
                <li key={n} className={`grid size-11 place-items-center rounded-full font-bold tabular-nums ${i === 0 ? 'bg-amarelo text-roxo-escuro' : cardsWith(game.cards, n).length ? 'bg-verde text-white' : 'bg-roxo/10 text-roxo'}`}>
                  {n}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-roxo-escuro/70">Nenhum número ainda.</p>
          )}
          <Button variant="ghost" className="mt-4 w-full" onClick={() => (undo(), closePanel())} disabled={last === undefined}>
            <Icon name="undo" className="size-5" />
            Desfazer último ({last ?? '–'})
          </Button>
        </Sheet>
      )}

      {panel === 'config' && (
        <Sheet title="Regra da rodada" onClose={closePanel}>
          <RuleOptions value={round.rule} onPick={changeRule} />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button
              variant="ghost"
              className="col-span-2"
              aria-pressed={!muted}
              onClick={() => {
                setMuted(!muted)
                setMutedState(!muted)
              }}
            >
              Sons: {muted ? 'desligados' : 'ligados'}
            </Button>
            <Button variant="ghost" onClick={onManageCards}>
              Cartelas
            </Button>
            <Button variant="ghost" className="col-span-2" onClick={onChangeGame}>
              Trocar de partida
            </Button>
            <Button variant="secondary" onClick={() => setPanel('newRound')}>
              Nova rodada
              <Icon name="arrowRight" className="size-5" />
            </Button>
          </div>
        </Sheet>
      )}

      {panel === 'newRound' && (
        <RoundPicker
          index={round.index + 1}
          warning={winners.length === 0 && round.drawn.length > 0 ? `Ninguém bateu na rodada ${round.index} ainda. Os números sorteados dela serão zerados.` : undefined}
          onPick={startRound}
          onCancel={closePanel}
        />
      )}
    </div>
  )
}

function CardSlide({ card, drawn, last, won, ref }: { card: BingoCard; drawn: Set<number>; last?: number; won: boolean; ref: (el: HTMLElement | null) => void }) {
  const p = progress(card, [...drawn])
  return (
    <article ref={ref} aria-label={card.name} className={`w-full shrink-0 snap-center rounded-3xl bg-white p-3 shadow-sm ring-2 ${won ? 'ring-verde' : 'ring-roxo/10'}`}>
      <CardGrid card={card} drawn={drawn} last={last} />
      <div className="mt-3 flex items-center gap-3">
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-roxo/10">
          <div className={`h-full rounded-full transition-all ${won ? 'bg-verde' : 'bg-laranja'}`} style={{ width: `${p.total ? (p.marked / p.total) * 100 : 0}%` }} />
        </div>
        <span className={`text-sm font-bold ${won ? 'text-verde' : 'text-roxo'}`}>{won ? (
          <span className="flex items-center gap-1">
            <Icon name="trophy" className="size-4" />
            Bateu!
          </span>
        ) : (
          `${p.marked}/${p.total}`
        )}</span>
      </div>
    </article>
  )
}

function NavButton({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl font-semibold text-roxo active:bg-roxo/10">
      <Icon name={icon} className="size-7" />
      {label}
    </button>
  )
}

function NumberSheet({ onConfirm, onClose }: { onConfirm: (n: number) => void; onClose: () => void }) {
  const [entry, setEntry] = useState('')
  const n = Number(entry)
  const valid = Number.isInteger(n) && n >= 1 && n <= 99

  return (
    <Sheet title="Número sorteado" onClose={onClose}>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) onConfirm(n)
        }}
      >
        <input
          autoFocus
          inputMode="numeric"
          enterKeyHint="done"
          autoComplete="off"
          aria-label="Número sorteado"
          placeholder="––"
          value={entry}
          onChange={(e) => setEntry(e.target.value.replace(/\D/g, '').slice(0, 2))}
          className="min-w-0 flex-1 rounded-2xl bg-white py-2 text-center text-5xl font-bold tabular-nums ring-2 ring-roxo/20 outline-none placeholder:text-roxo/30 focus:ring-roxo"
        />
        <button type="submit" disabled={!valid} className="w-24 rounded-2xl bg-verde text-xl font-bold text-white disabled:opacity-40">
          OK
        </button>
      </form>
    </Sheet>
  )
}
