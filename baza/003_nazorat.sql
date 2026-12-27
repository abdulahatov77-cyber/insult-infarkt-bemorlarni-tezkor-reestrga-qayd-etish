-- Yo'ldagi bemor, QR nuqtalar, sifat hisoboti, tanlab tekshirish, oylik tasdiq, xodimni ulash.
alter table public.tezkor_bemor add column manba_id uuid references public.tezkor_bemor;
create unique index tezkor_bemor_manba on public.tezkor_bemor(manba_id) where holat <> 'bekor';
create index tezkor_bemor_oy on public.tezkor_bemor(created_at);
create index tezkor_yozuv_ga on public.tezkor_yozuv(qiymat) where kalit = 'otkazilgan_muassasa';
alter table public.tezkor_yozuv drop constraint tezkor_yozuv_manba_check, add constraint tezkor_yozuv_manba_check
  check (manba in ('tugma','matn','kechikib','oflayn','avtomatik','qr'));
create table public.tezkor_nuqta(kod text primary key, muassasa text not null, viloyat text not null, nuqta text not null, kalitlar text[] not null,
  created_at timestamptz not null default now(), unique (muassasa, viloyat, nuqta));
create table public.tezkor_masul(muassasa text not null, viloyat text not null, profil_id uuid not null, tayinlagan uuid not null,
  created_at timestamptz not null default now(), primary key (muassasa, viloyat));
create table public.tezkor_oy(muassasa text not null, viloyat text not null, oy date not null, profil_id uuid not null, izoh text,
  created_at timestamptz not null default now(), primary key (muassasa, viloyat, oy));
create table public.tezkor_nazorat(id bigint generated always as identity primary key, bemor_id uuid not null unique references public.tezkor_bemor,
  muassasa text not null, viloyat text not null, oy date not null, created_at timestamptz not null default now(),
  tekshirgan uuid, tekshirildi timestamptz, natija jsonb, jami int, mos int, izoh text);
create index on public.tezkor_nazorat(oy, muassasa, viloyat);

-- Kim nimani ko'radi: rahbar va super_admin respublikani, admin viloyatini, qolganlar o'z muassasasini.
create function public.tezkor_doira(p_tg bigint) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('fio', coalesce(nullif(btrim(p.fio), ''), nullif(btrim(p.full_name), ''), x.fio), 'rol', p.role, 'profil_id', p.id,
    'viloyat', p.viloyat, 'muassasa', p.muassasa, 'daraja', case p.role when 'super_admin' then 'respublika' when 'rahbar' then 'respublika' when 'admin' then 'viloyat' else 'muassasa' end,
    'boshqaradi', p.role in ('admin', 'super_admin'), 'yozadi', exists (select 1 from public.tezkor_faol f where f.tg_id = p_tg),
    'masul', exists (select 1 from public.tezkor_masul m where m.profil_id = p.id and m.muassasa = p.muassasa and m.viloyat = p.viloyat))
  from public.tezkor_xodim x join public.profiles p on p.id = x.profil_id where x.tg_id = p_tg and x.faol and p.role <> 'pending' $$;
create function public.tezkor_muassasalar(p_tg bigint) returns table(nomi text, viloyat text) language sql stable set search_path = '' as $$
  select m.nomi, m.viloyat from public.muassasalar m, public.tezkor_doira(p_tg) d
  where d->>'daraja' = 'respublika' or d->>'viloyat' = m.viloyat and (d->>'daraja' = 'viloyat' or d->>'muassasa' = m.nomi) $$;
-- Boshqarish huquqi: admin o'z viloyatida, mas'ul o'z muassasasida. Muassasa viloyatini qaytaradi.
create function public.tezkor_boshqar(p_tg bigint, p_muassasa text, p_faqat_admin boolean) returns text language plpgsql stable set search_path = '' as $$
declare d jsonb := public.tezkor_doira(p_tg); v text;
begin
  select viloyat into v from public.tezkor_muassasalar(p_tg) where nomi = p_muassasa;
  if v is null or not ((d->>'boshqaradi')::boolean or not p_faqat_admin and (d->>'masul')::boolean) then raise exception 'TZ:Bu amal uchun huquqingiz yo''q.'; end if;
  return v;
