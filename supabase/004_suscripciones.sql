-- =========================================================
-- Antojo · Suscripciones con Stripe
-- Ejecuta este archivo en Supabase > SQL Editor.
-- Solo el webhook de Stripe (service role) escribe aquí;
-- el dueño del restaurante únicamente puede leer su plan.
-- =========================================================

create table if not exists public.subscriptions (
  restaurant_id          uuid primary key references public.restaurants(id) on delete cascade,
  owner_id               uuid not null references auth.users(id) on delete cascade,
  plan                   text not null default 'free' check (plan in ('free', 'pro', 'max')),
  status                 text not null default 'none',   -- trialing, active, past_due, canceled, unpaid…
  stripe_customer_id     text unique,
  stripe_subscription_id text unique,
  price_id               text,
  current_period_end     timestamptz,
  trial_end              timestamptz,
  cancel_at_period_end   boolean not null default false,
  used_trial             boolean not null default false,   -- ya usó la prueba de Pro
  used_max_offer         boolean not null default false,   -- ya usó el primer mes de Max a $49
  updated_at             timestamptz not null default now()
);
create index if not exists subscriptions_owner_idx on public.subscriptions(owner_id);

alter table public.subscriptions enable row level security;

drop policy if exists "dueno lee su plan" on public.subscriptions;
create policy "dueno lee su plan" on public.subscriptions for select
  using (owner_id = auth.uid());
-- Sin políticas de insert/update/delete: nadie puede cambiar su plan desde el navegador.
