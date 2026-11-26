import { useEffect, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from 'react'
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
  return (
    <h1 className={`flex items-center font-bold tracking-tight ${className}`} aria-label="Bingou">
      <span aria-hidden>Bing</span>
      <span
        aria-hidden
        className="mx-0.5 inline-grid aspect-square h-[0.9em] place-items-center rounded-full bg-amarelo text-[0.55em] text-roxo shadow-[inset_0_-0.08em_0_rgba(0,0,0,0.15)]"
      >
        <span className="grid aspect-square h-[1.3em] place-items-center rounded-full bg-white">o</span>
      </span>
      <span aria-hidden>u</span>
    </h1>
  )
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-amarelo text-roxo-escuro shadow-[0_4px_0_#d9a900] active:translate-y-1 active:shadow-none',
  secondary: 'bg-roxo text-white shadow-[0_4px_0_#3a1a78] active:translate-y-1 active:shadow-none',
  ghost: 'bg-white text-roxo ring-2 ring-roxo/20',
  danger: 'bg-white text-red-700 ring-2 ring-red-200',
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 text-lg font-semibold transition disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  )
}

export function CardGrid({ card, drawn, last, compact }: { card: BingoCard; drawn?: Set<number>; last?: number; compact?: boolean }) {
  const cols = card.numbers[0]?.length ?? 0
  return (
    <div className={`grid ${compact ? 'gap-0.5' : 'gap-1.5'}`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {card.numbers.flat().map((v, i) => {
        const marked = v !== null && drawn?.has(v)
        return (
          <div
            key={i}
            className={`grid aspect-square place-items-center font-semibold tabular-nums ${compact ? 'rounded text-[0.6rem]' : 'rounded-xl text-2xl'} ${
              v === null
                ? 'bg-amarelo/60 text-roxo'
                : marked
                  ? `bg-verde text-white ${v === last ? 'animate-pop ring-4 ring-amarelo' : ''}`
                  : 'bg-white text-roxo-escuro ring-1 ring-roxo/15'
            }`}
            aria-label={v === null ? 'Espaço livre' : `${v}${marked ? ', marcado' : ''}`}
          >
            {v ?? <Icon name="star" className={compact ? 'size-2.5' : 'size-6'} />}
          </div>
        )
      })}
    </div>
  )
}

/** Painel que sobe da parte de baixo; fecha tocando fora ou com Esc. */
export function Sheet({ title, onClose, children }: { title: ReactNode; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} className="fixed inset-0 z-30 flex items-end justify-center bg-roxo-escuro/60" onClick={onClose}>
      <div className="animate-sheet max-h-dvh overflow-y-auto w-full max-w-lg rounded-t-3xl bg-fundo p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto -mt-2 mb-3 h-1.5 w-12 rounded-full bg-roxo/20" aria-hidden />
        <h2 className="mb-4 text-2xl font-bold">{title}</h2>
        {children}
      </div>
    </div>
  )
}

export type ToastData = { id: number; tone: 'hit' | 'miss' | 'warn' | 'bingo'; text: string }

const TOAST_STYLES: Record<ToastData['tone'], string> = {
  hit: 'bg-verde text-white',
  miss: 'bg-roxo-escuro text-white',
  warn: 'bg-laranja text-roxo-escuro',
  bingo: 'bg-amarelo text-roxo-escuro text-lg ring-2 ring-roxo',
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
          className={`animate-toast pointer-events-auto flex max-w-md items-center gap-2 rounded-2xl px-4 py-2.5 text-center font-semibold shadow-lg ${TOAST_STYLES[toast.tone]}`}
        >
          {toast.tone === 'bingo' && <Icon name="trophy" className="size-6 text-roxo" />}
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
          className={`rounded-2xl p-4 text-left ring-2 transition active:translate-y-0.5 ${value === rule ? 'bg-roxo text-white ring-roxo' : 'bg-white ring-roxo/15'}`}
        >
          <span className={`block text-xl font-bold ${value === rule ? '' : 'text-roxo'}`}>{RULE_LABELS[rule]}</span>
          <span className={`block ${value === rule ? 'text-white/85' : 'text-roxo-escuro/75'}`}>{RULE_HINTS[rule]}</span>
        </button>
      ))}
    </div>
  )
}

/** Escolha da regra ao iniciar uma rodada (inclusive a primeira). */
export function RoundPicker({ index, warning, onPick, onCancel }: { index: number; warning?: string; onPick: (r: WinRule) => void; onCancel: () => void }) {
  return (
    <Sheet title={`Rodada ${index}: como se ganha?`} onClose={onCancel}>
      {warning && <p className="mb-3 rounded-xl bg-laranja/20 p-3 font-medium">{warning}</p>}
      <RuleOptions onPick={onPick} />
      <Button variant="ghost" className="mt-3 w-full" onClick={onCancel}>
        Cancelar
      </Button>
    </Sheet>
  )
}

const CONFETTI_COLORS = ['bg-amarelo', 'bg-laranja', 'bg-verde', 'bg-roxo']

/** Chuva de confete do BINGOU!; puramente decorativa, não bloqueia toques. */
export function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {Array.from({ length: 40 }, (_, i) => (
        <span
          key={i}
          className={`animate-confetti absolute -top-4 h-3 w-2 rounded-sm ${CONFETTI_COLORS[i % 4]}`}
          style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 10) * 0.08}s` }}
        />
      ))}
    </div>
  )
}