end $$;

create or replace function public.tezkor_kod_ishlat(p_hash text, p_tg bigint) returns jsonb language plpgsql set search_path = '' as $$
declare k public.tezkor_kod;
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
  return coalesce(public.tezkor_doira(p_tg), jsonb_build_object('xato', 'Kod qabul qilindi, lekin reestr hisobingiz hali tasdiqlanmagan. Mas''ulga murojaat qiling.'));
end $$;
create function public.tezkor_xodimlar(p_tg bigint, p_muassasa text) returns jsonb language plpgsql stable set search_path = '' as $$
declare v text := public.tezkor_boshqar(p_tg, p_muassasa, false);
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'fio', coalesce(nullif(btrim(p.fio), ''), p.full_name, 'Ismsiz hisob'), 'rol', p.role,
      'telefonlar', (select count(*) from public.tezkor_xodim x where x.profil_id = p.id and x.faol),
      'masul', exists (select 1 from public.tezkor_masul m where m.profil_id = p.id and m.muassasa = p_muassasa and m.viloyat = v)) order by coalesce(p.fio, p.full_name)), '[]')
    from public.profiles p where p.muassasa = p_muassasa and p.viloyat = v and p.role in ('user', 'admin'));
end $$;
-- Ulanish kodi: mas'ul faqat oddiy xodimga, super_admin adminlarga ham beradi.
create function public.tezkor_kod_yarat(p_tg bigint, p_profil uuid, p_hash text) returns jsonb language plpgsql set search_path = '' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = p_profil;
  perform public.tezkor_boshqar(p_tg, p.muassasa, false);
  if p.role <> 'user' and public.tezkor_doira(p_tg)->>'rol' <> 'super_admin' then raise exception 'TZ:Bu hisobga kodni faqat respublika administratori beradi.'; end if;
  delete from public.tezkor_kod where profil_id = p_profil and ishlatilgan is null;
  insert into public.tezkor_kod(kod_hash, profil_id) values (p_hash, p_profil);
  return jsonb_build_object('ok', true);
end $$;
create function public.tezkor_uz(p_tg bigint, p_profil uuid) returns jsonb language plpgsql set search_path = '' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = p_profil;
  perform public.tezkor_boshqar(p_tg, p.muassasa, false);
  if p.role <> 'user' and public.tezkor_doira(p_tg)->>'rol' <> 'super_admin' then raise exception 'TZ:Bu hisobni faqat respublika administratori uzadi.'; end if;
  update public.tezkor_xodim set faol = false where profil_id = p_profil;
  delete from public.tezkor_kod where profil_id = p_profil and ishlatilgan is null;
  return jsonb_build_object('ok', true);
end $$;
create function public.tezkor_masul_qoy(p_tg bigint, p_muassasa text, p_profil uuid) returns jsonb language plpgsql set search_path = '' as $$
declare v text := public.tezkor_boshqar(p_tg, p_muassasa, true);
begin
  if not exists (select 1 from public.profiles where id = p_profil and muassasa = p_muassasa and viloyat = v and role in ('user', 'admin')) then raise exception 'TZ:Xodim bu muassasada ishlamaydi.'; end if;
  insert into public.tezkor_masul(muassasa, viloyat, profil_id, tayinlagan) values (p_muassasa, v, p_profil, (public.tezkor_doira(p_tg)->>'profil_id')::uuid)
  on conflict (muassasa, viloyat) do update set profil_id = excluded.profil_id, tayinlagan = excluded.tayinlagan, created_at = now();
  return jsonb_build_object('ok', true);
