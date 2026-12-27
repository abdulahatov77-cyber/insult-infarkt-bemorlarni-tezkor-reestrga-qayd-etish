-- Xodim reestrdagi hisobiga bog'lanadi: muassasa, viloyat va yozish huquqi har safar reestrdan olinadi.
drop index if exists public.tezkor_bemor_muassasa_viloyat_idx;
create index tezkor_bemor_ochiq on public.tezkor_bemor(muassasa, viloyat) where holat = 'ochiq';
delete from public.tezkor_kod;
alter table public.tezkor_kod drop column fio, drop column telefon, drop column viloyat, drop column muassasa, alter column profil_id set not null;
alter table public.tezkor_xodim drop column telefon, drop column viloyat, drop column muassasa, alter column profil_id set not null;

-- Faqat reestrda faol va "kiritish" huquqi bor xodimlar (rahbar va tasdiqlanmagan hisob kirmaydi).
create view public.tezkor_faol with (security_invoker = true) as
  select x.tg_id, coalesce(nullif(btrim(p.fio), ''), nullif(btrim(p.full_name), ''), x.fio) fio, p.viloyat, p.muassasa, p.id profil_id,
    m.mskt_bor, m.angiografiya_bor
  from public.tezkor_xodim x join public.profiles p on p.id = x.profil_id left join public.muassasalar m on m.nomi = p.muassasa
  where x.faol and btrim(p.muassasa) <> '' and btrim(p.viloyat) <> ''
    and (p.role = 'super_admin' or p.role in ('user', 'admin') and exists (select 1 from public.rol_ruxsatlari r where r.rol = p.role and r.amal = 'kiritish' and r.ruxsat));
revoke all on public.tezkor_faol from public, anon, authenticated; grant select on public.tezkor_faol to service_role;

create or replace function public.tezkor_xodim_ol(p_tg bigint) returns jsonb language sql stable set search_path = '' as $$
  select to_jsonb(x) from public.tezkor_faol x where tg_id = p_tg $$;

create or replace function public.tezkor_kod_ishlat(p_hash text, p_tg bigint) returns jsonb language plpgsql set search_path = '' as $$
declare k public.tezkor_kod; x jsonb;
begin
  perform pg_advisory_xact_lock(p_tg);
  if (select count(*) from public.tezkor_urinish where tg_id = p_tg and vaqt > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('xato', 'Urinishlar ko''p. Bir soatdan keyin qayta urining.'); end if;
  update public.tezkor_kod set ishlatilgan = now()
    where kod_hash = p_hash and ishlatilgan is null and muddat > now() returning * into k;
  if not found then
    insert into public.tezkor_urinish(tg_id) values (p_tg);
    return jsonb_build_object('xato', 'Kod noto''g''ri yoki muddati o''tgan.'); end if;
  insert into public.tezkor_xodim(tg_id, fio, profil_id)
    select p_tg, coalesce(nullif(btrim(p.fio), ''), p.full_name, 'Xodim'), p.id from public.profiles p where p.id = k.profil_id
  on conflict (tg_id) do update set fio = excluded.fio, profil_id = excluded.profil_id, faol = true;
  x := public.tezkor_xodim_ol(p_tg);
  return coalesce(x, jsonb_build_object('xato', 'Kod qabul qilindi, lekin reestr hisobingizda bemor kiritish huquqi yo''q. Mas''ulga murojaat qiling.'));
end $$;

create or replace function public.tezkor_tekshir(p_tg bigint, p_bemor uuid) returns void language plpgsql set search_path = '' as $$
declare h text;
begin
  select b.holat into h from public.tezkor_bemor b where b.id = p_bemor
    and exists (select 1 from public.tezkor_faol x where x.tg_id = p_tg and x.muassasa = b.muassasa and x.viloyat = b.viloyat) for update of b;
  if not found then raise exception 'TZ:Bemor topilmadi yoki ruxsat yo''q.'; end if;
  if h <> 'ochiq' then raise exception 'TZ:Bu karta yopilgan.'; end if;
end $$;

create or replace function public.tezkor_och(p_tg bigint, p_id uuid, p_tur text, p_yozuvlar jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare x public.tezkor_faol; yangi boolean;
begin
  select * into x from public.tezkor_faol where tg_id = p_tg;
  if not found then raise exception 'TZ:Ruxsat yo''q.'; end if;
  insert into public.tezkor_bemor(id, raqam, tur, viloyat, muassasa, ochgan)
  select p_id, case p_tur when 'insult' then 'INS-' else 'INF-' end || lpad(n::text, greatest(4, length(n::text)), '0'), p_tur, x.viloyat, x.muassasa, p_tg
  from nextval('public.tezkor_raqam') n on conflict (id) do nothing;
  yangi := found;
  return public.tezkor_yoz(p_tg, p_id, p_yozuvlar) || jsonb_build_object('yangi', yangi);
end $$;

create or replace function public.tezkor_royxat(p_tg bigint) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(public.tezkor_holat(b.id) order by b.created_at desc), '[]')
  from public.tezkor_bemor b join public.tezkor_faol x on x.tg_id = p_tg and x.muassasa = b.muassasa and x.viloyat = b.viloyat
  where b.holat = 'ochiq' $$;

create or replace function public.tezkor_hamkasblar(p_tg bigint) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(h.tg_id), '[]') from public.tezkor_faol x join public.tezkor_faol h
    on h.muassasa = x.muassasa and h.viloyat = x.viloyat and h.tg_id <> x.tg_id where x.tg_id = p_tg $$;

