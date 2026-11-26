import { afterEach, expect, it, vi } from 'vitest'

const rpc = vi.fn()
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ rpc, auth: { getSession: async () => ({ data: { session: {} }, error: null }) } }),
}))
let synced = false
vi.mock('./storage', () => ({
  isExpired: () => false,
  allEntries: async () => [{ game: { id: 'g1' }, synced }],
  markSynced: async () => void (synced = true),
}))

afterEach(() => vi.useRealTimers())

it('envio que falha fica pendente e é repetido sozinho', async () => {
  vi.stubEnv('VITE_SUPABASE_URL', 'http://x')
  vi.useFakeTimers()
  rpc.mockResolvedValueOnce({ error: { message: 'sem rede' } }).mockResolvedValue({ error: null })
  const { sync, isPending } = await import('./sync')

  await sync()
  expect(isPending()).toBe(true)

  await vi.advanceTimersByTimeAsync(5_000)
  expect(rpc).toHaveBeenCalledTimes(2)
  expect(isPending()).toBe(false)
})
