import { useRef, useState } from 'react'
import { Button } from './ui'

type Box = { x0: number; y0: number; x1: number; y1: number } // fractions of the image

export function Crop({ image, onDone, onCancel }: { image: File; onDone: (b: Blob) => void; onCancel: () => void }) {
  const [url] = useState(() => URL.createObjectURL(image))
  const img = useRef<HTMLImageElement>(null)
  const [box, setBox] = useState<Box | null>(null)
  const start = useRef<[number, number] | null>(null)

  const pos = (e: React.PointerEvent): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect()
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]
  }
  const down = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    start.current = pos(e)
    setBox(null)
  }
  const move = (e: React.PointerEvent) => {
    if (!start.current) return
    const [x, y] = pos(e)
    const [sx, sy] = start.current
    setBox({ x0: Math.min(sx, x), y0: Math.min(sy, y), x1: Math.max(sx, x), y1: Math.max(sy, y) })
  }
  const valid = box && box.x1 - box.x0 > 0.05 && box.y1 - box.y0 > 0.05

  const confirm = () => {
    const el = img.current!
    const b = valid ? box : { x0: 0, y0: 0, x1: 1, y1: 1 }
    const w = el.naturalWidth
    const h = el.naturalHeight
    const c = document.createElement('canvas')
    c.width = Math.round((b.x1 - b.x0) * w)
    c.height = Math.round((b.y1 - b.y0) * h)
    c.getContext('2d')!.drawImage(el, b.x0 * w, b.y0 * h, c.width, c.height, 0, 0, c.width, c.height)
    c.toBlob((blob) => (blob ? onDone(blob) : onDone(image)), 'image/png')
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-display text-3xl">Selecione a grade</h2>
      <p className="text-lg font-medium">Arraste sobre a foto para marcar só a grade de números (sem título nem bordas).</p>
      <div className="relative mx-auto touch-none select-none" onPointerDown={down} onPointerMove={move} onPointerUp={() => (start.current = null)}>
        <img ref={img} src={url} alt="Foto da cartela" draggable={false} className="block max-h-[60vh] max-w-full" />
        {box && (
          <div
            className="pointer-events-none absolute border-4 border-gema bg-gema/20 outline-2 outline-tinta"
            style={{ left: `${box.x0 * 100}%`, top: `${box.y0 * 100}%`, width: `${(box.x1 - box.x0) * 100}%`, height: `${(box.y1 - box.y0) * 100}%` }}
          />
        )}
      </div>
      <div className="flex gap-3 pb-1">
        <Button variant="ghost" className="flex-1" onClick={onCancel}>Cancelar</Button>
        <Button className="flex-1" onClick={confirm}>{valid ? 'Ler seleção' : 'Usar foto inteira'}</Button>
      </div>
    </div>
  )
}
