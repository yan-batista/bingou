import type { Game } from './engine'

export interface Entry {
  game: Game
  synced: boolean // false = pendente de envio ao Supabase
  expiresAt?: number // definido pelo servidor no primeiro envio
}

// Antes do primeiro envio não há horário do servidor: vale a criação no aparelho + 24 h.
export const isExpired = (e: Entry, now = Date.now()) => now >= (e.expiresAt ?? e.game.createdAt + 24 * 60 * 60 * 1000)

// shortcut: uma partida inteira por registro e sem coordenação entre abas (a última gravação vence).
let db: Promise<IDBDatabase> | undefined
const open = () =>
  (db ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('bingou', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('games', { keyPath: 'game.id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }))

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const tx = (await open()).transaction('games', mode)
  const req = fn(tx.objectStore('games'))
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(req.result)
    tx.onabort = () => reject(tx.error)
  })
}

export const allEntries = () => run<Entry[]>('readonly', (s) => s.getAll())

/** Lê o registro e grava o que `fn` devolver, na mesma transação. */
const update = (id: string, fn: (old?: Entry) => Entry | undefined) =>
  run<Entry | undefined>('readwrite', (s) => {
    const req = s.get(id)
    req.onsuccess = () => {
      const next = fn(req.result)
      if (next) s.put(next)
    }
    return req
  })

export const saveGame = (game: Game) => update(game.id, (old) => ({ game, synced: false, expiresAt: old?.expiresAt }))

/** Só marca como enviada se a partida não mudou enquanto o envio estava em andamento. */
export const markSynced = (sent: Game, expiresAt?: number) =>
  update(
    sent.id,
    (old) => old && { ...old, expiresAt: expiresAt ?? old.expiresAt, synced: old.synced || JSON.stringify(old.game) === JSON.stringify(sent) },
  )

/** Apaga do aparelho as partidas expiradas (funciona offline). Devolve quantas apagou. */
export async function purgeExpired() {
  const expired = (await allEntries()).filter((e) => isExpired(e))
  for (const { game } of expired) await run('readwrite', (s) => s.delete(game.id))
  return expired.length
}
