-- FAQAT SINOV BAZASI UCHUN: reestrdagi hisoblar, huquqlar, muassasalar va o'tkazish jadvallarining bo'sh nusxasi.
create table public.profiles(id uuid primary key default gen_random_uuid(), email text, full_name text, role text not null default 'user' check (role in ('pending','user','admin','rahbar','super_admin')), viloyat text, muassasa text, fio text);
create table public.rol_ruxsatlari(rol text not null, amal text not null, ruxsat boolean not null default false, primary key (rol, amal));
insert into public.rol_ruxsatlari values ('user','kiritish',true), ('admin','kiritish',true);
create table public.muassasalar(id bigint generated always as identity primary key, nomi text not null unique, viloyat text, mskt_bor boolean not null default false, angiografiya_bor boolean not null default false);
create table public.transfer_log(id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), kt_no text not null, bemor_turi text, muassasa_dan text, viloyat_dan text, muassasa_ga text, viloyat_ga text, sana date, sabab text, shifokor_fio text, izoh text, vaqt time, qabul_id uuid);
create table public.qabul_tasdiq(id bigint generated always as identity primary key, manba_kt_no text not null, registr_turi text not null, qabul_muassasa text, yangi_kt_no text, sabab text, qabul_qilgan uuid, created_at timestamptz not null default now(), manba_qabul_id uuid);
create function public.kirill_lotin(s text) returns text language sql immutable set search_path = '' as $$
  select initcap(btrim(regexp_replace(translate(replace(replace(replace(replace(replace(replace(replace(lower(s),'ш','sh'),'ч','ch'),'ё','yo'),'ю','yu'),'я','ya'),'ў','o'''),'ғ','g'''),
    'абвгдежзийклмнопрстуфхқҳэъь', 'abvgdejziyklmnoprstufxqhe'), '\s+', ' ', 'g'))) $$;
do $$ declare t text; begin foreach t in array array['profiles','rol_ruxsatlari','muassasalar','transfer_log','qabul_tasdiq'] loop
  execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from anon, authenticated', t); execute format('grant all on public.%I to service_role', t); end loop; end $$;
revoke all on function public.kirill_lotin(text) from public, anon, authenticated; grant execute on function public.kirill_lotin(text) to service_role;
