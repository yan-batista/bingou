// Exclui as partidas expiradas. Chamada pelo Supabase Cron; a autorização é o segredo conferido no banco
// (por isso é publicada sem verificação de JWT). Se falhar, a próxima execução termina o serviço.
import { createClient } from 'npm:@supabase/supabase-js@2'

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

Deno.serve(async (req) => {
  const secret = req.headers.get('x-cleanup-secret')
  if (!secret) return new Response('não autorizado', { status: 401 })

  const { data, error } = await admin.rpc('delete_expired_games', { secret })
  if (error) {
    if (error.code === '42501') return new Response('não autorizado', { status: 401 })
    console.error('Falha na limpeza', error.message)
    return new Response('falha na limpeza', { status: 500 })
  }
  console.log('Partidas excluídas:', data)
  return Response.json({ deleted: data })
})
