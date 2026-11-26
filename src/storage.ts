import type { Game } from './engine'

export interface Entry {
  game: Game
  synced: boolean // false = pendente de envio ao Supabase
}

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

export const saveGame = (game: Game) => run('readwrite', (s) => s.put({ game, synced: false }))

/** Só marca como enviada se a partida não mudou enquanto o envio estava em andamento. */
export const markSynced = (sent: Game) =>
  run<Entry | undefined>('readwrite', (s) => {
    const req = s.get(sent.id)
    req.onsuccess = () => {
      if (JSON.stringify(req.result?.game) === JSON.stringify(sent)) s.put({ game: sent, synced: true })
    }
    return req
  })
