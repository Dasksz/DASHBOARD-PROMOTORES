// The principal is selected server-side. No caller-supplied identity or email is accepted.
import { createClient } from 'npm:@supabase/supabase-js@2.95.3'

const origin = 'https://dasksz.github.io'
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store, private',
  'Vary': 'Origin'
}
const response = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers })
const auth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }

Deno.serve(async req => {
  if (req.headers.get('Origin') && req.headers.get('Origin') !== origin) return response(403, { error: 'Origem não autorizada.' })
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (req.method !== 'POST') return response(405, { error: 'Método não permitido.' })
  const authorization = req.headers.get('Authorization') || ''
  if (!authorization.startsWith('Bearer ')) return response(401, { error: 'Entre no perfil principal.' })
  try {
    const url = Deno.env.get('SUPABASE_URL')
    const anon = Deno.env.get('SUPABASE_ANON_KEY')
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !anon || !service) return response(503, { error: 'Perfil de teste indisponível.' })
    const caller = createClient(url, anon, { auth, global: { headers: { Authorization: authorization } } })
    const verified = await caller.auth.getUser(authorization.slice(7))
    if (verified.error || !verified.data.user) return response(401, { error: 'Entre no perfil principal.' })
    const context = await caller.rpc('promoter_test_panel_context_v2')
    const id = context.data?.test_id
    if (context.error || context.data?.mode !== 'owner' || typeof id !== 'string' || id === verified.data.user.id)
      return response(403, { error: 'Perfil de teste não autorizado.' })

    const admin = createClient(url, service, { auth })
    const lookup = await admin.auth.admin.getUserById(id)
    const email = lookup.data.user?.email
    // Reuse only the reserved test principal. Never issue a token for a real staff login.
    if (lookup.error || lookup.data.user?.id !== id || !email || !/^teste\.checkout\.[0-9a-f]+@example\.com$/i.test(email))
      return response(403, { error: 'Identidade de teste indisponível.' })
    // The pre-existing placeholder was intentionally banned because it was not
    // used for sign-in. Activate it only after the restricted role is provisioned.
    if (Date.parse(lookup.data.user.banned_until || '') > Date.now()) {
      const activated = await admin.auth.admin.updateUserById(id, {
        ban_duration: 'none',
        password: 'aA1!' + crypto.randomUUID().replaceAll('-', ''),
      })
      if (activated.error || activated.data.user?.id !== id)
        return response(503, { error: 'Não foi possível ativar a identidade de teste.' })
    }
    const generated = await admin.auth.admin.generateLink({ type: 'magiclink', email })
    const tokenHash = generated.data.properties?.hashed_token
    if (generated.error || generated.data.user?.id !== id || !tokenHash)
      return response(503, { error: 'Não foi possível abrir o perfil de teste agora.' })
    const exchange = createClient(url, anon, { auth })
    const result = await exchange.auth.verifyOtp({ type: 'email', token_hash: tokenHash })
    const session = result.data.session
    if (result.error || !session || session.user.id !== id)
      return response(503, { error: 'Não foi possível entrar no perfil de teste.' })
    return response(200, { test_id: id, access_token: session.access_token, refresh_token: session.refresh_token })
  } catch {
    return response(503, { error: 'Não foi possível abrir o perfil de teste agora.' })
  }
})
