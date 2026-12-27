
-- Запустите весь файл в Supabase → SQL Editor → New query.
create extension if not exists pgcrypto;

create table if not exists public.dishes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  category text not null default 'Закуски',
  quantity text not null default '',
  price numeric(12,2) not null default 0 check (price >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  dish_id uuid references public.dishes(id) on delete cascade,
  author text not null default 'Гость',
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.activity (
  id bigint generated always as identity primary key,
  action text not null,
  details text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  contribution numeric(12,2) not null default 1000 check (contribution >= 0),
  paid boolean not null default false,
  paid_by text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  id boolean primary key default true check (id),
  planned_budget numeric(12,2) not null default 14000
);
insert into public.settings (id, planned_budget) values (true, 14000)
on conflict (id) do nothing;

insert into public.participants (name, contribution) values
('Олег',1000),('Ваня',1000),('Артемій',1000),('Даніїл',1000),
('Настя',1000),('Ліза',1000),('Яна',1000),('Рома',1000),
('Ян',1000),('Денис',1000),('Аня',1000),('Варвара',1000),
('Андрій',1000),('Ігор',1000)
on conflict (name) do nothing;

alter table public.dishes enable row level security;
alter table public.comments enable row level security;
alter table public.activity enable row level security;
alter table public.participants enable row level security;
alter table public.settings enable row level security;

-- Доступ по ссылке: любой посетитель может просматривать и менять данные.
-- Не используйте такую конфигурацию для конфиденциальной информации.
do $$ begin
 create policy "public read dishes" on public.dishes for select to anon, authenticated using (true);
exception when duplicate_object then null; end $$;
do $$ begin
 create policy "public insert dishes" on public.dishes for insert to anon, authenticated with check (true);
exception when duplicate_object then null; end $$;
do $$ begin
 create policy "public update dishes" on public.dishes for update to anon, authenticated using (true) with check (true);
exception when duplicate_object then null; end $$;
do $$ begin
 create policy "public delete dishes" on public.dishes for delete to anon, authenticated using (true);
exception when duplicate_object then null; end $$;

do $$ begin
 create policy "public read comments" on public.comments for select to anon, authenticated using (true);
exception when duplicate_object then null; end $$;
do $$ begin
 create policy "public add comments" on public.comments for insert to anon, authenticated with check (true);
exception when duplicate_object then null; end $$;
do $$ begin
 create policy "public delete comments" on public.comments for delete to anon, authenticated using (true);
exception when duplicate_object then null; end $$;

do $$ begin
 create policy "public read activity" on public.activity for select to anon, authenticated using (true);
exception when duplicate_object then null; end $$;
do $$ begin
 create policy "public add activity" on public.activity for insert to anon, authenticated with check (true);
exception when duplicate_object then null; end $$;

do $$ begin
 create policy "public read participants" on public.participants for select to anon, authenticated using (true);
exception when duplicate_object then null; end $$;
do $$ begin
 create policy "public update participants" on public.participants for update to anon, authenticated using (true) with check (true);
exception when duplicate_object then null; end $$;

do $$ begin
 create policy "public read settings" on public.settings for select to anon, authenticated using (true);
exception when duplicate_object then null; end $$;
do $$ begin
 create policy "public update settings" on public.settings for update to anon, authenticated using (true) with check (true);
exception when duplicate_object then null; end $$;

-- Включение Realtime для общих обновлений
do $$ begin alter publication supabase_realtime add table public.dishes;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.comments;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.activity;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.participants;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.settings;
exception when duplicate_object then null; when undefined_object then null; end $$;
