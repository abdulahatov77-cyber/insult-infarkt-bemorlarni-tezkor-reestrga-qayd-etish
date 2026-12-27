# Tezkor qayd
Insult va infarkt bemorining vaqti va natijasini xodim telefonidan (Telegram Mini App) bir marta qayd etib, reestrga yozadi.

- `public/`: Mini App. `savollar.mjs` bosqichlar, maydonlar va tekshiruvlar (server ham shundan foydalanadi)
- `api/`, `server/`: Vercel funksiyasi va mantiq
- `baza/001_tezkor.sql`: jadvallar. `000_sinov_reestr.sql` FAQAT sinov bazasi uchun
- `sozla.mjs`: bot webhook va menyu tugmasi

Vercel sozlamalari: `BOT_TOKEN`, `WEBHOOK_SIR` (tasodifiy 32+ belgi), `ILOVA_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`. Kalitlar kodga yozilmaydi.

Test: bo'sh Postgres'da (`anon`, `authenticated`, `service_role` rollari bilan) `baza/*.sql`, keyin `PGHOST=... PGPORT=... PGDATABASE=... npm test`.
