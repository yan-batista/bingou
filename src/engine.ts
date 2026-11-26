export type WinRule = 'ROW_OR_COLUMN' | 'DIAGONAL' | 'FOUR_CORNERS' | 'FULL_CARD'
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
  DIAGONAL: 'Diagonal',
  FOUR_CORNERS: 'Quatro cantos',
  FULL_CARD: 'Cartela cheia',
}

const isMarked = (value: number | null, drawn: Set<number>) => value === null || drawn.has(value)

export const WIN_RULES: Record<WinRule, (grid: Grid, drawn: Set<number>) => boolean> = {
  ROW_OR_COLUMN: (grid, drawn) =>
    grid.some((row) => row.every((v) => isMarked(v, drawn))) ||
    (grid[0] ?? []).some((_, c) => grid.every((row) => isMarked(row[c], drawn))),
  // Diagonal só existe em cartela quadrada.
  DIAGONAL: (grid, drawn) =>
    grid.length > 1 &&
    grid.every((row) => row.length === grid.length) &&
    [(i: number) => i, (i: number) => grid.length - 1 - i].some((col) => grid.every((row, i) => isMarked(row[col(i)], drawn))),
  FOUR_CORNERS: (grid, drawn) =>
    grid.length > 0 && [grid[0], grid[grid.length - 1]].every((row) => isMarked(row[0], drawn) && isMarked(row[row.length - 1], drawn)),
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

/**
 * Chaves "linha,coluna" que fogem das faixas do bingo de 75 (B 1–15, I 16–30…), para o usuário conferir.
 * Só vale quando a cartela 5×5 segue o padrão (≥ 80% dos números na faixa); outros formatos não são marcados.
 */
export function outOfRange(grid: Grid): string[] {
  if (grid.length !== 5 || grid.some((row) => row.length !== 5)) return []
  const cells = grid.flatMap((row, r) => row.flatMap((v, c) => (v === null ? [] : [{ key: `${r},${c}`, ok: Math.ceil(v / 15) === c + 1 }])))
  const bad = cells.filter((c) => !c.ok)
  return bad.length <= cells.length * 0.2 ? bad.map((c) => c.key) : []
}
