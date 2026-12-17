// Supabase Edge Function "admin-users" (Deno): the admin page's invites and
// bans, the two things that need the secret key. Supabase gives the function
// that key itself (SUPABASE_SERVICE_ROLE_KEY): it never leaves the server.
// Only the accounts in public.admins get anything done.
//
// POST { action: 'invite', email }   → creates the account (confirmed, no email sent)
// POST { action: 'ban', userId }     → out of the beta (reversible; data kept)
// POST { action: 'unban', userId }   → back in
// Answers { ok: true, userId? } or { error: 'forbidden' | 'exists' | 'bad_request' | 'self' | 'unknown' }
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
/** A hundred years: the "ban" is how Supabase keeps an account out */
const OUT = '876000h'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return reply(405, { error: 'bad_request' })

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // Who is calling, and are they an admin
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: who } = await admin.auth.getUser(jwt)
  const caller = who?.user
  if (!caller) return reply(401, { error: 'forbidden' })
  const { data: isAdmin } = await admin.from('admins').select('user_id').eq('user_id', caller.id).maybeSingle()
  if (!isAdmin) return reply(403, { error: 'forbidden' })

  let body: { action?: string; email?: string; userId?: string }
  try {
    body = await req.json()
  } catch {
    return reply(400, { error: 'bad_request' })
  }

  try {
    if (body.action === 'invite') {
      const email = String(body.email ?? '').trim().toLowerCase()
      if (!EMAIL.test(email)) return reply(400, { error: 'bad_request' })
      const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true })
      if (error) {
        const exists = error.status === 422 || /already|exists|registered/i.test(error.message)
        return reply(exists ? 409 : 500, { error: exists ? 'exists' : 'unknown' })
      }
      return reply(200, { ok: true, userId: data.user?.id })
    }

    if (body.action === 'ban' || body.action === 'unban') {
      const userId = String(body.userId ?? '')
      if (!userId) return reply(400, { error: 'bad_request' })
      if (userId === caller.id) return reply(400, { error: 'self' })
      const { error } = await admin.auth.admin.updateUserById(userId, {
        ban_duration: body.action === 'ban' ? OUT : 'none',
      })
      if (error) return reply(500, { error: 'unknown' })
      return reply(200, { ok: true })
    }

    return reply(400, { error: 'bad_request' })
  } catch {
    return reply(500, { error: 'unknown' })
  }
})