end $$;
-- QR nuqtalar: xona eshigidagi kod. p_yangi: eski varaqlar bekor qilinib, yangi kodlar beriladi.
create function public.tezkor_nuqtalar(p_tg bigint, p_muassasa text, p_nuqtalar jsonb, p_yangi boolean) returns jsonb language plpgsql set search_path = '' as $$
declare v text := public.tezkor_boshqar(p_tg, p_muassasa, false);
begin
  if p_yangi then delete from public.tezkor_nuqta where muassasa = p_muassasa and viloyat = v; end if;
  insert into public.tezkor_nuqta(kod, muassasa, viloyat, nuqta, kalitlar)
    select replace(gen_random_uuid()::text, '-', ''), p_muassasa, v, e.key, array(select jsonb_array_elements_text(e.value)) from jsonb_each(p_nuqtalar) e
  on conflict (muassasa, viloyat, nuqta) do nothing;
  return (select jsonb_object_agg(nuqta, kod) from public.tezkor_nuqta where muassasa = p_muassasa and viloyat = v);
end $$;

create function public.tezkor_jonli(p_id uuid) returns jsonb language sql stable set search_path = '' as $$
  with j as (select distinct on (tur, kalit) * from public.tezkor_yozuv y where bemor_id = p_id and tur <> 'bekor'
    and not exists (select 1 from public.tezkor_yozuv b where b.bekor_id = y.id) order by tur, kalit, id desc)
  select jsonb_build_object('vaqt', coalesce((select jsonb_object_agg(kalit, jsonb_build_object('t', voqea, 'at', kiritilgan, 'manba', manba)) from j where tur = 'vaqt'), '{}'),
    'd', coalesce((select jsonb_object_agg(kalit, qiymat) from j where tur = 'natija'), '{}')) $$;
create or replace function public.tezkor_holat(p_id uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', b.id, 'raqam', b.raqam, 'tur', b.tur, 'holat', b.holat, 'shaxs', b.shaxs,
    'oldingi', (select public.tezkor_jonli(m.id) || jsonb_build_object('raqam', m.raqam, 'muassasa', m.muassasa) from public.tezkor_bemor m where m.id = b.manba_id),
    'tarix', coalesce((select jsonb_agg(jsonb_build_object('tur', y.tur, 'kalit', y.kalit, 'qiymat', y.qiymat, 't', y.voqea,
        'at', y.kiritilgan, 'manba', y.manba, 'kim', x.fio) order by y.id) from public.tezkor_yozuv y join public.tezkor_xodim x using (tg_id) where y.bemor_id = b.id), '[]'))
    || public.tezkor_jonli(b.id)
  from public.tezkor_bemor b where b.id = p_id $$;
-- Shu muassasaga jo'natilgan, hali qabul qilinmagan bemorlar (ismsiz).
create function public.tezkor_kelayotgan(p_muassasa text) returns table(id uuid, j jsonb) language sql stable set search_path = '' as $$
  select b.id, h.j || jsonb_build_object('id', b.id, 'raqam', b.raqam, 'tur', b.tur, 'muassasa', b.muassasa)
  from (select distinct bemor_id from public.tezkor_yozuv where kalit = 'otkazilgan_muassasa' and qiymat = p_muassasa and kiritilgan > now() - interval '3 days') s
  join public.tezkor_bemor b on b.id = s.bemor_id and b.holat <> 'bekor' and b.muassasa <> p_muassasa
  cross join lateral (select public.tezkor_jonli(b.id) j) h
  where h.j->'d'->>'otkazilgan_muassasa' = p_muassasa and (h.j->'vaqt'->'otkazish_vaqti'->>'t')::timestamptz > now() - interval '24 hours'
    and not exists (select 1 from public.tezkor_bemor c where c.manba_id = b.id and c.holat <> 'bekor')
    and not exists (select 1 from public.qabul_tasdiq t where t.manba_qabul_id = b.qabul_id) $$;