-- Tanlov ro'yxatlari: shu muassasa shifokorlari (oxirgi ishlatilgan telefoni bilan) va barcha muassasalar.
create function public.tezkor_malumot(p_tg bigint) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'shifokorlar', (select coalesce(jsonb_agg(jsonb_build_object('fio', s.fio, 'tel', (
        select q.shifokor_tel from (
          (select shifokor_tel, created_at from public.insult_qabul where muassasa = x.muassasa and shifokor_fio = s.fio and shifokor_tel <> '' order by created_at desc limit 1)
          union all
          (select shifokor_tel, created_at from public.infarkt_qabul where muassasa = x.muassasa and shifokor_fio = s.fio and shifokor_tel <> '' order by created_at desc limit 1)) q
        order by q.created_at desc limit 1)) order by s.fio), '[]')
      from (select distinct public.kirill_lotin(coalesce(nullif(btrim(p.fio), ''), p.full_name)) fio from public.profiles p
        where p.muassasa = x.muassasa and p.viloyat = x.viloyat and p.role in ('user', 'admin') and coalesce(nullif(btrim(p.fio), ''), nullif(btrim(p.full_name), '')) is not null) s),
    'muassasalar', (select coalesce(jsonb_agg(jsonb_build_object('nomi', m.nomi, 'viloyat', m.viloyat, 'mskt', m.mskt_bor, 'angio', m.angiografiya_bor)
        order by (m.viloyat is distinct from x.viloyat), m.nomi), '[]') from public.muassasalar m where m.nomi <> x.muassasa))
  from public.tezkor_faol x where x.tg_id = p_tg $$;

create function public.tezkor_ism(s text) returns text language sql stable set search_path = '' as $$
  select lower(regexp_replace(translate(public.kirill_lotin(s), 'ʻʼ‘’`´', ''''''''''''''), '\s+', ' ', 'g')) $$;

