-- Tezkor qayd: xodimlar uchun Mini App. Jadvallarga faqat server (service_role) kiradi.
create table public.tezkor_xodim(
  tg_id bigint primary key, fio text not null, telefon text, viloyat text not null, muassasa text not null,
  profil_id uuid, faol boolean not null default true, created_at timestamptz not null default now());
create table public.tezkor_kod(
  kod_hash text primary key, fio text not null, telefon text, viloyat text not null, muassasa text not null, profil_id uuid,
  muddat timestamptz not null default now() + interval '1 day', ishlatilgan timestamptz);
create table public.tezkor_urinish(tg_id bigint not null, vaqt timestamptz not null default now());
create index on public.tezkor_urinish(tg_id, vaqt);
create sequence public.tezkor_raqam;
create table public.tezkor_bemor(
  id uuid primary key, raqam text not null unique, tur text not null check (tur in ('insult','infarkt')),
  viloyat text not null, muassasa text not null,
  holat text not null default 'ochiq' check (holat in ('ochiq','yakunlangan','bekor')),
  shaxs jsonb not null default '{}', qabul_id uuid,
  ochgan bigint not null references public.tezkor_xodim, created_at timestamptz not null default now());
create index on public.tezkor_bemor(muassasa, viloyat) where holat = 'ochiq';
create index on public.tezkor_bemor(ochgan);
-- Faqat qo'shiladigan jurnal: voqea = bo'lgan vaqt, kiritilgan = tizimga tushgan vaqt.
create table public.tezkor_yozuv(
  id bigint generated always as identity primary key, sorov uuid not null unique,
  bemor_id uuid not null references public.tezkor_bemor,
  tur text not null check (tur in ('vaqt','natija','bekor')),
  kalit text not null, qiymat text, voqea timestamptz,
  kiritilgan timestamptz not null default clock_timestamp(),
  manba text not null check (manba in ('tugma','matn','kechikib','oflayn','avtomatik')),
  tg_id bigint not null references public.tezkor_xodim,
  bekor_id bigint unique references public.tezkor_yozuv,
  check ((tur = 'vaqt') = (voqea is not null)), check ((tur = 'bekor') = (bekor_id is not null)));
create index on public.tezkor_yozuv(bemor_id, id);
create index on public.tezkor_yozuv(tg_id);

create function public.tezkor_jurnal_qulf() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'Jurnal yozuvi o''zgartirilmaydi va o''chirilmaydi'; end $$;
create trigger tezkor_jurnal_qulf before update or delete on public.tezkor_yozuv
  for each row execute function public.tezkor_jurnal_qulf();

create function public.tezkor_xodim_ol(p_tg bigint) returns jsonb language sql stable set search_path = '' as $$
  select to_jsonb(x) from public.tezkor_xodim x where tg_id = p_tg and faol $$;

create function public.tezkor_kod_ishlat(p_hash text, p_tg bigint) returns jsonb language plpgsql set search_path = '' as $$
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
  insert into public.tezkor_xodim(tg_id, fio, telefon, viloyat, muassasa, profil_id)
    values (p_tg, k.fio, k.telefon, k.viloyat, k.muassasa, k.profil_id)
  on conflict (tg_id) do update set fio = excluded.fio, telefon = excluded.telefon, viloyat = excluded.viloyat,
    muassasa = excluded.muassasa, profil_id = excluded.profil_id, faol = true;
  return public.tezkor_xodim_ol(p_tg);
end $$;

create function public.tezkor_holat(p_id uuid) returns jsonb language sql stable set search_path = '' as $$
  with y as (select * from public.tezkor_yozuv where bemor_id = p_id),
  jonli as (select distinct on (tur, kalit) * from y
    where tur <> 'bekor' and not exists (select 1 from y b where b.bekor_id = y.id) order by tur, kalit, id desc)
  select jsonb_build_object('id', b.id, 'raqam', b.raqam, 'tur', b.tur, 'holat', b.holat, 'shaxs', b.shaxs,
    'vaqt', coalesce((select jsonb_object_agg(kalit, jsonb_build_object('t', voqea, 'at', kiritilgan, 'manba', manba)) from jonli where tur = 'vaqt'), '{}'),
    'd', coalesce((select jsonb_object_agg(kalit, qiymat) from jonli where tur = 'natija'), '{}'),
    'tarix', coalesce((select jsonb_agg(jsonb_build_object('tur', y.tur, 'kalit', y.kalit, 'qiymat', y.qiymat, 't', y.voqea,
        'at', y.kiritilgan, 'manba', y.manba, 'kim', x.fio) order by y.id) from y join public.tezkor_xodim x using (tg_id)), '[]'))
  from public.tezkor_bemor b where b.id = p_id $$;

