import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { allEntries, isExpired, markSynced, purgeExpired, saveGame } from './storage'

it('só marca como enviada se a partida não mudou durante o envio', async () => {
  const sent = { id: 'g1', createdAt: 0, cards: [], rounds: [] }
  await saveGame(sent)
  await saveGame({ ...sent, rounds: [{ index: 1, rule: 'FULL_CARD', drawn: [7] }] })
  await markSynced(sent)
  const [entry] = await allEntries()
  expect(entry.synced).toBe(false)
  expect(entry.game.rounds[0].drawn).toEqual([7])

  await markSynced(entry.game)
  expect((await allEntries())[0].synced).toBe(true)
})

it('expira pelo horário do servidor ou, sem ele, 24 h após a criação', () => {
  const game = { id: 'g', createdAt: 0, cards: [], rounds: [] }
  const day = 24 * 60 * 60 * 1000
  expect(isExpired({ game, synced: false }, day - 1)).toBe(false)
  expect(isExpired({ game, synced: false }, day)).toBe(true)
  expect(isExpired({ game, synced: true, expiresAt: 2 * day }, day)).toBe(false)
})

it('guarda a expiração do servidor entre jogadas e apaga só o que expirou', async () => {
  const live = { id: 'live', createdAt: 0, cards: [], rounds: [] }
  await saveGame(live)
  await markSynced(live, Date.now() + 60_000)
  await saveGame(live)
  await purgeExpired() // 'g1' (criada em 1970, sem expiresAt) sai; 'live' fica
  expect((await allEntries()).map((e) => e.game.id)).toEqual(['live'])
})
