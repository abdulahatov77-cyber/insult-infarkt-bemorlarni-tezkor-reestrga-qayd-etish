// Vercel har production qurilishida ishga tushiradi: bot webhook'i va menyu tugmasini o'rnatadi.
import { webhookSir } from './server/sir.mjs';
const { BOT_TOKEN: t, ILOVA_URL: u, VERCEL_ENV: muhit } = process.env;
if (muhit && muhit !== 'production') console.log("Production emas, bot sozlanmadi.");
else if (!t || !u) console.log("BOT_TOKEN yoki ILOVA_URL yo'q, bot sozlanmadi.");
else for (const [m, b] of [
  ['setWebhook', { url: new URL('/api', u).href, secret_token: webhookSir(t), allowed_updates: ['message'], drop_pending_updates: true }],
  ['setChatMenuButton', { menu_button: { type: 'web_app', text: 'Tezkor qayd', web_app: { url: u } } }]]) {
  let j; try { j = await (await fetch(`https://api.telegram.org/bot${t}/${m}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b), signal: AbortSignal.timeout(15000) })).json(); }
  catch { throw new Error(`${m}: Telegram bilan aloqa bo'lmadi`); }   // xatoda token chiqmasin
  if (!j.ok) throw new Error(`${m}: ${j.description}`);
  console.log(m, 'ok');
}