-- Reestrga yozish. Takroriy bemor barcha muassasa va ikkala registrda qidiriladi (reestr formasidagi kabi).
-- {tasdiq: matn} qaytsa hech narsa yozilmagan: xodim tasdiqlagach p_tasdiq = true bilan qayta chaqiriladi.
drop function public.tezkor_yakunla(bigint, uuid, jsonb);
create function public.tezkor_yakunla(p_tg bigint, p_bemor uuid, p_qator jsonb, p_otkazish timestamptz, p_tasdiq boolean) returns jsonb language plpgsql set search_path = '' as $$
declare b public.tezkor_bemor; x public.tezkor_faol; m public.muassasalar; r record; q jsonb; jadval text; ustun text; yid uuid; ism text; kun timestamptz; ga text; davomi boolean := false;
begin
  perform public.tezkor_tekshir(p_tg, p_bemor);
  select * into b from public.tezkor_bemor where id = p_bemor;
  select * into x from public.tezkor_faol where tg_id = p_tg;
  jadval := b.tur || '_qabul';
  q := p_qator || jsonb_build_object('viloyat', b.viloyat, 'muassasa', b.muassasa, 'user_id', x.profil_id);
  ga := q->>'otkazilgan_muassasa';
  if ga is not null then
    if ga = b.muassasa then raise exception 'TZ:Bemorni o''z muassasangizga o''tkazib bo''lmaydi.'; end if;
    select * into m from public.muassasalar where nomi = ga;
    if found and q->>'muolaja_turi' ilike '%MSKT%' and not m.mskt_bor then raise exception 'TZ:Tanlangan muassasada MSKT yo''q: %', ga; end if;
    if found and q->>'muolaja_turi' ~* 'angiograf|KAG|endovaskul' and not m.angiografiya_bor then raise exception 'TZ:Tanlangan muassasada angiografiya yo''q: %', ga; end if;
  end if;

  ism := public.tezkor_ism(q->>'fio');
  kun := date_trunc('day', (q->>'qabul_vaqt')::timestamptz at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent';
  perform pg_advisory_xact_lock(hashtextextended(ism || kun::text, 0));
  select * into r from (
    select id, kt_no, fio, tugilgan_yil, muassasa, status, 'insult' registr, public.tezkor_ism(fio) i from public.insult_qabul where qabul_vaqt >= kun and qabul_vaqt < kun + interval '1 day'
    union all
    select id, kt_no, fio, tugilgan_yil, muassasa, status, 'infarkt', public.tezkor_ism(fio) from public.infarkt_qabul where qabul_vaqt >= kun and qabul_vaqt < kun + interval '1 day') s
  where i = ism and tugilgan_yil = q->>'tugilgan_yil'
     or s.muassasa = b.muassasa and split_part(i, ' ', 1) = split_part(ism, ' ', 1) and split_part(i, ' ', 2) = split_part(ism, ' ', 2)
  order by (i = ism and tugilgan_yil = q->>'tugilgan_yil' and not (status = 'otkazildi' and s.muassasa <> b.muassasa)) desc nulls last, (i = ism and tugilgan_yil = q->>'tugilgan_yil') desc nulls last limit 1;
  if found then
    if r.i = ism and r.tugilgan_yil = q->>'tugilgan_yil' then
      davomi := r.status = 'otkazildi' and r.muassasa <> b.muassasa;
      if davomi is not true then raise exception 'TZ:Bu bemor shu kunda reestrga kiritilgan: %, kasallik tarixi №%.', r.muassasa, r.kt_no; end if;
    end if;
    if not p_tasdiq then
      return jsonb_build_object('tasdiq', case when davomi then format('Bu bemor bugun %s muassasasidan o''tkazilgan (kasallik tarixi №%s). Shu bemorning davomimi?', r.muassasa, r.kt_no)
        else format('Bugun shu ism bilan bemor kiritilgan: %s, kasallik tarixi №%s. Bu boshqa bemormi?', r.fio, r.kt_no) end);
    end if;
    if davomi and coalesce(q->>'yuborgan_muassasa', '') = '' then q := q || jsonb_build_object('yuborgan_muassasa', r.muassasa); end if;
  end if;

  select string_agg(quote_ident(k), ',') into ustun from jsonb_object_keys(q) k;
  begin
    execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1) returning id', jadval, ustun, ustun, jadval)
      into yid using q;
  exception when unique_violation then raise exception 'TZ:Bu kasallik tarixi raqami band.'; end;
  if ga is not null then
    insert into public.transfer_log(kt_no, qabul_id, muassasa_dan, muassasa_ga, sana, vaqt)
      values (q->>'kt_no', yid, b.muassasa, ga, (p_otkazish at time zone 'Asia/Tashkent')::date, (p_otkazish at time zone 'Asia/Tashkent')::time(0));
  end if;
  if davomi then
    insert into public.transfer_log(kt_no, qabul_id, muassasa_dan, muassasa_ga, sana, vaqt)
      select r.kt_no, r.id, r.muassasa, b.muassasa, (v at time zone 'Asia/Tashkent')::date, (v at time zone 'Asia/Tashkent')::time(0) from (select (q->>'qabul_vaqt')::timestamptz v) t
      where not exists (select 1 from public.transfer_log l where l.kt_no = r.kt_no and (l.qabul_id = r.id or l.qabul_id is null) and l.muassasa_ga = b.muassasa);
    insert into public.qabul_tasdiq(manba_kt_no, manba_qabul_id, registr_turi, qabul_muassasa, yangi_kt_no, sabab, qabul_qilgan)
      values (r.kt_no, case when r.registr = b.tur then r.id end, b.tur, b.muassasa, q->>'kt_no', 'qabul_qilindi', x.profil_id) on conflict do nothing;
  end if;
  update public.tezkor_bemor set holat = 'yakunlangan', qabul_id = yid, shaxs = '{}' where id = p_bemor;
  return jsonb_build_object('raqam', b.raqam, 'qabul_id', yid);
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where pronamespace = 'public'::regnamespace and proname like 'tezkor\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop; end $$;