-- Bemorni qulflaydi; xodim faol, muassasa mos va karta ochiq bo'lishi shart.
create function public.tezkor_tekshir(p_tg bigint, p_bemor uuid) returns void language plpgsql set search_path = '' as $$
declare h text;
begin
  select b.holat into h from public.tezkor_bemor b join public.tezkor_xodim x
    on x.tg_id = p_tg and x.faol and x.muassasa = b.muassasa and x.viloyat = b.viloyat
    where b.id = p_bemor for update of b;
  if not found then raise exception 'TZ:Bemor topilmadi yoki ruxsat yo''q.'; end if;
  if h <> 'ochiq' then raise exception 'TZ:Bu karta yopilgan.'; end if;
end $$;

-- p_yozuvlar: [{sorov,tur,kalit,qiymat,yosh_ms,manba}]. Vaqt = baza soati - yosh_ms (telefon soatiga ishonilmaydi).
create function public.tezkor_yoz(p_tg bigint, p_bemor uuid, p_yozuvlar jsonb) returns jsonb language plpgsql set search_path = '' as $$
begin
  perform public.tezkor_tekshir(p_tg, p_bemor);
  if exists (select 1 from jsonb_array_elements(p_yozuvlar) e where coalesce((e->>'yosh_ms')::numeric, 0) not between 0 and 86400000)
    then raise exception 'TZ:Vaqt kelajakda yoki 24 soatdan eski.'; end if;
  insert into public.tezkor_yozuv(sorov, bemor_id, tur, kalit, qiymat, voqea, manba, tg_id)
  select (e->>'sorov')::uuid, p_bemor, e->>'tur', e->>'kalit', e->>'qiymat',
    case when e->>'tur' = 'vaqt' then clock_timestamp() - make_interval(secs => coalesce((e->>'yosh_ms')::numeric, 0)::float8 / 1000) end,
    e->>'manba', p_tg
  from jsonb_array_elements(p_yozuvlar) with ordinality t(e, n) order by n
  on conflict (sorov) do nothing;
  return public.tezkor_holat(p_bemor);
end $$;

create function public.tezkor_och(p_tg bigint, p_id uuid, p_tur text, p_yozuvlar jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare x public.tezkor_xodim; yangi boolean;
begin
  select * into x from public.tezkor_xodim where tg_id = p_tg and faol;
  if not found then raise exception 'TZ:Ruxsat yo''q.'; end if;
  insert into public.tezkor_bemor(id, raqam, tur, viloyat, muassasa, ochgan)
  select p_id, case p_tur when 'insult' then 'INS-' else 'INF-' end || lpad(n::text, greatest(4, length(n::text)), '0'), p_tur, x.viloyat, x.muassasa, p_tg
  from nextval('public.tezkor_raqam') n on conflict (id) do nothing;
  yangi := found;
  return public.tezkor_yoz(p_tg, p_id, p_yozuvlar) || jsonb_build_object('yangi', yangi);
end $$;

-- Xodimning shu bemordagi oxirgi yozuvini bekor qiladi (kelish vaqtidan tashqari).
create function public.tezkor_bekor(p_tg bigint, p_bemor uuid, p_sorov uuid) returns jsonb language plpgsql set search_path = '' as $$
declare y public.tezkor_yozuv;
begin
  perform public.tezkor_tekshir(p_tg, p_bemor);
  if not exists (select 1 from public.tezkor_yozuv where sorov = p_sorov) then
    select * into y from public.tezkor_yozuv z where bemor_id = p_bemor and tg_id = p_tg and tur <> 'bekor'
      and not exists (select 1 from public.tezkor_yozuv b where b.bekor_id = z.id)
      and id <> (select min(id) from public.tezkor_yozuv where bemor_id = p_bemor) order by id desc limit 1;
    if not found then raise exception 'TZ:Bekor qiladigan yozuvingiz yo''q.'; end if;
    insert into public.tezkor_yozuv(sorov, bemor_id, tur, kalit, manba, tg_id, bekor_id)
      values (p_sorov, p_bemor, 'bekor', y.kalit, 'tugma', p_tg, y.id);
  end if;
  return public.tezkor_holat(p_bemor);
end $$;

create function public.tezkor_shaxs(p_tg bigint, p_bemor uuid, p_shaxs jsonb) returns jsonb language plpgsql set search_path = '' as $$
begin
  perform public.tezkor_tekshir(p_tg, p_bemor);
  update public.tezkor_bemor set shaxs = shaxs || p_shaxs where id = p_bemor;
  return public.tezkor_holat(p_bemor);
end $$;

create function public.tezkor_royxat(p_tg bigint) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(public.tezkor_holat(b.id) order by b.created_at desc), '[]')
  from public.tezkor_bemor b join public.tezkor_xodim x on x.tg_id = p_tg and x.faol and x.muassasa = b.muassasa and x.viloyat = b.viloyat
  where b.holat = 'ochiq' $$;

