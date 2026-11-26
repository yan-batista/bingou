import { createClient } from '@supabase/supabase-js'
import { allEntries, markSynced } from './storage'

const url = import.meta.env.VITE_SUPABASE_URL
const client = url ? createClient(url, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) : null

async function push() {
  const pending = (await allEntries()).filter((e) => !e.synced)
  if (!client || !pending.length) return
  const { data, error } = await client.auth.getSession()
  if (error) throw error // não cria outro usuário só porque a renovação falhou
  if (!data.session) {
    const { error } = await client.auth.signInAnonymously()
    if (error) throw error
  }
  for (const { game } of pending) {
    const { error } = await client.rpc('save_game', { game })
    if (error) console.warn('Falha ao sincronizar a partida', game.id, error.message)
    else await markSynced(game)
  }
}

let running = false
let again = false

/** Envia as partidas pendentes. Nunca bloqueia o jogo; o que falhar vai na próxima chamada. */
// shortcut: envia o retrato da partida inteira, sem nova tentativa agendada (só na próxima jogada, reconexão ou abertura).
export async function sync() {
  if (running) return void (again = true)
  running = true
  try {
    do {
      again = false
      await push()
    } while (again)
  } catch (e) {
    console.warn('Sincronização adiada', e)
  } finally {
    running = false
  }
}
