import { createClient } from 'npm:@supabase/supabase-js@2';

const EVOLUTION_URL = 'https://vawrdqreibhlfsfvxbpv.supabase.co';
const EVOLUTION_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZhd3JkcXJlaWJobGZzZnZ4YnB2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcwNzg1MTAsImV4cCI6MjA4MjY1NDUxMH0.-mAobZK_dc3QOwey3Z8NbrtybWPoPRfBqW_IN0gehl8';
const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization,apikey,content-type',
  'Access-Control-Allow-Methods': 'POST,OPTIONS', 'Content-Type': 'application/json' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

function envKey(legacy: string, modern: string) {
  const value = Deno.env.get(legacy);
  if (value) return value;
  try { return JSON.parse(Deno.env.get(modern) ?? '{}').default as string | undefined; } catch { return undefined; }
}

async function isAdmin(token: string) {
  const localUrl = Deno.env.get('SUPABASE_URL')!;
  const localKey = envKey('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS');
  for (const [url, key] of [[localUrl, localKey], [EVOLUTION_URL, EVOLUTION_ANON]]) {
    if (!key) continue;
    const client = createClient(url!, key, { auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data: { user }, error } = await client.auth.getUser(token);
    if (error || !user) continue;
    const { data: profile } = await client.from('profiles').select('role,status').eq('id', user.id).maybeSingle();
    if (profile?.status === 'aprovado' && String(profile.role).trim().toLowerCase() === 'adm') return true;
  }
  return false;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return reply({});
  if (req.method !== 'POST') return reply({ error: 'Método inválido.' }, 405);
  const token = req.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token || !await isAdmin(token)) return reply({ error: 'Acesso exclusivo de administradores.' }, 403);
  const serviceKey = envKey('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS');
  if (!serviceKey) return reply({ error: 'Serviço indisponível.' }, 503);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey, { auth: { persistSession: false } });
  try {
    const body = await req.json();
    if (body.action === 'preview') {
      const { data, error } = await admin.rpc('commercial_identity_impact', {
        p_type: body.type, p_code: body.code, p_target: body.target || null, p_involves: body.involves || null,
      });
      if (error) return reply({ error: error.message }, 400);
      return reply({ data });
    }
    if (!['apply', 'cancel'].includes(body.action) || !/^[0-9a-f-]{36}$/i.test(body.operation_id ?? '')) {
      return reply({ error: 'Operação inválida.' }, 400);
    }
    // Only a payload prepared by the Evolution service may change this database.
    const response = await fetch(`${EVOLUTION_URL}/functions/v1/commercial-contacts`, {
      method: 'POST', headers: { apikey: EVOLUTION_ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'operation_payload', operation_id: body.operation_id }),
    });
    const result = await response.json();
    if (!response.ok || !result.data) return reply({ error: 'Operação não encontrada no Evolution.' }, 409);
    const op = result.data;
    if (op.state === 'cancelled') return reply({ data: { state: 'cancelled' } });
    const { data, error } = await admin.rpc('commercial_apply_identity', {
      p_id: body.operation_id, p_action: op.action, p: op.payload, p_cancel: body.action === 'cancel',
    });
    if (error) return reply({ error: error.message }, 409);
    return reply({ data });
  } catch { return reply({ error: 'Não foi possível sincronizar com o sistema de Promotores.' }, 503); }
});
