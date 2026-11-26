import { createClient } from '@supabase/supabase-js'
import { allEntries, isExpired, markSynced } from './storage'

const url = import.meta.env.VITE_SUPABASE_URL
// Tempo limite: numa rede instável, uma requisição presa travaria todos os envios seguintes.
const timedFetch: typeof fetch = (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15_000) })
const client = url ? createClient(url, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, { global: { fetch: timedFetch } }) : null

let pendingSend = true // até a primeira conferência do que há no aparelho
const listeners = new Set<() => void>()
const setPending = (value: boolean) => {
  pendingSend = value
  listeners.forEach((l) => l())
}
export const isPending = () => pendingSend
export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Devolve false se alguma partida continua pendente. */
async function push() {
  const pending = (await allEntries()).filter((e) => !e.synced && !isExpired(e))
  if (!pending.length) return true
  if (!client) return false
  const { data, error } = await client.auth.getSession()
  if (error) throw error // não cria outro usuário só porque a renovação falhou
  if (!data.session) {
    const { error } = await client.auth.signInAnonymously()
    if (error) throw error
  }
  let ok = true
  for (const { game, expiresAt } of pending) {
    // Com expiresAt, o servidor não recria uma partida que já excluiu (devolve null).
    const { data, error } = await client.rpc('save_game', { game: { ...game, expiresAt } })
    if (error) {
      ok = false
      console.warn('Falha ao sincronizar a partida', game.id, error.message)
    } else await markSynced(game, data ? Date.parse(data) : undefined)
  }
  return ok
}

let running = false
let again = false
let retry: ReturnType<typeof setTimeout> | undefined
let delay = 5_000

/** Envia as partidas pendentes. Nunca bloqueia o jogo; se falhar, tenta de novo com espera crescente (até 1 min). */
// A fila é a marca `synced: false` no IndexedDB: sobrevive a fechar o app e leva o retrato da partida inteira.
export async function sync() {
  setPending(true)
  if (running) return void (again = true)
  running = true
  clearTimeout(retry)
  let ok = false
  try {
    do {
      again = false
      ok = await push()
    } while (again)
  } catch (e) {
    console.warn('Sincronização adiada', e)
    ok = false
  } finally {
    running = false
  }
  if (ok) {
    delay = 5_000
    setPending(false)
  } else {
    retry = setTimeout(sync, delay)
    delay = Math.min(delay * 2, 60_000)
  }
}
