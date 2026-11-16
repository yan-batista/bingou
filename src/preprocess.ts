// Binarização + remoção das linhas da grade. Sem isso o Tesseract junta a linha inteira da cartela numa só "palavra".

/** Pixel escuro quando bem mais escuro que a média da vizinhança (resiste a sombra e luz desigual). */
export function adaptiveThreshold(lum: Float32Array, w: number, h: number, radius: number): Uint8Array {
  const integral = new Float64Array((w + 1) * (h + 1))
  for (let y = 0; y < h; y++) {
    let rowSum = 0
    for (let x = 0; x < w; x++) {
      rowSum += lum[y * w + x]
      integral[(y + 1) * (w + 1) + x + 1] = integral[y * (w + 1) + x + 1] + rowSum
    }
  }
  const out = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - radius)
    const y1 = Math.min(h, y + radius + 1)
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - radius)
      const x1 = Math.min(w, x + radius + 1)
      const sum = integral[y1 * (w + 1) + x1] - integral[y0 * (w + 1) + x1] - integral[y1 * (w + 1) + x0] + integral[y0 * (w + 1) + x0]
      const mean = sum / ((x1 - x0) * (y1 - y0))
      out[y * w + x] = lum[y * w + x] < mean * 0.85 ? 1 : 0
    }
  }
  return out
}

/**
 * Apaga traços escuros horizontais/verticais mais longos que minRun (bordas da grade); dígitos são curtos e ficam.
 * Também devolve quanto traço foi apagado em cada linha (rowInk) e coluna (colInk): os picos são as linhas da grade.
 */
export function removeLines(dark: Uint8Array, w: number, h: number, minRun: number) {
  const clean = dark.slice()
  const rowInk = new Array<number>(h).fill(0)
  const colInk = new Array<number>(w).fill(0)
  const scan = (len: number, lines: number, ink: number[], at: (line: number, i: number) => number) => {
    for (let line = 0; line < lines; line++) {
      let start = -1
      for (let i = 0; i <= len; i++) {
        const on = i < len && dark[at(line, i)] === 1
        if (on && start < 0) start = i
        if (!on && start >= 0) {
          if (i - start >= minRun) {
            for (let j = start; j < i; j++) clean[at(line, j)] = 0
            ink[line] += i - start
          }
          start = -1
        }
      }
    }
  }
  scan(w, h, rowInk, (y, x) => y * w + x)
  scan(h, w, colInk, (x, y) => y * w + x)
  return { clean, rowInk, colInk }
}

export type Span = [start: number, end: number]

/** Faixas entre as linhas da grade com tamanho de célula. Vazio quando a cartela não tem linhas. */
export function findCells(ink: number[]): Span[] {
  const max = Math.max(0, ...ink)
  if (max === 0) return []
  const lines: Span[] = []
  ink.forEach((v, i) => {
    if (v < max * 0.3) return
    const last = lines.at(-1)
    if (last && i - last[1] <= 2) last[1] = i
    else lines.push([i, i])
  })
  const gaps: Span[] = lines.slice(1).map((l, i) => [lines[i][1] + 1, l[0] - 1])
  const len = ([a, b]: Span) => b - a + 1
  const biggest = Math.max(0, ...gaps.map(len))
  const sizes = gaps.map(len).filter((n) => n >= biggest * 0.5).sort((a, b) => a - b)
  const cell = sizes[Math.floor(sizes.length / 2)]
  return gaps.filter((g) => len(g) >= cell * 0.6 && len(g) <= cell * 1.4)
}

const MAX_SIDE = 1600

/** Imagem limpa (com margem) + células detectadas pelas linhas da grade, já em coordenadas da imagem com margem. */
export async function preprocess(image: Blob): Promise<{ canvas: HTMLCanvasElement; rows: Span[]; cols: Span[] }> {
  const bmp = await createImageBitmap(image) // já aplica a orientação EXIF
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * scale)
  const h = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close()

  const img = ctx.getImageData(0, 0, w, h)
  const lum = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) lum[i] = 0.299 * img.data[i * 4] + 0.587 * img.data[i * 4 + 1] + 0.114 * img.data[i * 4 + 2]

  const side = Math.min(w, h)
  const { clean: dark, rowInk, colInk } = removeLines(adaptiveThreshold(lum, w, h, Math.round(side / 40)), w, h, Math.round(side / 8))
  for (let i = 0; i < w * h; i++) {
    const v = dark[i] ? 0 : 255
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)

  // Margem branca: o Tesseract perde dígitos encostados na borda da imagem.
  const pad = Math.round(side / 10)
  const padded = document.createElement('canvas')
  padded.width = w + pad * 2
  padded.height = h + pad * 2
  const pctx = padded.getContext('2d')!
  pctx.fillStyle = '#fff'
  pctx.fillRect(0, 0, padded.width, padded.height)
  pctx.drawImage(canvas, pad, pad)
  const shift = ([a, b]: Span): Span => [a + pad, b + pad]
  return { canvas: padded, rows: findCells(rowInk).map(shift), cols: findCells(colInk).map(shift) }
}
