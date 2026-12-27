// Vercel funksiyasi. Kalitlar faqat Vercel sozlamalarida turadi. So'rovlar mantiq.mjs da Telegram imzosi bilan tekshiriladi.
import { yarat } from '../server/mantiq.mjs';
import { webhookSir } from '../server/sir.mjs';
let ishla;
const tayyorla = () => {
  const env = k => { const v = process.env[k]; if (!v) throw new Error(k + ' sozlanmagan'); return v; };
  const token = env('BOT_TOKEN'), url = env('SUPABASE_URL'), kalit = env('SUPABASE_SECRET_KEY');
  const bosh = { apikey: kalit, 'Content-Type': 'application/json', ...(kalit.startsWith('eyJ') ? { Authorization: `Bearer ${kalit}` } : {}) };
  return yarat({
    token, sir: webhookSir(token), ilova: env('ILOVA_URL'),
    rpc: async (n, a) => { const r = await fetch(`${url}/rest/v1/rpc/${n}`, { method: 'POST', headers: bosh, body: JSON.stringify(a), signal: AbortSignal.timeout(10000) }); const j = await r.json(); if (!r.ok) throw new Error(j.message || `baza ${r.status}`); return j; },
    telegram: async (m, b) => { const r = await fetch(`https://api.telegram.org/bot${token}/${m}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b), signal: AbortSignal.timeout(5000) }); if (!r.ok) console.error('telegram', m, r.status); return r.ok; },
  });
};
const qabul = async req => { try { ishla ??= tayyorla(); } catch (e) { console.error(e.message); return Response.json({ xato: 'Server hali sozlanmagan.' }, { status: 503 }); } return ishla(req); };
export { qabul as POST, qabul as OPTIONS, qabul as GET };
