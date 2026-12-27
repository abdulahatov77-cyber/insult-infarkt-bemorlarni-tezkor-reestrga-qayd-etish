# Tezkor qayd
Insult va infarkt bemorining vaqti va natijasini xodim telefonidan (Telegram Mini App) bir marta qayd etib, reestrga yozadi.

- `public/`: Mini App. `savollar.mjs` bosqichlar, maydonlar va tekshiruvlar (server ham shundan foydalanadi)
- `api/`, `server/`: Vercel funksiyasi va mantiq
- `baza/001_tezkor.sql`: jadvallar. `000_sinov_reestr.sql` FAQAT sinov bazasi uchun
- `sozla.mjs`: bot webhook'i va menyu tugmasi (qurilishda o'zi ishlaydi)

Vercel sozlamalari (Production): `BOT_TOKEN`, `SUPABASE_SECRET_KEY`, `ILOVA_URL`, `SUPABASE_URL`. Ular o'zgarsa, qayta deploy qiling: bot webhook'i o'zi yangilanadi. Kalitlar kodga yozilmaydi.

Test: bo'sh Postgres'da (`anon`, `authenticated`, `service_role` rollari bilan) `baza/*.sql`, keyin `PGHOST=... PGPORT=... PGDATABASE=... npm test`.
