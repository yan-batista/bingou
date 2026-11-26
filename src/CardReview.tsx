import { useEffect, useState } from 'react'
import { emptyGrid, type Grid } from './engine'
import { recognizeCard } from './ocr'
import { Button } from './ui'
import { Crop } from './Crop'

export function CardReview({ image, onSave, onCancel }: { image: File | null; onSave: (g: Grid) => void; onCancel: () => void }) {
  const [cropped, setCropped] = useState<Blob | null>(null)
  if (image && !cropped) return <Crop image={image} onDone={setCropped} onCancel={onCancel} />
  return <Review image={cropped} onSave={onSave} onCancel={onCancel} />
}

function Review({ image, onSave, onCancel }: { image: Blob | null; onSave: (g: Grid) => void; onCancel: () => void }) {
  const [grid, setGrid] = useState<Grid>(() => (image ? [] : emptyGrid(5, 5)))
  const [unsure, setUnsure] = useState<string[]>([])
  const [progress, setProgress] = useState(image ? 0 : 1)
  const [error, setError] = useState('')
  const [url, setUrl] = useState('')

  useEffect(() => {
    if (!image) return
    const u = URL.createObjectURL(image)
    // oxlint-disable-next-line react/set-state-in-effect -- object URL is an external resource that must be revoked on cleanup
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [image])

  useEffect(() => {
    if (!image) return
    let alive = true
    recognizeCard(image, (p) => alive && setProgress(p))
      .then(({ grid: g, unsure: u }) => {
        if (!alive) return
        setGrid(g.length ? g : emptyGrid(5, 5))
        setUnsure(u)
        if (!g.length) setError('Não conseguimos ler os números. Digite-os abaixo.')
      })
      .catch(() => alive && (setGrid(emptyGrid(5, 5)), setError('Falha no reconhecimento. Digite os números abaixo.')))
      .finally(() => alive && setProgress(1))
    return () => {
      alive = false
    }
  }, [image])

  const loading = progress < 1
  const rows = grid.length
  const cols = grid[0]?.length ?? 0
  const set = (r: number, c: number, text: string) => {
    const n = text === '' ? null : Number(text.replace(/\D/g, '').slice(0, 2)) || null
    setGrid(grid.map((row, i) => (i === r ? row.map((v, j) => (j === c ? n : v)) : row)))
    setUnsure(unsure.filter((k) => k !== `${r},${c}`))
  }
  const resize = (dr: number, dc: number) => {
    const nr = Math.max(1, rows + dr)
    const nc = Math.max(1, cols + dc)
    setUnsure(unsure.filter((k) => Number(k.split(',')[0]) < nr && Number(k.split(',')[1]) < nc))
    setGrid(Array.from({ length: nr }, (_, r) => Array.from({ length: nc }, (_, c) => grid[r]?.[c] ?? null)))
  }
  const values = grid.flat().filter((v) => v !== null)
  const duplicates = new Set(values.filter((v, i) => values.indexOf(v) !== i))

  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-display text-3xl">Confira sua cartela</h2>
      {url && <img src={url} alt="Foto da cartela" className="sleeve max-h-56 w-full rounded-md object-contain" />}

      {loading ? (
        <div role="status" className="sleeve rounded-md p-5 text-center">
          <p className="text-lg font-bold">Lendo os números…</p>
          <div className="mt-3 h-4 overflow-hidden rounded-full border-2 border-tinta">
            <div className="h-full bg-mata transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        </div>
      ) : (
        <>
          {error && <p className="sleeve rounded-md p-3 font-semibold">{error}</p>}
          <p className="text-lg font-medium">
            Toque em um número para corrigir. Deixe vazio para o espaço livre (★).
          </p>
          <div className="sleeve grid gap-1 rounded-md p-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {grid.map((row, r) =>
              row.map((v, c) => (
                <input
                  key={`${r}-${c}`}
                  inputMode="numeric"
                  aria-label={`Linha ${r + 1}, coluna ${c + 1}`}
                  value={v ?? ''}
                  placeholder="★"
                  onChange={(e) => set(r, c, e.target.value)}
                  className={`aspect-square w-full min-w-0 text-center text-xl font-extrabold placeholder:text-gema ${
                    v !== null && (duplicates.has(v) || unsure.includes(`${r},${c}`))
                      ? 'border-4 border-dashed border-urucum bg-gema/45'
                      : v === null
                        ? 'border-2 border-tinta bg-mata'
                        : 'border-2 border-tinta bg-creme'
                  }`}
                />
              )),
            )}
          </div>
          {(duplicates.size > 0 || unsure.length > 0) && (
            <p className="sleeve rounded-md p-3 font-semibold">Confira os números com borda vermelha tracejada: {unsure.length > 0 ? 'leitura incerta' : ''}{unsure.length > 0 && duplicates.size > 0 ? ' ou ' : ''}{duplicates.size > 0 ? 'repetidos' : ''}.</p>
          )}
          <div className="grid grid-cols-2 gap-3 pb-1 text-sm">
            <Button variant="ghost" className="text-base" onClick={() => resize(1, 0)}>+ Linha</Button>
            <Button variant="ghost" className="text-base" onClick={() => resize(0, 1)}>+ Coluna</Button>
            <Button variant="ghost" className="text-base" onClick={() => resize(-1, 0)} disabled={rows <= 1}>− Linha</Button>
            <Button variant="ghost" className="text-base" onClick={() => resize(0, -1)} disabled={cols <= 1}>− Coluna</Button>
          </div>
        </>
      )}

      <div className="flex gap-3 pb-1">
        <Button variant="ghost" className="flex-1" onClick={onCancel}>Cancelar</Button>
        <Button className="flex-1" disabled={loading || values.length === 0} onClick={() => onSave(grid)}>
          Salvar cartela
        </Button>
      </div>
    </div>
  )
}
