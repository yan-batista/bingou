import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { newRound, type Game } from './engine'
import { GameScreen } from './GameScreen'
import { allEntries, purgeExpired, saveGame } from './storage'
import { sync } from './sync'
import { Button, CardGrid, Logo, RoundPicker, SyncStatus } from './ui'
import { Icon } from './icons'

// O OCR é pesado e só é usado no cadastro: fica fora do carregamento inicial (o Service Worker o guarda do mesmo jeito).
const CardReview = lazy(() => import('./CardReview').then((m) => ({ default: m.CardReview })))

type Screen = 'home' | 'games' | 'cards' | 'review' | 'game'

export default function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const [games, setGames] = useState<Game[] | null>(null) // null = carregando do IndexedDB
  const [saveFailed, setSaveFailed] = useState(false)
  const [cur, setCur] = useState(0)
  const [image, setImage] = useState<File | null>(null)
  const [picking, setPicking] = useState(false)

  useEffect(() => {
    purgeExpired()
      .then(allEntries)
      .then((entries) => setGames(entries.map((e) => e.game).sort((a, b) => a.createdAt - b.createdAt)))
      .catch(() => (setGames([]), setSaveFailed(true)))
    // Sem depender de background sync: envia ao abrir, ao reconectar e ao voltar para o app.
    // O app pode ficar dias em segundo plano: se algo expirou ao voltar, recarrega a tela já sem a partida.
    const onVisible = () => document.visibilityState === 'visible' && void purgeExpired().then((n) => (n ? location.reload() : sync()))
    window.addEventListener('online', sync)
    document.addEventListener('visibilitychange', onVisible)
    void sync()
    return () => {
      window.removeEventListener('online', sync)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  if (!games) return null

  const game: Game = games[cur] ?? { id: '', createdAt: 0, cards: [], rounds: [] }
  const persist = (g: Game) => void saveGame(g).then(() => (setSaveFailed(false), sync()), () => setSaveFailed(true))
  const setGame = (g: Game) => (setGames(games.map((x, i) => (i === cur ? g : x))), persist(g))
  const newGame = () => {
    const g: Game = { id: crypto.randomUUID(), createdAt: Date.now(), cards: [], rounds: [] }
    setGames([...games, g])
    persist(g)
    setCur(games.length)
    setScreen('cards')
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col p-4">
      {saveFailed && (
        <p role="alert" className="mb-2 rounded-xl bg-red-100 p-3 font-semibold text-red-800">
          Não foi possível salvar neste aparelho. Não feche nem atualize a página.
        </p>
      )}
      {screen === 'home' && <Home onStart={() => setScreen('games')} />}
      {screen === 'games' && (
        <Games
          games={games}
          onPick={(i) => (setCur(i), setScreen(games[i].rounds.length ? 'game' : 'cards'))}
          onNew={newGame}
          onBack={() => setScreen('home')}
        />
      )}
      {screen === 'cards' && (
        <Cards
          game={game}
          onRemove={(id) => setGame({ ...game, cards: game.cards.filter((c) => c.id !== id) })}
          onAdd={(file) => (setImage(file), setScreen('review'))}
          onBack={() => setScreen(game.rounds.length ? 'game' : 'games')}
          onPlay={() => (game.rounds.length ? setScreen('game') : setPicking(true))}
        />
      )}
      {picking && (
        <RoundPicker
          index={1}
          onCancel={() => setPicking(false)}
          onPick={(rule) => {
            setGame(newRound(game, rule))
            setPicking(false)
            setScreen('game')
          }}
        />
      )}
      {screen === 'review' && (
        <Suspense fallback={<p role="status">Carregando…</p>}>
          <CardReview
            key={image ? image.name + image.lastModified : 'manual'}
            image={image}
            onCancel={() => (setImage(null), setScreen('cards'))}
            onSave={(numbers) => {
              setImage(null)
              setGame({ ...game, cards: [...game.cards, { id: crypto.randomUUID(), name: nextCardName(game), numbers }] })
              setScreen('cards')
            }}
          />
        </Suspense>
      )}
      {screen === 'game' && <GameScreen game={game} setGame={setGame} onManageCards={() => setScreen('cards')} onChangeGame={() => setScreen('games')} />}
    </main>
  )
}

const nextCardName = (game: Game) => {
  const used = new Set(game.cards.map((c) => c.name))
  let i = 1
  while (used.has(`Cartela ${i}`)) i++
  return `Cartela ${i}`
}

function Ball({ n, className }: { n: number; className: string }) {
  return (
    <span aria-hidden className={`absolute grid place-items-center rounded-full font-bold shadow-lg ${className}`}>
      <span className="grid size-3/5 place-items-center rounded-full bg-white text-roxo">{n}</span>
    </span>
  )
}

function Home({ onStart }: { onStart: () => void }) {
  const [help, setHelp] = useState(false)
  return (
    <div className="-m-4 flex min-h-dvh flex-col overflow-hidden bg-roxo p-6 text-white">
      <div className="relative mx-auto my-6 aspect-square w-full max-w-72">
        <div className="absolute inset-8 rotate-[-6deg] rounded-3xl bg-white p-3 shadow-2xl">
          <div className="grid h-full grid-cols-5 gap-1">
            {[7, 22, 41, 53, 68, 3, 19, null, 49, 71, 12, 28, 35, 60, 64].map((n, i) => (
              <span key={i} className={`grid place-items-center rounded-md text-sm font-bold ${n === null ? 'bg-amarelo text-roxo' : [1, 6, 12].includes(i) ? 'bg-verde text-white' : 'bg-roxo/10 text-roxo'}`}>
                {n ?? <Icon name="star" className="size-4" />}
              </span>
            ))}
          </div>
        </div>
        <Ball n={42} className="top-0 right-2 size-20 bg-amarelo text-2xl" />
        <Ball n={7} className="bottom-2 left-0 size-16 bg-laranja text-xl" />
        <Ball n={88} className="right-0 bottom-10 size-12 bg-verde text-base" />
      </div>
      <Logo className="justify-center text-7xl" />
      <p className="mt-2 text-center text-2xl font-medium text-amarelo">Você joga. A gente confere!</p>
      <div className="mt-auto flex flex-col gap-3 pt-8">
        <Button className="text-xl" onClick={onStart}>
          Começar a jogar
        </Button>
        <Button variant="ghost" onClick={() => setHelp(!help)} aria-expanded={help}>
          Como funciona?
        </Button>
        {help && (
          <ol className="list-decimal space-y-1 rounded-2xl bg-white/10 p-4 pl-9 text-lg">
            <li>Fotografe suas cartelas e confira os números.</li>
            <li>A cada rodada, escolha como se ganha: linha ou coluna, diagonal, quatro cantos ou cartela cheia.</li>
            <li>Digite cada número sorteado — a gente marca tudo.</li>
            <li>Quando uma cartela bater, avisamos: BINGOU!</li>
          </ol>
        )}
      </div>
    </div>
  )
}

function Games({ games, onPick, onNew, onBack }: { games: Game[]; onPick: (i: number) => void; onNew: () => void; onBack: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl font-bold">Suas partidas</h2>
      <SyncStatus className="text-roxo-escuro/70" />
      {games.length === 0 && <p className="rounded-2xl border-2 border-dashed border-roxo/20 p-6 text-center text-lg text-roxo-escuro/70">Nenhuma partida ainda.</p>}
      <ul className="flex flex-col gap-3">
        {games.map((g, i) => (
          <li key={g.id}>
            <button type="button" className="w-full rounded-2xl bg-white p-4 text-left ring-1 ring-roxo/10" onClick={() => onPick(i)}>
              <span className="block font-bold">Partida {i + 1}</span>
              <span className="text-roxo-escuro/70">{g.cards.length} cartela(s) · {g.rounds.length} rodada(s)</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2 pt-2">
        <Button variant="ghost" className="flex-1" onClick={onBack}>Voltar</Button>
        <Button className="flex-1" onClick={onNew}>Nova partida</Button>
      </div>
    </div>
  )
}

function Cards({ game, onRemove, onAdd, onBack, onPlay }: { game: Game; onRemove: (id: string) => void; onAdd: (f: File | null) => void; onBack: () => void; onPlay: () => void }) {
  const camera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file?.type.startsWith('image/')) onAdd(file)
  }
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl font-bold">Suas cartelas</h2>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={pick} />
      <input ref={gallery} type="file" accept="image/*" hidden onChange={pick} />
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" className="flex-col gap-1 py-3 whitespace-nowrap" onClick={() => camera.current?.click()}>
          <Icon name="camera" />
          Tirar foto
        </Button>
        <Button variant="secondary" className="flex-col gap-1 py-3 whitespace-nowrap" onClick={() => gallery.current?.click()}>
          <Icon name="image" />
          Escolher imagem
        </Button>
      </div>
      <button type="button" className="flex min-h-10 items-center justify-center gap-2 font-semibold text-roxo underline" onClick={() => onAdd(null)}>
        <Icon name="pencil" className="size-5" />
        Digitar números manualmente
      </button>

      {game.cards.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-roxo/20 p-6 text-center text-lg text-roxo-escuro/70">Nenhuma cartela ainda. Adicione a primeira!</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {game.cards.map((card) => (
            <li key={card.id} className="rounded-2xl bg-white p-3 ring-1 ring-roxo/10">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-bold">{card.name}</span>
                <button type="button" className="flex min-h-10 items-center gap-1.5 px-2 font-semibold text-red-700" onClick={() => window.confirm(`Remover ${card.name}?`) && onRemove(card.id)}>
                  <Icon name="trash" className="size-5" />
                  Remover
                </button>
              </div>
              <CardGrid card={card} />
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2 pt-2">
        <Button variant="ghost" className="flex-1" onClick={onBack}>Voltar</Button>
        <Button className="flex-1" disabled={game.cards.length === 0} onClick={onPlay}>
          {game.rounds.length ? 'Voltar ao jogo' : 'Iniciar partida'}
        </Button>
      </div>
    </div>
  )
}
