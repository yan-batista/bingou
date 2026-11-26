import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { allEntries, markSynced, saveGame } from './storage'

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
