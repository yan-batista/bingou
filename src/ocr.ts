import { createWorker, OEM, PSM, type Worker } from 'tesseract.js'
// Servidos pelo próprio app (e não pela CDN padrão) para o Service Worker guardá-los.
// Um núcleo só, com SIMD: todo navegador que o build do Vite atende tem suporte.
import corePath from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url'
import workerPath from 'tesseract.js/dist/worker.min.js?url'
import { boxesToGrid, outOfRange, type Grid, type NumberBox } from './engine'
import { preprocess, type Span } from './preprocess'

// shortcut: aceita 1–99; cobre bingo de 75 e 90 bolas.
const toNumber = (text: string) => {
  const n = Number(text.trim())
  return Number.isInteger(n) && n >= 1 && n <= 99 ? n : null
}

type Progress = (p: number) => void
type Cell = { value: number | null; sure: boolean }
/** `unsure`: chaves "linha,coluna" lidas com baixa confiança, para o usuário conferir. */
export type CardReading = { grid: Grid; unsure: string[] }

const toReading = (cells: Cell[][]): CardReading => {
  const grid = cells.map((row) => row.map((c) => c.value))
  const low = cells.flatMap((row, r) => row.flatMap((c, col) => (c.value !== null && !c.sure ? [`${r},${col}`] : [])))
  return { grid, unsure: [...new Set([...low, ...outOfRange(grid)])] }
}

export async function recognizeCard(image: Blob, onProgress: Progress): Promise<CardReading> {
  // langPath = public/tesseract/ (eng.traineddata.gz de @tesseract.js-data/eng, 4.0.0_best_int).
  const worker = await createWorker('eng', OEM.LSTM_ONLY, { workerPath, corePath, langPath: '/tesseract', workerBlobURL: false })
  try {
    const { canvas, rows, cols } = await preprocess(image)
    // Cartela com grade: lê célula por célula. No modo de texto corrido, números colados viram uma "palavra" só.
    if (rows.length >= 2 && cols.length >= 2) {
      const cells = trimEmptyEdges(await readCells(worker, canvas, rows, cols, onProgress), (c) => c.value === null, 0.5) // 0.5: rodapé lido como 1 dígito também sai
      if (cells.flat().filter((c) => c.value !== null).length >= (rows.length * cols.length) / 2) return toReading(cells)
    }
    return toReading(await readSparse(worker, canvas, onProgress))
  } finally {
    await worker.terminate()
  }
}

/** Lê cada célula isoladamente; células já conhecidas em `known` são mantidas. */
async function readCells(worker: Worker, canvas: HTMLCanvasElement, rows: Span[], cols: Span[], onProgress: Progress, known?: Grid): Promise<Cell[][]> {
  // SINGLE_BLOCK lê com mais confiança que SINGLE_WORD e devolve vazio para "FREE" e para o cabeçalho BINGO.
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, tessedit_char_whitelist: '0123456789' })
  const grid: Cell[][] = []
  let done = 0
  for (const [r, [top, bottom]] of rows.entries()) {
    const row: Cell[] = []
    for (const [c, [left, right]] of cols.entries()) {
      onProgress(done++ / (rows.length * cols.length))
      const prev = known?.[r][c] ?? null
      if (prev !== null) {
        row.push({ value: prev, sure: true })
        continue
      }
      // Recua da borda para não pegar a moldura, mas dígitos grandes encostam nela: tenta vários recuos e fica com o mais confiante.
      let data = { text: '', confidence: -1 }
      for (const f of [0.03, 0.06, 0.1]) {
        const ix = (right - left) * f
        const iy = (bottom - top) * f
        const rectangle = { left: Math.round(left + ix), top: Math.round(top + iy), width: Math.round(right - left - 2 * ix), height: Math.round(bottom - top - 2 * iy) }
        const r = (await worker.recognize(canvas, { rectangle })).data
        if (r.confidence > data.confidence) data = r
        if (data.confidence >= 85) break
      }
      // confiança ~0 é lixo (ex.: logo "FREE" lido como "4"): vira espaço livre.
      row.push({ value: data.confidence < 10 ? null : toNumber(data.text), sure: data.confidence >= 50 })
    }
    grid.push(row)
  }
  return grid
}

/** Tira linhas/colunas vazias das bordas (ex.: rodapé "222 Série" detectado como uma linha de células). */
/** `maxEmpty`: fração de células vazias tolerada numa linha/coluna da borda (padrão 1 = só descarta as totalmente vazias). */
export function trimEmptyEdges<T>(grid: T[][], isEmpty: (t: T) => boolean, maxEmpty = 1): T[][] {
  const empty = (cells: T[]) => cells.filter(isEmpty).length >= cells.length * maxEmpty
  let g = grid
  while (g.length && empty(g[0])) g = g.slice(1)
  while (g.length && empty(g[g.length - 1])) g = g.slice(0, -1)
  while (g[0]?.length && empty(g.map((r) => r[0]))) g = g.map((r) => r.slice(1))
  while (g[0]?.length && empty(g.map((r) => r[r.length - 1]))) g = g.map((r) => r.slice(0, -1))
  return g
}

/** Cartela sem grade: texto esparso agrupado por posição, depois releitura das células vazias. */
async function readSparse(worker: Worker, canvas: HTMLCanvasElement, onProgress: Progress): Promise<Cell[][]> {
  // Sem whitelist: com ela o Tesseract junta números vizinhos. Filtramos depois.
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, tessedit_char_whitelist: '' })
  const { data } = await worker.recognize(canvas, {}, { blocks: true })
  onProgress(0.5)
  const boxes: NumberBox[] = []
  for (const block of data.blocks ?? [])
    for (const para of block.paragraphs)
      for (const line of para.lines)
        for (const word of line.words) {
          const value = toNumber(word.text)
          if (value === null || word.confidence < 30) continue
          const { x0, y0, x1, y1 } = word.bbox
          boxes.push({ value, x: (x0 + x1) / 2, y: (y0 + y1) / 2, h: y1 - y0 })
        }
  const { grid, rows, cols } = boxesToGrid(boxes)
  if (rows.length < 2 || cols.length < 2) return grid.map((row) => row.map((value) => ({ value, sure: true })))
  // O modo esparso costuma perder números de um dígito: relê as vazias.
  const minGap = (c: number[]) => Math.min(...c.slice(1).map((v, i) => v - c[i]))
  const cw = minGap(cols) * 0.9
  const ch = minGap(rows) * 0.9
  const around = (center: number, size: number): Span => [center - size / 2, center + size / 2]
  return readCells(worker, canvas, rows.map((y) => around(y, ch)), cols.map((x) => around(x, cw)), (p) => onProgress(0.5 + p / 2), grid)
}
