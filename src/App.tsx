import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { newRound, type Game } from './engine'
import { GameScreen } from './GameScreen'
import { allEntries, purgeExpired, saveGame } from './storage'
import { sync } from './sync'
import { Button, CardGrid, Disc, Logo, Pin, RoundPicker, SyncStatus } from './ui'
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
        <p role="alert" className="sleeve mb-2 rounded-md p-3 font-bold text-urucum">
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

function Home({ onStart }: { onStart: () => void }) {
  const [help, setHelp] = useState(false)
  return (
    <div className="-m-4 flex min-h-dvh flex-col overflow-hidden p-6">
      {/* o disco saindo da capa */}
      <div aria-hidden className="relative mx-auto mt-4 mb-8 aspect-square w-full max-w-80">
        <Disc n={42} className="animate-disc absolute top-0 right-0 w-[58%]" />
        <div className="sleeve absolute bottom-0 left-0 grid w-3/4 -rotate-3 grid-cols-4 gap-0 p-2.5 shadow-capa">
          {[7, 22, 41, 53, 3, 19, null, 49, 12, 28, 35, 60].map((n, i) => (
            <span key={i} className={`relative grid aspect-square place-items-center border border-tinta text-xl font-extrabold ${n === null ? 'bg-mata text-gema' : [1, 5, 9].includes(i) ? 'bg-gema' : ''}`}>
              {n ?? <Icon name="star" className="size-5" />}
              {[1, 5, 9].includes(i) && <Pin className="-top-1.5 -right-1.5 size-6" />}
            </span>
          ))}
        </div>
      </div>
      <Logo className="text-center text-[5.5rem] leading-none" />
      <p className="mt-3 text-center text-2xl font-bold text-balance">Você joga. A gente confere!</p>
      <div className="mt-auto flex flex-col gap-4 pt-8">
        <Button className="min-h-16 font-display text-2xl! font-normal" onClick={onStart}>
          Começar a jogar
        </Button>
        <Button variant="ghost" onClick={() => setHelp(!help)} aria-expanded={help}>
          Como funciona?
        </Button>
        {help && (
          <ol className="sleeve list-decimal space-y-1 rounded-md p-4 pl-9 text-lg font-medium">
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
      <h2 className="font-display text-4xl">Suas partidas</h2>
      <SyncStatus className="text-creme/80" />
      {games.length === 0 && <p className="rounded-md border-3 border-dashed border-creme/50 p-6 text-center text-lg">Nenhuma partida ainda.</p>}
      <ul className="flex flex-col gap-3">
        {games.map((g, i) => (
          <li key={g.id}>
            <button type="button" className="sleeve flex w-full items-center gap-4 rounded-md p-4 text-left shadow-capa active:translate-y-0.5" onClick={() => onPick(i)}>
              <Disc n={i + 1} className="w-16" />
              <span>
                <span className="block font-display text-2xl">Partida {i + 1}</span>
                <span className="font-semibold">{g.cards.length} cartela(s) · {g.rounds.length} rodada(s)</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-3 pt-3">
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
      <h2 className="font-display text-4xl">Suas cartelas</h2>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={pick} />
      <input ref={gallery} type="file" accept="image/*" hidden onChange={pick} />
      <div className="grid grid-cols-2 gap-3">
        <Button variant="ghost" className="flex-col gap-1 py-3 whitespace-nowrap" onClick={() => camera.current?.click()}>
          <Icon name="camera" />
          Tirar foto
        </Button>
        <Button variant="ghost" className="flex-col gap-1 py-3 whitespace-nowrap" onClick={() => gallery.current?.click()}>
          <Icon name="image" />
          Escolher imagem
        </Button>
      </div>
      <button type="button" className="flex min-h-10 items-center justify-center gap-2 font-bold underline decoration-2 underline-offset-4" onClick={() => onAdd(null)}>
        <Icon name="pencil" className="size-5" />
        Digitar números manualmente
      </button>

      {game.cards.length === 0 ? (
        <p className="rounded-md border-3 border-dashed border-creme/50 p-6 text-center text-lg">Nenhuma cartela ainda. Adicione a primeira!</p>
      ) : (
        <ul className="flex flex-col gap-5">
          {game.cards.map((card) => (
            <li key={card.id} className="sleeve rounded-md p-3 shadow-capa">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-display text-2xl">{card.name}</span>
                <button type="button" className="flex min-h-10 items-center gap-1.5 px-2 font-bold text-urucum" onClick={() => window.confirm(`Remover ${card.name}?`) && onRemove(card.id)}>
                  <Icon name="trash" className="size-5" />
                  Remover
                </button>
              </div>
              <CardGrid card={card} />
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-3 pt-3">
        <Button variant="ghost" className="flex-1" onClick={onBack}>Voltar</Button>
        <Button className="flex-1" disabled={game.cards.length === 0} onClick={onPlay}>
          {game.rounds.length ? 'Voltar ao jogo' : 'Iniciar partida'}
        </Button>
      </div>
    </div>
  )
}
