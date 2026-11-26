import { useEffect, useRef, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { RULE_LABELS, type BingoCard, type WinRule } from './engine'
import { Icon } from './icons'
import { isPending, subscribe } from './sync'

const subscribeOnline = (listener: () => void) => {
  window.addEventListener('online', listener)
  window.addEventListener('offline', listener)
  return () => {
    window.removeEventListener('online', listener)
    window.removeEventListener('offline', listener)
  }
}

/** Indicador de conexão e sincronização. */
export function SyncStatus({ className = '' }: { className?: string }) {
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine)
  const pending = useSyncExternalStore(subscribe, isPending)
  return (
    <p role="status" className={`text-sm font-medium ${className}`}>
      {!online ? 'Offline — seus dados estão salvos neste dispositivo' : pending ? 'Sincronização pendente' : 'Online — sincronizado'}
    </p>
  )
}

export function Logo({ className = '' }: { className?: string }) {
  return <h1 className={`font-display text-gema [text-shadow:0.05em_0.07em_0_var(--color-tinta)] ${className}`}>Bingou</h1>
}

/** Disco de vinil com o número no rótulo amarelo. */
export function Disc({ n, className = '', label }: { n?: number; className?: string; label?: string }) {
  return (
    <div className={`vinyl grid aspect-square shrink-0 place-items-center rounded-full ${className}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <span className="grid size-2/3 place-items-center rounded-full bg-gema font-extrabold text-tinta [container-type:inline-size]">
        <span className="text-[56cqi] leading-none">{n ?? '–'}</span>
      </span>
    </div>
  )
}

/** Alfinete espetado no canto, sem cobrir o número. */
export function Pin({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`pointer-events-none absolute z-10 overflow-visible ${className}`}>
      <path d="M12 13 5 22" className="stroke-tinta" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="14" cy="10" r="8.5" className="fill-urucum stroke-tinta" strokeWidth="2" />
      <circle cx="11.5" cy="7.5" r="2.2" className="fill-creme" />
    </svg>
  )
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-gema text-tinta',
  secondary: 'bg-mata text-creme',
  ghost: 'bg-creme text-tinta',
  danger: 'bg-creme text-urucum',
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-13 items-center justify-center gap-2 rounded-full border-3 border-tinta px-4 text-lg font-bold shadow-botao transition hover:brightness-105 active:translate-y-[5px] active:shadow-none disabled:pointer-events-none disabled:opacity-45 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  )
}

export function CardGrid({ card, drawn, last, compact }: { card: BingoCard; drawn?: Set<number>; last?: number; compact?: boolean }) {
  const cols = card.numbers[0]?.length ?? 0
  return (
    <div className={`grid border-tinta text-tinta ${compact ? 'border-t border-l' : 'border-t-2 border-l-2'}`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {card.numbers.flat().map((v, i) => {
        const marked = v !== null && drawn?.has(v)
        return (
          <div
            key={i}
            className={`relative grid aspect-square place-items-center border-tinta font-extrabold ${compact ? 'border-r border-b text-xs' : 'border-r-2 border-b-2 text-[1.7rem]'} ${
              v === null ? 'bg-mata text-gema' : marked ? (v === last ? 'bg-gema' : 'bg-gema/45') : ''
            }`}
            aria-label={v === null ? 'Espaço livre' : `${v}${marked ? ', marcado' : ''}`}
          >
            {v ?? <Icon name="star" className={compact ? 'size-3' : 'size-7'} />}
            {marked && <Pin className={compact ? '-top-1 -right-1 size-3' : `-top-2 -right-1.5 size-7 ${v === last ? 'animate-pin' : ''}`} />}
          </div>
        )
      })}
    </div>
  )
}

/** Painel que sobe da parte de baixo; fecha no X, tocando fora, arrastando o topo para baixo, com Esc ou com o voltar do Android. */
export function Sheet({ title, onClose, children }: { title: ReactNode; onClose: () => void; children: ReactNode }) {
  const close = useRef(onClose)
  const startY = useRef(0)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    // CloseWatcher cobre Esc e o voltar do Android sem mexer no histórico.
    // shortcut: sem CloseWatcher (Firefox, Safari) só o Esc; usar history.pushState se o voltar for necessário neles.
    if ('CloseWatcher' in window) {
      const watcher = new (window.CloseWatcher as new () => EventTarget & { destroy(): void })()
      watcher.addEventListener('close', () => close.current())
      return () => watcher.destroy()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
  return (
    <div role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} className="fixed inset-0 z-30 flex items-end justify-center bg-tinta/70" onClick={onClose}>
      <div className="sleeve animate-sheet max-h-[85dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-2xl border-b-0 p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <div
          className="-mx-5 -mt-5 mb-4 touch-none px-5 pt-3"
          onTouchStart={(e) => (startY.current = e.touches[0].clientY)}
          onTouchEnd={(e) => e.changedTouches[0].clientY - startY.current > 60 && onClose()}
        >
          <div className="mx-auto mb-2 h-1.5 w-12 rounded-full bg-tinta/30" aria-hidden />
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-display text-3xl text-balance">{title}</h2>
            <button type="button" aria-label="Fechar" onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-full border-3 border-tinta text-xl font-extrabold">
              ✕
            </button>
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}

export type ToastData = { id: number; tone: 'hit' | 'miss' | 'warn' | 'bingo'; text: string }

const TOAST_STYLES: Record<ToastData['tone'], string> = {
  hit: 'bg-gema text-tinta',
  miss: 'bg-tinta text-creme',
  warn: 'bg-creme text-tinta',
  bingo: 'bg-gema text-tinta font-display text-2xl shadow-capa',
}

/** Aviso discreto no topo; some sozinho. */
export function Toast({ toast, onDone }: { toast: ToastData | null; onDone: () => void }) {
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(onDone, toast.tone === 'bingo' ? 6000 : 2500)
    return () => clearTimeout(t)
  }, [toast, onDone])
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-40 flex justify-center px-4">
      {toast && (
        <button
          key={toast.id}
          type="button"
          onClick={onDone}
          className={`animate-toast pointer-events-auto flex max-w-md items-center gap-2 rounded-md border-3 border-tinta px-4 py-3 text-center text-lg font-bold shadow-botao ${TOAST_STYLES[toast.tone]}`}
        >
          {toast.tone === 'bingo' && <Icon name="trophy" className="size-8" />}
          {toast.text}
        </button>
      )}
    </div>
  )
}

const RULE_HINTS: Record<WinRule, string> = {
  ROW_OR_COLUMN: 'Completar uma linha ou coluna inteira',
  DIAGONAL: 'Completar uma das duas diagonais',
  FOUR_CORNERS: 'Marcar os quatro cantos da cartela',
  FULL_CARD: 'Marcar todos os números da cartela',
}

/** Botões grandes de escolha da regra, com explicação. */
export function RuleOptions({ value, onPick }: { value?: WinRule; onPick: (r: WinRule) => void }) {
  return (
    <div className="flex flex-col gap-3">
      {(Object.keys(RULE_LABELS) as WinRule[]).map((rule) => (
        <button
          key={rule}
          type="button"
          aria-pressed={value === undefined ? undefined : value === rule}
          onClick={() => onPick(rule)}
          className={`relative rounded-md border-3 border-tinta p-4 text-left text-tinta transition active:translate-y-0.5 ${value === rule ? 'bg-gema' : 'bg-creme hover:bg-gema/20'}`}
        >
          {value === rule && <Pin className="-top-2 -right-2 size-8" />}
          <span className="block font-display text-xl">{RULE_LABELS[rule]}</span>
          <span className="block font-medium">{RULE_HINTS[rule]}</span>
        </button>
      ))}
    </div>
  )
}

/** Escolha da regra ao iniciar uma rodada (inclusive a primeira). */
export function RoundPicker({ index, warning, onPick, onCancel }: { index: number; warning?: string; onPick: (r: WinRule) => void; onCancel: () => void }) {
  return (
    <Sheet title={`Rodada ${index}: como se ganha?`} onClose={onCancel}>
      {warning && <p className="mb-4 rounded-md border-3 border-urucum p-3 font-semibold">{warning}</p>}
      <RuleOptions onPick={onPick} />
      <Button variant="ghost" className="mt-3 w-full" onClick={onCancel}>
        Cancelar
      </Button>
    </Sheet>
  )
}

const CONFETTI_COLORS = ['bg-gema', 'bg-creme', 'bg-urucum', 'bg-gema']

/** Chuva de confete do BINGOU!; puramente decorativa, não bloqueia toques. */
export function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {Array.from({ length: 40 }, (_, i) => (
        <span
          key={i}
          className={`animate-confetti absolute -top-4 h-3.5 w-2.5 border border-tinta ${CONFETTI_COLORS[i % 4]}`}
          style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 10) * 0.08}s` }}
        />
      ))}
    </div>
  )
}