create function public.tezkor_yolda(p_tg bigint) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(k.j order by k.j->'vaqt'->'otkazish_vaqti'->>'t'), '[]') from public.tezkor_faol x, public.tezkor_kelayotgan(x.muassasa) k where x.tg_id = p_tg $$;
create function public.tezkor_qabulchilar(p_tg bigint, p_bemor uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(h.tg_id), '[]') from public.tezkor_bemor b join public.tezkor_faol x on x.tg_id = p_tg and x.muassasa = b.muassasa and x.viloyat = b.viloyat
    join public.tezkor_faol h on h.muassasa = public.tezkor_jonli(b.id)->'d'->>'otkazilgan_muassasa'
  where b.id = p_bemor and exists (select 1 from public.tezkor_kelayotgan(h.muassasa) k where k.id = b.id) $$;

-- QR kodi shu muassasa va shu bosqichga tegishli bo'lmasa, vaqt oddiy tugma sifatida yoziladi (vaqt yo'qolmaydi).
create or replace function public.tezkor_yoz(p_tg bigint, p_bemor uuid, p_yozuvlar jsonb) returns jsonb language plpgsql set search_path = '' as $$
begin
  perform public.tezkor_tekshir(p_tg, p_bemor);
  if exists (select 1 from jsonb_array_elements(p_yozuvlar) e where coalesce((e->>'yosh_ms')::numeric, 0) not between 0 and 86400000)
    then raise exception 'TZ:Vaqt kelajakda yoki 24 soatdan eski.'; end if;
  insert into public.tezkor_yozuv(sorov, bemor_id, tur, kalit, qiymat, voqea, manba, tg_id)
  select (e->>'sorov')::uuid, p_bemor, e->>'tur', e->>'kalit', e->>'qiymat',
    case when e->>'tur' = 'vaqt' then clock_timestamp() - make_interval(secs => coalesce((e->>'yosh_ms')::numeric, 0)::float8 / 1000) end,
    case when e->>'manba' = 'qr' and not (e->>'tur' = 'vaqt' and exists (select 1 from public.tezkor_nuqta q join public.tezkor_bemor b on b.id = p_bemor
      where q.kod = e->>'qr' and q.muassasa = b.muassasa and q.viloyat = b.viloyat and e->>'kalit' = any(q.kalitlar))) then 'tugma' else e->>'manba' end, p_tg
  from jsonb_array_elements(p_yozuvlar) with ordinality t(e, n) order by n
  on conflict (sorov) do nothing;
  return public.tezkor_holat(p_bemor);
end $$;

-- p_manba: yo'ldagi bemor qabul qilinsa, shaxsiy ma'lumoti jo'natgan muassasa kartasidan (yoki reestr yozuvidan) ko'chadi.
drop function public.tezkor_och(bigint, uuid, text, jsonb);
create function public.tezkor_och(p_tg bigint, p_id uuid, p_tur text, p_yozuvlar jsonb, p_manba uuid) returns jsonb language plpgsql set search_path = '' as $$
declare x public.tezkor_faol; yangi boolean; m public.tezkor_bemor; s jsonb := '{}';
begin
  select * into x from public.tezkor_faol where tg_id = p_tg;
  if not found then raise exception 'TZ:Ruxsat yo''q.'; end if;
  if p_manba is not null and not exists (select 1 from public.tezkor_bemor where id = p_id) then
    select * into m from public.tezkor_bemor where id = p_manba for update;
    if not exists (select 1 from public.tezkor_kelayotgan(x.muassasa) k where k.id = p_manba) then raise exception 'TZ:Bu bemorni hamkasbingiz qabul qilgan yoki o''tkazish bekor bo''lgan.'; end if;
    s := m.shaxs;
    if m.qabul_id is not null then execute format('select to_jsonb(t) from public.%I t where id = $1', m.tur || '_qabul') into s using m.qabul_id; end if;
    select coalesce(jsonb_object_agg(key, value), '{}') into s from jsonb_each_text(s) where value is not null
      and key in ('fio','tugilgan_sana','jins','vazn','boy','fuqarolik','chet_el_davlati','yashash_viloyat','yashash_tuman');
  end if;
  insert into public.tezkor_bemor(id, raqam, tur, viloyat, muassasa, ochgan, manba_id, shaxs)
  select p_id, case p_tur when 'insult' then 'INS-' else 'INF-' end || lpad(n::text, greatest(4, length(n::text)), '0'), p_tur, x.viloyat, x.muassasa, p_tg, p_manba, s
  from nextval('public.tezkor_raqam') n on conflict (id) do nothing;
  yangi := found;
  return public.tezkor_yoz(p_tg, p_id, p_yozuvlar) || jsonb_build_object('yangi', yangi);
