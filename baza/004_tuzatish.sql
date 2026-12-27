-- Xabarnomani har xodim o'zi yoqib-o'chiradi (katta shifoxonada 65 tagacha xodim bor).
alter table public.tezkor_xodim add column xabar boolean not null default true;
create or replace view public.tezkor_faol with (security_invoker = true) as
  select x.tg_id, coalesce(nullif(btrim(p.fio), ''), nullif(btrim(p.full_name), ''), x.fio) fio, p.viloyat, p.muassasa, p.id profil_id,
    m.mskt_bor, m.angiografiya_bor, x.xabar
  from public.tezkor_xodim x join public.profiles p on p.id = x.profil_id left join public.muassasalar m on m.nomi = p.muassasa
  where x.faol and btrim(p.muassasa) <> '' and btrim(p.viloyat) <> ''
    and (p.role = 'super_admin' or p.role in ('user', 'admin') and exists (select 1 from public.rol_ruxsatlari r where r.rol = p.role and r.amal = 'kiritish' and r.ruxsat));
create function public.tezkor_xabar_qoy(p_tg bigint, p_yoq boolean) returns jsonb language plpgsql set search_path = '' as $$
begin
  update public.tezkor_xodim set xabar = p_yoq where tg_id = p_tg and faol;
  return jsonb_build_object('xabar', p_yoq);
end $$;
create or replace function public.tezkor_hamkasblar(p_tg bigint) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(h.tg_id), '[]') from public.tezkor_faol x join public.tezkor_faol h
    on h.muassasa = x.muassasa and h.viloyat = x.viloyat and h.tg_id <> x.tg_id and h.xabar where x.tg_id = p_tg $$;
-- Yo'ldagi bemor xabari: hamma o'chirib qo'ygan bo'lsa, baribir hammaga boradi.
create or replace function public.tezkor_qabulchilar(p_tg bigint, p_bemor uuid) returns jsonb language sql stable set search_path = '' as $$
  with h as (select h.tg_id, h.xabar from public.tezkor_bemor b join public.tezkor_faol x on x.tg_id = p_tg and x.muassasa = b.muassasa and x.viloyat = b.viloyat
    join public.tezkor_faol h on h.muassasa = public.tezkor_jonli(b.id)->'d'->>'otkazilgan_muassasa'
    where b.id = p_bemor and exists (select 1 from public.tezkor_kelayotgan(h.muassasa) k where k.id = b.id))
  select coalesce(jsonb_agg(tg_id), '[]') from h where xabar or not exists (select 1 from h where xabar) $$;

-- Hamkasb shu bemorni oldinroq qabul qilgan bo'lsa, uning kartasi qaytadi (telefon keyingi yozuvlarni o'shanga ulaydi).
-- O'tkazish bekor qilingan yoki eskirgan bo'lsa ham bemor keldi: karta bog'lanmasdan ochiladi, vaqt yo'qolmaydi.
create or replace function public.tezkor_och(p_tg bigint, p_id uuid, p_tur text, p_yozuvlar jsonb, p_manba uuid) returns jsonb language plpgsql set search_path = '' as $$
declare x public.tezkor_faol; yangi boolean; m public.tezkor_bemor; c public.tezkor_bemor; s jsonb := '{}';
begin
  select * into x from public.tezkor_faol where tg_id = p_tg;
  if not found then raise exception 'TZ:Ruxsat yo''q.'; end if;
  if p_manba is not null and not exists (select 1 from public.tezkor_bemor where id = p_id) then
    select * into m from public.tezkor_bemor where id = p_manba for update;
    select * into c from public.tezkor_bemor where manba_id = p_manba and holat <> 'bekor' and muassasa = x.muassasa and viloyat = x.viloyat;
    if found then
      if c.holat <> 'ochiq' or c.tur <> p_tur then raise exception 'TZ:Bu bemorni hamkasbingiz qabul qilgan: %.', c.raqam; end if;
      return public.tezkor_holat(c.id) || jsonb_build_object('yangi', false);
    end if;
    if not exists (select 1 from public.tezkor_kelayotgan(x.muassasa) k where k.id = p_manba) then
      if not exists (select 1 from public.tezkor_yozuv where bemor_id = p_manba and kalit = 'otkazilgan_muassasa' and qiymat = x.muassasa) then raise exception 'TZ:Bu bemor sizga jo''natilmagan.'; end if;
      p_manba := null;
    else
      s := m.shaxs;
      if m.qabul_id is not null then execute format('select to_jsonb(t) from public.%I t where id = $1', m.tur || '_qabul') into s using m.qabul_id; end if;
      select coalesce(jsonb_object_agg(key, value), '{}') into s from jsonb_each_text(s) where value is not null
        and key in ('fio','tugilgan_sana','jins','vazn','boy','fuqarolik','chet_el_davlati','yashash_viloyat','yashash_tuman');
    end if;
  end if;
  insert into public.tezkor_bemor(id, raqam, tur, viloyat, muassasa, ochgan, manba_id, shaxs)
  select p_id, case p_tur when 'insult' then 'INS-' else 'INF-' end || lpad(n::text, greatest(4, length(n::text)), '0'), p_tur, x.viloyat, x.muassasa, p_tg, p_manba, s
  from nextval('public.tezkor_raqam') n on conflict (id) do nothing;
  yangi := found;
  return public.tezkor_yoz(p_tg, p_id, p_yozuvlar) || jsonb_build_object('yangi', yangi);
