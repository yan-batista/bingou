import { useCallback, useRef, useState } from 'react'
import { cardsWith, drawNumber, newRound, progress, RULE_LABELS, setRule, undoNumber, winningCards, type BingoCard, type Game, type WinRule } from './engine'
import { isMuted, play, setMuted } from './sound'
import { Button, CardGrid, Confetti, Disc, Pin, RoundPicker, RuleOptions, Sheet, SyncStatus, Toast, type ToastData } from './ui'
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

      <header className="flex items-center gap-4 px-4 pt-4">
        <Disc key={last ?? 'none'} n={last} className={`w-32 ${last === undefined ? '' : 'animate-disc'}`} label={last === undefined ? 'Nenhum número sorteado' : `Último número: ${last}`} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[2rem] leading-tight text-balance">{RULE_LABELS[round.rule]}</h1>
          <p className="mt-1 text-lg font-bold">
            Rodada {round.index} · {round.drawn.length} {round.drawn.length === 1 ? 'sorteado' : 'sorteados'}
          </p>
        </div>
      </header>
      <SyncStatus className="px-4 pt-2 text-creme/80" />

      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <h2 className="font-display text-xl">
          {view === 'carousel' ? `${game.cards[current]?.name ?? ''} · ${current + 1} de ${game.cards.length}` : `Todas as cartelas (${game.cards.length})`}
        </h2>
        <button
          type="button"
          onClick={() => (view === 'grid' ? goTo(current) : setView('grid'))}
          className="sleeve flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 font-bold"
        >
          <Icon name={view === 'grid' ? 'carousel' : 'grid'} className="size-5" />
          {view === 'grid' ? 'Ver uma a uma' : 'Ver todas'}
        </button>
      </div>

      <div className="flex-1 pb-32">
        {view === 'carousel' ? (
          <>
            <div
              className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 py-4"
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
                  <span key={c.id} className={`h-2 rounded-full transition-all ${i === current ? 'w-6 bg-gema' : winners.includes(c) ? 'w-2 bg-gema' : 'w-2 bg-creme/40'}`} />
                ))}
              </div>
            )}
          </>
        ) : (
          <ul className="grid grid-cols-2 gap-4 p-4">
            {game.cards.map((card, i) => {
              const p = progress(card, round.drawn)
              const pct = p.total ? Math.round((p.marked / p.total) * 100) : 0
              const won = winners.includes(card)
              return (
                <li key={card.id}>
                  <button type="button" onClick={() => goTo(i)} className={`sleeve w-full rounded-md p-2.5 text-left ${won ? 'shadow-[0_0_0_5px_var(--color-gema)]' : 'shadow-capa'}`}>
                    <div className="mb-1.5 flex items-center justify-between gap-1">
                      <span className="truncate font-display">{card.name}</span>
                      <span className={`shrink-0 text-sm font-extrabold ${won ? 'rounded-full bg-gema px-1.5' : ''}`}>{won ? (
                          <span className="flex items-center gap-1">
                            <Icon name="trophy" className="size-4" />
                            Bateu!
                          </span>
                        ) : (
                          `${pct}%`
                        )}</span>
                    </div>
                    <CardGrid card={card} drawn={drawn} compact />
                    <div className="mt-2 h-3 overflow-hidden rounded-full border-2 border-tinta" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${card.name}: ${p.marked} de ${p.total}`}>
                      <div className={`h-full ${won ? 'bg-gema' : 'bg-mata'}`} style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1 text-sm font-semibold">
                      {p.marked} de {p.total} marcados
                    </p>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <nav aria-label="Ações do jogo" className="fixed inset-x-0 bottom-0 z-20 border-t-3 border-tinta bg-creme pb-[env(safe-area-inset-bottom)] text-tinta">
        <div className="mx-auto grid max-w-lg grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-3">
          <NavButton icon="history" label="Histórico" onClick={() => setPanel('history')} />
          <Button className="min-h-16 px-6 font-display text-2xl! font-normal" onClick={() => setPanel('number')}>
            <Icon name="plus" className="size-6 stroke-[3.5]" />
            Número
          </Button>
          <NavButton icon="sliders" label="Regra" onClick={() => setPanel('config')} />
        </div>
      </nav>

      {panel === 'number' && <NumberSheet onConfirm={confirmNumber} onClose={closePanel} />}

      {panel === 'history' && (
        <Sheet title={`Histórico · Rodada ${round.index}`} onClose={closePanel}>
          <p className="mb-3 font-bold">
            {round.drawn.length} {round.drawn.length === 1 ? 'número sorteado' : 'números sorteados'}
          </p>
          {round.drawn.length ? (
            <ol className="flex max-h-60 flex-wrap gap-2.5 overflow-y-auto p-2" aria-label="Números, do mais recente">
              {[...round.drawn].reverse().map((n, i) => (
                <li key={n} className={`relative grid size-12 place-items-center rounded-full border-2 border-tinta text-lg font-extrabold ${i === 0 ? 'bg-gema' : ''}`}>
                  {n}
                  {cardsWith(game.cards, n).length > 0 && (
                    <>
                      <Pin className="-top-1.5 -right-1.5 size-5" />
                      <span className="sr-only">, nas suas cartelas</span>
                    </>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <p className="font-medium">Nenhum número ainda.</p>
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
          <div className="mt-5 grid grid-cols-2 gap-3 pb-1">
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
            <Button variant="ghost" className="col-span-2" onClick={onManageCards}>
              Cartelas
            </Button>
            <Button variant="ghost" className="col-span-2" onClick={onChangeGame}>
              Trocar de partida
            </Button>
            <Button variant="secondary" className="col-span-2" onClick={() => setPanel('newRound')}>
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
    <article ref={ref} aria-label={card.name} className={`sleeve w-full shrink-0 snap-center rounded-md p-3 ${won ? 'shadow-[0_0_0_6px_var(--color-gema)]' : ''}`}>
      <CardGrid card={card} drawn={drawn} last={last} />
      <div className="mt-3 flex items-center gap-3">
        <div className="h-3.5 flex-1 overflow-hidden rounded-full border-2 border-tinta">
          <div className={`h-full transition-all ${won ? 'bg-gema' : 'bg-mata'}`} style={{ width: `${p.total ? (p.marked / p.total) * 100 : 0}%` }} />
        </div>
        <span className={`text-base font-extrabold ${won ? 'rounded-full bg-gema px-2' : ''}`}>{won ? (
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
    <button type="button" onClick={onClick} className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-md font-bold active:bg-gema/40">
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
          className="min-w-0 flex-1 rounded-md border-3 border-tinta bg-creme py-2 text-center text-6xl font-extrabold placeholder:text-tinta/55"
        />
        <button type="submit" disabled={!valid} className="w-24 rounded-md border-3 border-tinta bg-gema font-display text-2xl disabled:opacity-45">
          OK
        </button>
      </form>
    </Sheet>
  )
}
