// Lembretes de contas do Me ajuda ai.
// GET: chave publica usada pelo app para registrar o aparelho.
// POST com x-cron-secret: envio diario, chamado pelo agendador do banco.
// POST com o login do usuario: notificacao de teste, so para os aparelhos dele.
import postgres from 'npm:postgres@3.4.4';
import webpush from 'npm:web-push@3.6.7';

const APP = 'https://meajudaai-six.vercel.app';
const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 2, prepare: false });
const cors = {
  'Access-Control-Allow-Origin': APP,
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

type Bill = { user_email: string; name: string; amount: string; currency: string };
type Sub = { endpoint: string; p256dh: string; auth: string };
type Config = { cron_secret: string; vapid_public: string; vapid_private: string };

async function getConfig(): Promise<Config> {
  let [c] = await sql<Config[]>`select cron_secret, vapid_public, vapid_private from private.push_config`;
  if (!c.vapid_public) {
    const k = webpush.generateVAPIDKeys();
    await sql`update private.push_config set vapid_public = ${k.publicKey}, vapid_private = ${k.privateKey} where vapid_public is null`;
    [c] = await sql<Config[]>`select cron_secret, vapid_public, vapid_private from private.push_config`;
  }
  return c;
}

function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const money = (v: number, currency: string) => {
  try {
    return v.toLocaleString('pt-BR', { style: 'currency', currency }).replace(/\u00a0/g, ' ');
  } catch {
    return `${currency} ${v.toFixed(2)}`;
  }
};
const list = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
const withPrice = (b: Bill) => `${b.name}, ${money(Number(b.amount), b.currency)}`;

export function buildMessage(today: Bill[], tomorrow: Bill[]) {
  const main = today.length ? today : tomorrow;
  const when = today.length ? 'hoje' : 'amanhã';
  const title = main.length === 1 ? `Vence ${when}: ${main[0].name}` : `${main.length} contas vencem ${when}`;
  let body: string;
  if (main.length === 1) body = money(Number(main[0].amount), main[0].currency);
  else {
    const sameCurrency = main.every((b) => b.currency === main[0].currency);
    const names = main.length > 4 ? [...main.slice(0, 3).map((b) => b.name), `mais ${main.length - 3}`] : main.map((b) => b.name);
    body = list(names) + (sameCurrency ? `. Total: ${money(main.reduce((s, b) => s + Number(b.amount), 0), main[0].currency)}` : '');
  }
  if (today.length && tomorrow.length) {
    body += `\nAmanhã: ${tomorrow.length === 1 ? withPrice(tomorrow[0]) : `${tomorrow.length} contas`}`;
  }
  return { title, body };
}

/** Envia para os aparelhos da pessoa. Aparelho que deixou de existir sai da lista. */
async function sendTo(email: string, message: { title: string; body: string }, tag: string, c: Config) {
  const subs = await sql<Sub[]>`select endpoint, p256dh, auth from public.push_subscriptions where user_email = ${email} order by created_at desc limit 10`;
  let sent = 0;
  for (const s of subs) {
    try {
      const r = webpush.generateRequestDetails(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ ...message, tag, url: '/' }),
        { TTL: 43200, urgency: 'high', vapidDetails: { subject: APP, publicKey: c.vapid_public, privateKey: c.vapid_private } }
      );
      const res = await fetch(r.endpoint, { method: 'POST', headers: r.headers as Record<string, string>, body: r.body as Uint8Array, redirect: 'manual' });
      if (res.ok) sent++;
      else if (res.status === 404 || res.status === 410) await sql`delete from public.push_subscriptions where endpoint = ${s.endpoint}`;
      else console.error('push', res.status, (await res.text()).slice(0, 200));
    } catch (e) {
      console.error('push', String(e).slice(0, 200));
    }
  }
  return { devices: subs.length, sent };
}

async function daily(c: Config) {
  const [{ today, tomorrow }] = await sql`select to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD') as today, to_char((now() at time zone 'America/Sao_Paulo') + interval '1 day', 'YYYY-MM-DD') as tomorrow`;
  const due = (day: string) => sql<Bill[]>`select b.* from private.due_bills(${day}::date) b where exists (select 1 from public.push_subscriptions s where s.user_email = b.user_email) order by b.amount desc`;
  const [t, n] = [await due(today), await due(tomorrow)];
  const people = [...new Set([...t, ...n].map((b) => b.user_email))];
  let sent = 0;
  for (const email of people) {
    const claim = await sql`insert into private.reminder_log (user_email, day) values (${email}, ${today}::date) on conflict do nothing returning 1`;
    if (!claim.length) continue;
    const r = await sendTo(email, buildMessage(t.filter((b) => b.user_email === email), n.filter((b) => b.user_email === email)), `contas-${today}`, c);
    sent += r.sent;
  }
  return { people: people.length, sent };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  try {
    const c = await getConfig();
    if (req.method === 'GET') return json({ publicKey: c.vapid_public });
    if (req.method !== 'POST') return json({ error: 'metodo' }, 405);

    const secret = req.headers.get('x-cron-secret');
    if (secret !== null) return sameText(secret, c.cron_secret) ? json(await daily(c)) : json({ error: 'nao autorizado' }, 401);

    const user = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, {
      headers: { Authorization: req.headers.get('authorization') || '', apikey: Deno.env.get('SUPABASE_ANON_KEY')! }
    });
    const email = user.ok ? String((await user.json()).email || '').toLowerCase() : '';
    if (!email) return json({ error: 'nao autorizado' }, 401);
    return json(await sendTo(email, { title: 'Lembretes ativados', body: 'Você será avisado na véspera e no dia do vencimento, às 9h.' }, 'teste', c));
  } catch (e) {
    console.error(e);
    return json({ error: 'falha' }, 500);
  }
});
