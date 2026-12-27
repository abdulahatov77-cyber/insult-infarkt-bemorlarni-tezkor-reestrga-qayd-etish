// Bir marta ishga tushiriladi: webhook va menyu tugmasini o'rnatadi.  BOT_TOKEN=... WEBHOOK_SIR=... ILOVA_URL=https://... node sozla.mjs
const { BOT_TOKEN: t, WEBHOOK_SIR: s, ILOVA_URL: u } = process.env; if (!t || !s || !u) throw new Error('BOT_TOKEN, WEBHOOK_SIR, ILOVA_URL kerak');
for (const [m, b] of [['setWebhook', { url: new URL('/api', u).href, secret_token: s, allowed_updates: ['message'], drop_pending_updates: true }], ['setChatMenuButton', { menu_button: { type: 'web_app', text: 'Tezkor qayd', web_app: { url: u } } }]])
  console.log(m, (await (await fetch(`https://api.telegram.org/bot${t}/${m}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).json()).ok);