end $$;

create or replace function public.tezkor_yakunla(p_tg bigint, p_bemor uuid, p_qator jsonb, p_otkazish timestamptz, p_tasdiq boolean) returns jsonb language plpgsql set search_path = '' as $$
declare b public.tezkor_bemor; x public.tezkor_faol; m public.muassasalar; r record; q jsonb; jadval text; ustun text; yid uuid; ism text; kun timestamptz; ga text;
  aynan boolean := false; davomi boolean := false; ketgan boolean := false; oldin public.tezkor_bemor; keyin public.tezkor_bemor; kt text;
begin
  perform public.tezkor_tekshir(p_tg, p_bemor);
  select * into b from public.tezkor_bemor where id = p_bemor;
  select * into x from public.tezkor_faol where tg_id = p_tg;
  select * into oldin from public.tezkor_bemor where id = b.manba_id;
  select * into keyin from public.tezkor_bemor where manba_id = b.id and holat = 'yakunlangan';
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
  -- Yo'ldagi bemor orqali bog'langan yozuvlar takror hisoblanmaydi
  select * into r from (
    select id, kt_no, fio, tugilgan_yil, muassasa, status, 'insult' registr, public.tezkor_ism(fio) i from public.insult_qabul where qabul_vaqt >= kun and qabul_vaqt < kun + interval '1 day'
    union all
    select id, kt_no, fio, tugilgan_yil, muassasa, status, 'infarkt', public.tezkor_ism(fio) from public.infarkt_qabul where qabul_vaqt >= kun and qabul_vaqt < kun + interval '1 day') s
  where (i = ism and tugilgan_yil = q->>'tugilgan_yil'
     or s.muassasa = b.muassasa and split_part(i, ' ', 1) = split_part(ism, ' ', 1) and split_part(i, ' ', 2) = split_part(ism, ' ', 2))
    and s.id is distinct from oldin.qabul_id and s.id is distinct from keyin.qabul_id
  order by (i = ism and tugilgan_yil = q->>'tugilgan_yil' and not (status = 'otkazildi' and s.muassasa <> b.muassasa)) desc nulls last, (i = ism and tugilgan_yil = q->>'tugilgan_yil') desc nulls last limit 1;
  if found then
    aynan := r.i = ism and r.tugilgan_yil = q->>'tugilgan_yil';
    if aynan then
      davomi := r.status = 'otkazildi' and r.muassasa <> b.muassasa;
      ketgan := not coalesce(davomi, false) and ga is not null and r.muassasa = ga;
      if davomi is not true and not ketgan then raise exception 'TZ:Bu bemor shu kunda reestrga kiritilgan: %, kasallik tarixi №%.', r.muassasa, r.kt_no; end if;
    end if;
    if not p_tasdiq then
      return jsonb_build_object('tasdiq', case when davomi then format('Bu bemor bugun %s muassasasidan o''tkazilgan (kasallik tarixi №%s). Shu bemorning davomimi?', r.muassasa, r.kt_no)
        when ketgan then format('Bu bemorni %s allaqachon qabul qilgan (kasallik tarixi №%s). Siz jo''natgan bemor shumi?', r.muassasa, r.kt_no)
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
  if ketgan then
    insert into public.qabul_tasdiq(manba_kt_no, manba_qabul_id, registr_turi, qabul_muassasa, yangi_kt_no, sabab, qabul_qilgan)
      values (q->>'kt_no', yid, r.registr, r.muassasa, r.kt_no, 'qabul_qilindi', x.profil_id) on conflict do nothing;
  end if;
  if oldin.qabul_id is not null then
    execute format('select kt_no from public.%I where id = $1', oldin.tur || '_qabul') into kt using oldin.qabul_id;
    insert into public.qabul_tasdiq(manba_kt_no, manba_qabul_id, registr_turi, qabul_muassasa, yangi_kt_no, sabab, qabul_qilgan)
      values (kt, case when oldin.tur = b.tur then oldin.qabul_id end, b.tur, b.muassasa, q->>'kt_no', 'qabul_qilindi', x.profil_id) on conflict do nothing;
  end if;
  if keyin.qabul_id is not null then
    execute format('select kt_no from public.%I where id = $1', keyin.tur || '_qabul') into kt using keyin.qabul_id;
    insert into public.qabul_tasdiq(manba_kt_no, manba_qabul_id, registr_turi, qabul_muassasa, yangi_kt_no, sabab, qabul_qilgan)
      values (q->>'kt_no', case when keyin.tur = b.tur then yid end, keyin.tur, keyin.muassasa, kt, 'qabul_qilindi', x.profil_id) on conflict do nothing;
  end if;
  update public.tezkor_bemor set holat = 'yakunlangan', qabul_id = yid, shaxs = '{}' where id = p_bemor;
  return jsonb_build_object('raqam', b.raqam, 'qabul_id', yid);
end $$;

-- Oylik sifat, muassasalar bo'yicha. Vaqt "joyida" = kechikmagan, ketma-ket bosilmagan, internetsiz emas (yoki QR bilan).
create function public.tezkor_sifat(p_tg bigint, p_oy date) returns jsonb language sql stable set search_path = '' as $$
  with o as (select p_oy::timestamp at time zone 'Asia/Tashkent' a, (p_oy + interval '1 month') at time zone 'Asia/Tashkent' z),
  m as (select * from public.tezkor_muassasalar(p_tg)),
  b as (select b.* from public.tezkor_bemor b join m on m.nomi = b.muassasa and m.viloyat = b.viloyat, o where b.created_at >= o.a and b.created_at < o.z and b.holat <> 'bekor'),
  v as (select distinct on (y.bemor_id, y.kalit) y.id, y.bemor_id, y.kalit, y.voqea, y.kiritilgan, y.manba, b.muassasa, b.viloyat, count(*) over (partition by y.bemor_id, y.kalit) n
    from public.tezkor_yozuv y join b on b.id = y.bemor_id where y.tur = 'vaqt' and not exists (select 1 from public.tezkor_yozuv k where k.bekor_id = y.id) order by y.bemor_id, y.kalit, y.id desc),
  f as (select v.*, manba = 'kechikib' or manba not in ('oflayn', 'qr') and kiritilgan - voqea > interval '2 minutes' kech,
      manba in ('tugma', 'matn') and coalesce(kiritilgan - lag(kiritilgan) over w < interval '20 seconds', false) ketma,
      extract(epoch from voqea - max(voqea) filter (where kalit = 'qabul_vaqt') over (partition by bemor_id)) / 60 daq from v window w as (partition by bemor_id order by id)),
  s as (select muassasa, viloyat, count(*) vaqtlar, count(*) filter (where not kech and not ketma and manba <> 'oflayn') joyida, count(*) filter (where kech) kech, count(*) filter (where ketma and not kech) ketma,
      count(*) filter (where manba = 'oflayn') oflayn, count(*) filter (where manba = 'qr') qr, count(*) filter (where n > 1) tuzatilgan,
      jsonb_strip_nulls(jsonb_build_object('kt_vaqti', round(percentile_cont(0.5) within group (order by daq) filter (where kalit = 'kt_vaqti' and daq >= 0)),
        'trombolizis_vaqti', round(percentile_cont(0.5) within group (order by daq) filter (where kalit = 'trombolizis_vaqti' and daq >= 0)),
        'trombektomiya_vaqti', round(percentile_cont(0.5) within group (order by daq) filter (where kalit = 'trombektomiya_vaqti' and daq >= 0)),
        'ekg_vaqti_ts', round(percentile_cont(0.5) within group (order by daq) filter (where kalit = 'ekg_vaqti_ts' and daq >= 0)),
        'tlt_vaqt', round(percentile_cont(0.5) within group (order by daq) filter (where kalit = 'tlt_vaqt' and daq >= 0)),
        'pci_vaqt', round(percentile_cont(0.5) within group (order by daq) filter (where kalit = 'pci_vaqt' and daq >= 0)))) mediana
    from f group by 1, 2),
  c as (select muassasa, viloyat, count(*) kartalar, count(*) filter (where holat = 'yakunlangan') yakunlangan, count(*) filter (where holat = 'ochiq' and created_at < now() - interval '24 hours') ochiq_24 from b group by 1, 2),
  g as (select t.muassasa, t.viloyat, count(*) reestrda from (select muassasa, viloyat, qabul_vaqt from public.insult_qabul union all select muassasa, viloyat, qabul_vaqt from public.infarkt_qabul) t, o
    where t.qabul_vaqt >= o.a and t.qabul_vaqt < o.z group by 1, 2),
  n as (select muassasa, viloyat, count(*) tanlangan, count(tekshirildi) tekshirilgan, sum(jami) jami, sum(mos) mos from public.tezkor_nazorat where oy = p_oy group by 1, 2)
  select coalesce(jsonb_agg(jsonb_build_object('muassasa', m.nomi, 'viloyat', m.viloyat, 'kartalar', coalesce(c.kartalar, 0), 'yakunlangan', coalesce(c.yakunlangan, 0), 'ochiq_24', coalesce(c.ochiq_24, 0), 'reestrda', coalesce(g.reestrda, 0),
      'vaqtlar', coalesce(s.vaqtlar, 0), 'joyida', coalesce(s.joyida, 0), 'kech', coalesce(s.kech, 0), 'ketma', coalesce(s.ketma, 0), 'oflayn', coalesce(s.oflayn, 0), 'qr', coalesce(s.qr, 0), 'tuzatilgan', coalesce(s.tuzatilgan, 0), 'mediana', coalesce(s.mediana, '{}'),
      'tanlangan', coalesce(n.tanlangan, 0), 'tekshirilgan', coalesce(n.tekshirilgan, 0), 'nazorat_jami', coalesce(n.jami, 0), 'nazorat_mos', coalesce(n.mos, 0),
      'masul', (select coalesce(nullif(btrim(p.fio), ''), p.full_name) from public.tezkor_masul k join public.profiles p on p.id = k.profil_id where k.muassasa = m.nomi and k.viloyat = m.viloyat),
      'tasdiq', (select t.created_at from public.tezkor_oy t where t.muassasa = m.nomi and t.viloyat = m.viloyat and t.oy = p_oy)) order by m.nomi), '[]')
  from m left join c on c.muassasa = m.nomi and c.viloyat = m.viloyat left join s on s.muassasa = m.nomi and s.viloyat = m.viloyat
    left join g on g.muassasa = m.nomi and g.viloyat = m.viloyat left join n on n.muassasa = m.nomi and n.viloyat = m.viloyat $$;

create function public.tezkor_oy_yopiqmi(p_oy date) returns void language plpgsql stable set search_path = '' as $$
begin if p_oy <> date_trunc('month', p_oy)::date or p_oy + interval '1 month' > now() at time zone 'Asia/Tashkent' then raise exception 'TZ:Bu oy hali tugamagan.'; end if; end $$;
create function public.tezkor_oy_tasdiq(p_tg bigint, p_oy date, p_izoh text) returns jsonb language plpgsql set search_path = '' as $$
declare d jsonb := public.tezkor_doira(p_tg);
begin
  if not coalesce((d->>'masul')::boolean, false) then raise exception 'TZ:Oyni faqat muassasa mas''uli tasdiqlaydi.'; end if;
  perform public.tezkor_oy_yopiqmi(p_oy);
  if exists (select 1 from public.tezkor_bemor where muassasa = d->>'muassasa' and viloyat = d->>'viloyat' and holat = 'ochiq'
    and created_at >= p_oy::timestamp at time zone 'Asia/Tashkent' and created_at < (p_oy + interval '1 month') at time zone 'Asia/Tashkent') then raise exception 'TZ:Avval shu oydagi ochiq kartalarni yakunlang.'; end if;
  insert into public.tezkor_oy(muassasa, viloyat, oy, profil_id, izoh) values (d->>'muassasa', d->>'viloyat', p_oy, (d->>'profil_id')::uuid, p_izoh) on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;
-- Tanlab tekshirish: har muassasadan oyiga 2 ta tasodifiy bemor, joyida yozilgan vaqtlar yarmidan kam bo'lsa 4 ta.
-- Tekshiruvchi ilovadagi vaqtni ko'rmaydi: avval kasallik tarixidagisini yozadi, keyin farq chiqadi.
create function public.tezkor_nazorat_royxat(p_tg bigint, p_oy date) returns jsonb language plpgsql set search_path = '' as $$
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
    where n.oy = p_oy);
