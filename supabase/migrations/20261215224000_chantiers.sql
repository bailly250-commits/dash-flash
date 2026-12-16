-- DASH FLASH
-- Migration : Chantier Flash
-- Création des chantiers et des tâches
-- Conservation des données existantes

create table if not exists public.chantiers (
  id uuid primary key default gen_random_uuid(),

  company_id uuid not null
    default public.current_company_id()
    references public.companies(id),

  client_id uuid not null,

  name text not null
    check (char_length(btrim(name)) between 1 and 180),

  description text,

  address text,

  start_date date,

  end_date date,

  status text not null default 'planned'
    check (
      status in (
        'planned',
        'in_progress',
        'paused',
        'completed',
        'cancelled'
      )
    ),

  progress integer not null default 0
    check (progress between 0 and 100),

  estimated_budget_cents bigint
    check (estimated_budget_cents >= 0),

  notes text,

  created_at timestamptz not null default now(),

  updated_at timestamptz not null default now(),

  unique (company_id, id),

  foreign key (company_id, client_id)
    references public.clients(company_id, id),

  check (
    end_date is null
    or start_date is null
    or end_date >= start_date
  )
);

create index if not exists chantiers_company_status_idx
  on public.chantiers(company_id, status);

create index if not exists chantiers_company_dates_idx
  on public.chantiers(company_id, start_date);


-- Tâches et planification des chantiers

create table if not exists public.chantier_tasks (
  id uuid primary key default gen_random_uuid(),

  company_id uuid not null
    default public.current_company_id()
    references public.companies(id),

  chantier_id uuid not null,

  title text not null
    check (char_length(btrim(title)) between 1 and 180),

  description text,

  planned_date date,

  status text not null default 'todo'
    check (
      status in (
        'todo',
        'in_progress',
        'completed',
        'cancelled'
      )
    ),

  created_at timestamptz not null default now(),

  foreign key (company_id, chantier_id)
    references public.chantiers(company_id, id)
    on delete cascade
);

create index if not exists chantier_tasks_planning_idx
  on public.chantier_tasks(company_id, planned_date);


-- Sécurité des entreprises

alter table public.chantiers
  enable row level security;

alter table public.chantier_tasks
  enable row level security;

drop policy if exists chantiers_company_isolation on public.chantiers;
create policy chantiers_company_isolation
  on public.chantiers
  for all
  to authenticated
  using (
    company_id = (select public.current_company_id())
  )
  with check (
    company_id = (select public.current_company_id())
  );

drop policy if exists chantier_tasks_company_isolation on public.chantier_tasks;
create policy chantier_tasks_company_isolation
  on public.chantier_tasks
  for all
  to authenticated
  using (
    company_id = (select public.current_company_id())
  )
  with check (
    company_id = (select public.current_company_id())
  );


-- Autorisations

revoke all on public.chantiers
  from public, anon, authenticated;

revoke all on public.chantier_tasks
  from public, anon, authenticated;

grant select, insert, update, delete
  on public.chantiers
  to authenticated;

grant select, insert, update, delete
  on public.chantier_tasks
  to authenticated;


grant all on public.chantiers, public.chantier_tasks to service_role;