create function public.tezkor_hamkasblar(p_tg bigint) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(h.tg_id), '[]') from public.tezkor_xodim x join public.tezkor_xodim h
    on h.muassasa = x.muassasa and h.viloyat = x.viloyat and h.faol and h.tg_id <> x.tg_id where x.tg_id = p_tg $$;

create function public.tezkor_yop(p_tg bigint, p_bemor uuid) returns jsonb language plpgsql set search_path = '' as $$
begin
  perform public.tezkor_tekshir(p_tg, p_bemor);
  update public.tezkor_bemor set holat = 'bekor', shaxs = '{}' where id = p_bemor;
  return public.tezkor_holat(p_bemor);
end $$;

-- Tayyor qatorni reestrga yozadi va kartani yopadi: ikkalasi bitta tranzaksiyada.
create function public.tezkor_yakunla(p_tg bigint, p_bemor uuid, p_qator jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare b public.tezkor_bemor; x public.tezkor_xodim; q jsonb; jadval text; ustun text; yid uuid; bor boolean;
begin
  perform public.tezkor_tekshir(p_tg, p_bemor);
  select * into b from public.tezkor_bemor where id = p_bemor;
  select * into x from public.tezkor_xodim where tg_id = p_tg;
  jadval := b.tur || '_qabul';
  q := p_qator || jsonb_build_object('viloyat', b.viloyat, 'muassasa', b.muassasa, 'user_id', x.profil_id);
  execute format('select exists(select 1 from public.%I where lower(fio) = lower($1) and tugilgan_yil = $2 and muassasa = $3
    and (qabul_vaqt at time zone ''Asia/Tashkent'')::date = ($4::timestamptz at time zone ''Asia/Tashkent'')::date)', jadval)
    into bor using q->>'fio', q->>'tugilgan_yil', b.muassasa, q->>'qabul_vaqt';
  if bor then raise exception 'TZ:Bu bemor shu kunda reestrga kiritilgan.'; end if;
  select string_agg(quote_ident(k), ',') into ustun from jsonb_object_keys(q) k;
  begin
    execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1) returning id', jadval, ustun, ustun, jadval)
      into yid using q;
  exception when unique_violation then raise exception 'TZ:Bu kasallik tarixi raqami band.'; end;
  update public.tezkor_bemor set holat = 'yakunlangan', qabul_id = yid, shaxs = '{}' where id = p_bemor;
  return jsonb_build_object('raqam', b.raqam, 'qabul_id', yid);
end $$;

do $$ declare t text; f regprocedure; begin
  foreach t in array array['tezkor_xodim','tezkor_kod','tezkor_urinish','tezkor_bemor','tezkor_yozuv'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
  revoke all on sequence public.tezkor_raqam from anon, authenticated; grant usage on sequence public.tezkor_raqam to service_role;
  for f in select p.oid::regprocedure from pg_proc p where pronamespace = 'public'::regnamespace and proname like 'tezkor\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop; end $$;