end $$;

-- Hech kim o'z shifoxonasini tekshirmaydi: uni viloyatning boshqa admini yoki respublika administratori tekshiradi.
create or replace function public.tezkor_nazorat_royxat(p_tg bigint, p_oy date) returns jsonb language plpgsql set search_path = '' as $$
declare d jsonb := public.tezkor_doira(p_tg);
begin
  if not coalesce((d->>'boshqaradi')::boolean, false) then raise exception 'TZ:Tekshirishni viloyat yoki respublika administratori o''tkazadi.'; end if;
  perform public.tezkor_oy_yopiqmi(p_oy);
  perform pg_advisory_xact_lock(hashtextextended('tezkor_nazorat' || p_oy, 0));
  insert into public.tezkor_nazorat(bemor_id, muassasa, viloyat, oy)
  select id, muassasa, viloyat, p_oy from (
    select b.id, b.muassasa, b.viloyat, row_number() over (partition by b.muassasa, b.viloyat order by random()) n,
      case when s.joyida * 2 < s.vaqtlar then 4 else 2 end - s.tanlangan kvota
    from public.tezkor_bemor b join jsonb_to_recordset(public.tezkor_sifat(p_tg, p_oy)) s(muassasa text, viloyat text, vaqtlar int, joyida int, tanlangan int) on s.muassasa = b.muassasa and s.viloyat = b.viloyat
    where b.holat = 'yakunlangan' and b.created_at >= p_oy::timestamp at time zone 'Asia/Tashkent' and b.created_at < (p_oy + interval '1 month') at time zone 'Asia/Tashkent'
      and not exists (select 1 from public.tezkor_nazorat z where z.bemor_id = b.id)) t where n <= kvota;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'raqam', b.raqam, 'tur', b.tur, 'muassasa', n.muassasa, 'kt_no', coalesce(i.kt_no, f.kt_no),
      'kun', (coalesce(i.qabul_vaqt, f.qabul_vaqt) at time zone 'Asia/Tashkent')::date, 'kalitlar', (select jsonb_agg(k) from jsonb_object_keys(public.tezkor_jonli(b.id)->'vaqt') k), 'natija', n.natija, 'izoh', n.izoh)
      order by n.tekshirildi nulls first, n.muassasa, n.id), '[]')
    from public.tezkor_nazorat n join public.tezkor_muassasalar(p_tg) m on m.nomi = n.muassasa and m.viloyat = n.viloyat join public.tezkor_bemor b on b.id = n.bemor_id
      left join public.insult_qabul i on b.tur = 'insult' and i.id = b.qabul_id left join public.infarkt_qabul f on b.tur = 'infarkt' and f.id = b.qabul_id
    where n.oy = p_oy and n.muassasa is distinct from d->>'muassasa');
end $$;
-- Hujjatda faqat soat:daqiqa bor: ilovadagi vaqtga eng yaqin kun olinadi (yarim tunda 23:58 va 00:02 orasi 4 daqiqa).
create or replace function public.tezkor_nazorat_yoz(p_tg bigint, p_id bigint, p_qogoz jsonb, p_izoh text) returns jsonb language plpgsql set search_path = '' as $$
declare n public.tezkor_nazorat; v jsonb; j jsonb; d jsonb := public.tezkor_doira(p_tg);
begin
  select z.* into n from public.tezkor_nazorat z join public.tezkor_muassasalar(p_tg) m on m.nomi = z.muassasa and m.viloyat = z.viloyat where z.id = p_id for update of z;
  if not found or not (d->>'boshqaradi')::boolean then raise exception 'TZ:Tekshiruv topilmadi yoki ruxsat yo''q.'; end if;
  if n.muassasa = d->>'muassasa' then raise exception 'TZ:O''z shifoxonangizni boshqa administrator tekshiradi.'; end if;
  if n.tekshirildi is not null then raise exception 'TZ:Bu bemor allaqachon tekshirilgan.'; end if;
  v := public.tezkor_jonli(n.bemor_id)->'vaqt';
  if exists (select 1 from jsonb_object_keys(v) k where not p_qogoz ? k) then raise exception 'TZ:Har bir bosqichni to''ldiring yoki "Hujjatda yo''q" deb belgilang.'; end if;
  select jsonb_agg(jsonb_build_object('kalit', k, 'ilova', t, 'qogoz', q, 'farq', round(extract(epoch from date_trunc('minute', t) - q) / 60)) order by t) into j from (
    select k, t, (select c from (select ((t at time zone 'Asia/Tashkent')::date + i + (p_qogoz->>k)::time) at time zone 'Asia/Tashkent' c from generate_series(-1, 1) i) l order by abs(extract(epoch from c - t)) limit 1) q
    from (select k, (v->k->>'t')::timestamptz t from jsonb_object_keys(v) k) a) s;
  update public.tezkor_nazorat set tekshirgan = (d->>'profil_id')::uuid, tekshirildi = now(), natija = j, izoh = p_izoh,
    jami = jsonb_array_length(j), mos = (select count(*) from jsonb_array_elements(j) e where abs((e->>'farq')::numeric) <= 5) where id = p_id;
  return jsonb_build_object('natija', j);
end $$;
revoke all on function public.tezkor_xabar_qoy(bigint, boolean) from public, anon, authenticated;
grant execute on function public.tezkor_xabar_qoy(bigint, boolean) to service_role;