end $$;
-- p_qogoz: {kalit: "HH:MM" yoki null (hujjatda yo'q)}. 5 daqiqagacha farq mos hisoblanadi.
create function public.tezkor_nazorat_yoz(p_tg bigint, p_id bigint, p_qogoz jsonb, p_izoh text) returns jsonb language plpgsql set search_path = '' as $$
declare n public.tezkor_nazorat; v jsonb; kun date; kel timestamptz; j jsonb;
begin
  select z.* into n from public.tezkor_nazorat z join public.tezkor_muassasalar(p_tg) m on m.nomi = z.muassasa and m.viloyat = z.viloyat where z.id = p_id for update of z;
  if not found or not (public.tezkor_doira(p_tg)->>'boshqaradi')::boolean then raise exception 'TZ:Tekshiruv topilmadi yoki ruxsat yo''q.'; end if;
  if n.tekshirildi is not null then raise exception 'TZ:Bu bemor allaqachon tekshirilgan.'; end if;
  v := public.tezkor_jonli(n.bemor_id)->'vaqt';
  if exists (select 1 from jsonb_object_keys(v) k where not p_qogoz ? k) then raise exception 'TZ:Har bir bosqichni to''ldiring yoki "Hujjatda yo''q" deb belgilang.'; end if;
  kun := ((v->'qabul_vaqt'->>'t')::timestamptz at time zone 'Asia/Tashkent')::date;
  kel := (kun + (p_qogoz->>'qabul_vaqt')::time) at time zone 'Asia/Tashkent';
  select jsonb_agg(jsonb_build_object('kalit', k, 'ilova', t, 'qogoz', q, 'farq', round(extract(epoch from t - q) / 60)) order by t) into j from (
    select k, (v->k->>'t')::timestamptz t, a + case when k <> 'qabul_vaqt' and a < coalesce(kel, (v->'qabul_vaqt'->>'t')::timestamptz) - interval '3 hours' then interval '1 day' else interval '0' end q
    from jsonb_object_keys(v) k cross join lateral (select (kun + (p_qogoz->>k)::time) at time zone 'Asia/Tashkent' a) l) s;
  update public.tezkor_nazorat set tekshirgan = (public.tezkor_doira(p_tg)->>'profil_id')::uuid, tekshirildi = now(), natija = j, izoh = p_izoh,
    jami = jsonb_array_length(j), mos = (select count(*) from jsonb_array_elements(j) e where abs((e->>'farq')::numeric) <= 5) where id = p_id;
  return jsonb_build_object('natija', j);
end $$;

do $$ declare t text; f regprocedure; begin
  foreach t in array array['tezkor_nuqta','tezkor_masul','tezkor_oy','tezkor_nazorat'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
  for f in select p.oid::regprocedure from pg_proc p where pronamespace = 'public'::regnamespace and proname like 'tezkor\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop; end $$;
