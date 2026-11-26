import { describe, expect, it } from 'vitest'
import { boxesToGrid, drawNumber, newRound, outOfRange, setRule, undoNumber, WIN_RULES, winningCards, type Game, type Grid, type WinRule } from './engine'

const grid: Grid = [
  [1, 16, 31],
  [2, null, 32],
  [3, 18, 33],
]
const card = { id: 'c1', name: 'Cartela 1', numbers: grid }
const start = (rule: WinRule = 'ROW_OR_COLUMN'): Game => newRound({ id: 'g1', createdAt: 0, cards: [card], rounds: [] }, rule)
const draw = (g: Game, ns: number[]) => ns.reduce(drawNumber, g)

describe('regras de vitória', () => {
  it('linha ou coluna: linha completa com espaço livre', () => {
    const g = draw(start(), [2, 32])
    expect(winningCards(g.cards, g.rounds[0])).toHaveLength(1)
  })

  it('linha ou coluna: coluna completa', () => {
    const g = draw(start(), [31, 32, 33])
    expect(winningCards(g.cards, g.rounds[0])).toHaveLength(1)
  })

  it('cartela cheia exige todos os números', () => {
    let g = draw(start('FULL_CARD'), [1, 2, 3])
    expect(winningCards(g.cards, g.rounds[0])).toHaveLength(0)
    g = draw(g, [16, 18, 31, 32, 33])
    expect(winningCards(g.cards, g.rounds[0])).toHaveLength(1)
  })

  it('diagonal: as duas valem, e só em cartela quadrada', () => {
    for (const ns of [[1, 33], [31, 3]]) {
      const g = draw(start('DIAGONAL'), ns)
      expect(winningCards(g.cards, g.rounds[0])).toHaveLength(1)
    }
    expect(WIN_RULES.DIAGONAL([[1, 2, 3], [4, 5, 6]], new Set([1, 2, 3, 4, 5, 6]))).toBe(false)
  })

  it('quatro cantos', () => {
    let g = draw(start('FOUR_CORNERS'), [1, 31, 3])
    expect(winningCards(g.cards, g.rounds[0])).toHaveLength(0)
    g = draw(g, [33])
    expect(winningCards(g.cards, g.rounds[0])).toHaveLength(1)
  })

  it('trocar a regra reavalia na hora', () => {
    let g = draw(start('FULL_CARD'), [1, 2, 3])
    expect(winningCards(g.cards, g.rounds[0])).toHaveLength(0)
    g = setRule(g, 'ROW_OR_COLUMN')
    expect(winningCards(g.cards, g.rounds[0])).toHaveLength(1)
  })
})

describe('rodadas', () => {
  it('cada nova rodada usa a regra escolhida ao iniciá-la', () => {
    const g = newRound(start('ROW_OR_COLUMN'), 'FULL_CARD')
    expect(g.rounds.map((r) => [r.index, r.rule])).toEqual([
      [1, 'ROW_OR_COLUMN'],
      [2, 'FULL_CARD'],
    ])
  })

  it('números são por rodada, sem duplicar, e desfazer remove o último', () => {
    let g = draw(start(), [5, 5, 7])
    expect(g.rounds[0].drawn).toEqual([5, 7])
    g = undoNumber(g)
    expect(g.rounds[0].drawn).toEqual([5])
    g = newRound(g, 'ROW_OR_COLUMN')
    expect(g.rounds[1].drawn).toEqual([])
    expect(g.rounds[0].drawn).toEqual([5])
  })
})

describe('boxesToGrid', () => {
  it('monta a grade a partir das posições, com espaço livre', () => {
    const boxes = [
      { value: 1, x: 10, y: 10, h: 8 },
      { value: 16, x: 50, y: 11, h: 8 },
      { value: 2, x: 11, y: 50, h: 8 },
      { value: 32, x: 89, y: 49, h: 8 },
      { value: 31, x: 90, y: 9, h: 8 },
    ]
    expect(boxesToGrid(boxes).grid).toEqual([
      [1, 16, 31],
      [2, null, 32],
    ])
  })
})

describe('removeLines', () => {
  it('apaga traços longos e mantém os curtos', async () => {
    const { removeLines } = await import('./preprocess')
    const w = 10
    const h = 4
    const dark = new Uint8Array(w * h)
    dark.fill(1, 0, w) // linha horizontal inteira
    dark[2 * w + 3] = dark[3 * w + 3] = 1 // traço curto vertical (dígito)
    const { clean, rowInk } = removeLines(dark, w, h, 5)
    expect([...clean.slice(0, w)]).toEqual(Array(w).fill(0))
    expect(clean[2 * w + 3] + clean[3 * w + 3]).toBe(2)
    expect(rowInk).toEqual([10, 0, 0, 0])
  })
})

describe('findCells', () => {
  it('acha células entre linhas, ignorando faixas estreitas (cabeçalho, espaço entre caixas)', async () => {
    const { findCells } = await import('./preprocess')
    // perfil: linha em 0, cabeçalho estreito, linha dupla (caixas separadas) e duas células de ~20px
    const ink = Array<number>(70).fill(0)
    for (const i of [0, 8, 9, 30, 33, 34, 55]) ink[i] = 100
    expect(findCells(ink)).toEqual([
      [10, 29],
      [35, 54],
    ])
    expect(findCells(Array(10).fill(0))).toEqual([])
  })
})

describe('trimEmptyEdges', () => {
  it('remove linhas e colunas vazias só nas bordas', async () => {
    const { trimEmptyEdges } = await import('./ocr')
    expect(
      trimEmptyEdges([
        [null, null, null],
        [null, 1, 2],
        [null, null, 3],
        [null, null, null],
      ], (v) => v === null),
    ).toEqual([
      [1, 2],
      [null, 3],
    ])
  })
})

describe('outOfRange', () => {
  const card75: Grid = [1, 2, 3, 4, 5].map((n) => [n, n + 15, n + 30, n + 45, n + 60])

  it('marca o número fora da faixa da coluna', () => {
    const g = card75.map((row) => [...row])
    g[1][0] = 72
    expect(outOfRange(g)).toEqual(['1,0'])
  })

  it('não marca cartelas que não seguem o padrão de 75', () => {
    expect(outOfRange(card75.map((row) => [...row].reverse()))).toEqual([])
  })
})
