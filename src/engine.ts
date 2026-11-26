export type WinRule = 'ROW_OR_COLUMN' | 'FULL_CARD'
export type Grid = (number | null)[][] // null = espaço livre

export interface BingoCard {
  id: string
  name: string
  numbers: Grid
}

export interface Round {
  index: number // 1, 2, 3...
  rule: WinRule
  drawn: number[] // em ordem de sorteio
}

export interface Game {
  id: string
  createdAt: number
  cards: BingoCard[]
  rounds: Round[] // a última é a rodada atual
}

export const RULE_LABELS: Record<WinRule, string> = {
  ROW_OR_COLUMN: 'Linha ou coluna',
  FULL_CARD: 'Cartela cheia',
}

const isMarked = (value: number | null, drawn: Set<number>) => value === null || drawn.has(value)

export const WIN_RULES: Record<WinRule, (grid: Grid, drawn: Set<number>) => boolean> = {
  ROW_OR_COLUMN: (grid, drawn) =>
    grid.some((row) => row.every((v) => isMarked(v, drawn))) ||
    (grid[0] ?? []).some((_, c) => grid.every((row) => isMarked(row[c], drawn))),
  FULL_CARD: (grid, drawn) => grid.every((row) => row.every((v) => isMarked(v, drawn))),
}

export function winningCards(cards: BingoCard[], round: Round): BingoCard[] {
  const drawn = new Set(round.drawn)
  return cards.filter((card) => WIN_RULES[round.rule](card.numbers, drawn))
}

export function cardsWith(cards: BingoCard[], n: number): BingoCard[] {
  return cards.filter((card) => card.numbers.some((row) => row.includes(n)))
}

export function progress(card: BingoCard, drawn: number[]) {
  const set = new Set(drawn)
  const values = card.numbers.flat().filter((v): v is number => v !== null)
  return { marked: values.filter((v) => set.has(v)).length, total: values.length }
}

// O número de rodadas não é conhecido de antemão: cada rodada começa com a regra escolhida na hora.
export function newRound(game: Game, rule: WinRule): Game {
  return { ...game, rounds: [...game.rounds, { index: game.rounds.length + 1, rule, drawn: [] }] }
}

function updateCurrent(game: Game, fn: (r: Round) => Round): Game {
  return { ...game, rounds: game.rounds.map((r, i) => (i === game.rounds.length - 1 ? fn(r) : r)) }
}

export const drawNumber = (game: Game, n: number): Game =>
  updateCurrent(game, (r) => (r.drawn.includes(n) ? r : { ...r, drawn: [...r.drawn, n] }))

export const undoNumber = (game: Game): Game => updateCurrent(game, (r) => ({ ...r, drawn: r.drawn.slice(0, -1) }))

export const setRule = (game: Game, rule: WinRule): Game => updateCurrent(game, (r) => ({ ...r, rule }))

// --- OCR → grade ---

export interface NumberBox {
  value: number
  x: number // centro
  y: number // centro
  h: number // altura do texto
}

function clusterCenters(values: number[], gap: number): number[] {
  const sorted = [...values].sort((a, b) => a - b)
  const groups: number[][] = []
  for (const v of sorted) {
    const last = groups.at(-1)
    if (last && v - last[last.length - 1] <= gap) last.push(v)
    else groups.push([v])
  }
  return groups.map((g) => g.reduce((a, b) => a + b, 0) / g.length)
}

const nearest = (centers: number[], v: number) =>
  centers.reduce((best, c, i) => (Math.abs(c - v) < Math.abs(centers[best] - v) ? i : best), 0)

// shortcut: agrupa por proximidade de centros; cartelas muito inclinadas saem erradas e o usuário corrige na revisão.
export function boxesToGrid(boxes: NumberBox[]): { grid: Grid; rows: number[]; cols: number[] } {
  if (boxes.length === 0) return { grid: [], rows: [], cols: [] }
  const hs = boxes.map((b) => b.h).sort((a, b) => a - b)
  const gap = hs[Math.floor(hs.length / 2)] * 0.8
  const rows = clusterCenters(
    boxes.map((b) => b.y),
    gap,
  )
  const cols = clusterCenters(
    boxes.map((b) => b.x),
    gap,
  )
  const grid: Grid = rows.map(() => cols.map(() => null))
  for (const b of boxes) {
    const r = nearest(rows, b.y)
    const c = nearest(cols, b.x)
    grid[r][c] ??= b.value
  }
  return { grid, rows, cols }
}

export function emptyGrid(rows: number, cols: number): Grid {
  return Array.from({ length: rows }, () => Array<number | null>(cols).fill(null))
}
