-- DASH FLASH — abonnements et période d'essai.
-- Migration additive : aucune table métier ni donnée existante n'est supprimée.

create table if not exists public.billing_settings (
  singleton boolean primary key default true check (singleton),
  trial_days integer not null default 14 check (trial_days between 0 and 365),
  updated_at timestamptz not null default now()
);

insert into public.billing_settings (singleton, trial_days)
values (true, 14)
on conflict (singleton) do nothing;

create table if not exists public.billing_subscriptions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null unique references public.companies(id) on delete cascade,
  status text not null default 'trialing'
    check (status in ('trialing','active','past_due','canceled','incomplete','unpaid','paused')),
  trial_started_at timestamptz not null default now(),
  trial_ends_at timestamptz,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  stripe_price_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  canceled_at timestamptz,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists billing_subscriptions_status_idx
  on public.billing_subscriptions(status, trial_ends_at);

alter table public.billing_settings enable row level security;
alter table public.billing_subscriptions enable row level security;

-- Les réglages sont modifiables uniquement depuis le SQL Editor / rôle admin.
revoke all on public.billing_settings from public, anon, authenticated;
grant select on public.billing_settings to authenticated;
drop policy if exists billing_settings_read on public.billing_settings;
create policy billing_settings_read on public.billing_settings
  for select to authenticated using (singleton = true);
revoke all on public.billing_subscriptions from public, anon;
revoke all on public.billing_subscriptions from authenticated;
grant select on public.billing_subscriptions to authenticated;

drop policy if exists billing_subscriptions_select_own on public.billing_subscriptions;
create policy billing_subscriptions_select_own
  on public.billing_subscriptions for select to authenticated
  using (company_id = (select public.current_company_id()));

create or replace function public.create_trial_for_company()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  configured_days integer;
begin
  select trial_days into configured_days
  from public.billing_settings
  where singleton = true;
  configured_days := coalesce(configured_days, 14);
  insert into public.billing_subscriptions(company_id, status, trial_started_at, trial_ends_at)
  values (new.id, case when configured_days = 0 then 'incomplete' else 'trialing' end,
          now(), case when configured_days = 0 then null else now() + make_interval(days => configured_days) end)
  on conflict (company_id) do nothing;
  return new;
end;
$$;
revoke all on function public.create_trial_for_company() from public, anon, authenticated;

drop trigger if exists create_trial_after_company on public.companies;
create trigger create_trial_after_company
  after insert on public.companies
  for each row execute function public.create_trial_for_company();

-- Les entreprises déjà créées reçoivent une période d'essai si aucun abonnement n'existe.
-- Les abonnements déjà présents sont préservés.
insert into public.billing_subscriptions(company_id, status, trial_started_at, trial_ends_at)
select c.id,
       case when coalesce(s.trial_days, 14) = 0 then 'incomplete' else 'trialing' end,
       now(),
       case when coalesce(s.trial_days, 14) = 0 then null
            else now() + make_interval(days => coalesce(s.trial_days, 14)) end
from public.companies c
left join public.billing_settings s on s.singleton = true
where not exists (
  select 1 from public.billing_subscriptions b where b.company_id = c.id
);
