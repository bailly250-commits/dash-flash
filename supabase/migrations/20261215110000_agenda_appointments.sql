create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  client_id uuid not null,
  appointment_date date not null,
  appointment_time time without time zone not null,
  address text,
  notes text,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, client_id)
    references public.clients (company_id, id) on delete restrict
);

create index appointments_company_date_time_idx
  on public.appointments (company_id, appointment_date, appointment_time);
create index appointments_company_client_idx
  on public.appointments (company_id, client_id);

alter table public.appointments enable row level security;

create policy appointments_company_isolation
  on public.appointments for all to authenticated
  using (company_id = (select public.current_company_id()))
  with check (company_id = (select public.current_company_id()));

revoke all on public.appointments from public, anon;
grant select, insert, update on public.appointments to authenticated;
