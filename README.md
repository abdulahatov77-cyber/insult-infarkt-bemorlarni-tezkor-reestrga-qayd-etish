# Tezkor qayd
Insult va infarkt bemorining vaqti va natijasini xodim telefonidan (Telegram Mini App) bir marta qayd etib, reestrga yozadi.

- `public/`: Mini App. `savollar.mjs` bosqichlar, maydonlar va tekshiruvlar (server ham shundan foydalanadi)
- `api/`, `server/`: Vercel funksiyasi va mantiq
- `baza/001_tezkor.sql`: jadvallar. `000_sinov_reestr.sql` FAQAT sinov bazasi uchun
- `sozla.mjs`: bot webhook'i va menyu tugmasi (qurilishda o'zi ishlaydi)

Vercel sozlamalari (Production): `BOT_TOKEN`, `SUPABASE_SECRET_KEY`, `ILOVA_URL`, `SUPABASE_URL`. Ular o'zgarsa, qayta deploy qiling: bot webhook'i o'zi yangilanadi. Kalitlar kodga yozilmaydi.

Test: bo'sh Postgres'da (`anon`, `authenticated`, `service_role` rollari bilan) `baza/*.sql`, keyin `PGHOST=... PGPORT=... PGDATABASE=... npm test`.

## Reestr qoidalari

- Xodim reestrdagi hisobiga (`profiles`) bog'lanadi. Muassasa, viloyat va kiritish huquqi har amalda reestrdan olinadi: huquq olib qo'yilsa, ilova ham yopiladi.
- Ulanish kodi: `tezkor_kod(kod_hash, profil_id, muddat)`; `kod_hash` = kodning SHA-256 qiymati.
- O'tkazilgan bemor `transfer_log` ga, qabul qilingani `qabul_tasdiq` ga reestr yozuvi bilan bir vaqtda tushadi.
- Bemor shu kunda ikkala registr va barcha muassasalardan qidiriladi.
- `baza/000_*` va `baza/001a_*` faqat sinov bazasi uchun. Amaldagi reestrda ularni ishga tushirmang.
