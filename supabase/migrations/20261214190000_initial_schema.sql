create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now(),
  unique (id, company_id)
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 180),
  email text,
  phone text,
  address text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, id)
);

create unique index clients_company_email_key
  on public.clients (company_id, lower(email))
  where email is not null;

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  client_id uuid not null,
  quote_number text not null check (char_length(btrim(quote_number)) between 1 and 80),
  amount_ht_cents bigint not null check (amount_ht_cents >= 0),
  vat_amount_cents bigint not null check (vat_amount_cents >= 0),
  total_amount_cents bigint not null
    check (total_amount_cents = amount_ht_cents + vat_amount_cents),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  follow_up_date date,
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'accepted', 'rejected')),
  notes text,
  unique (company_id, id),
  unique (company_id, quote_number),
  foreign key (company_id, client_id)
    references public.clients (company_id, id) on delete restrict,
  check (status = 'sent' or follow_up_date is null)
);

create index quotes_company_status_follow_up_idx
  on public.quotes (company_id, status, follow_up_date);
create index quotes_company_client_idx
  on public.quotes (company_id, client_id, created_at desc);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  client_id uuid not null,
  invoice_number text not null check (char_length(btrim(invoice_number)) between 1 and 80),
  amount_ht_cents bigint not null check (amount_ht_cents >= 0),
  vat_amount_cents bigint not null check (vat_amount_cents >= 0),
  total_amount_cents bigint not null
    check (total_amount_cents = amount_ht_cents + vat_amount_cents),
  invoice_date date not null,
  due_date date not null check (due_date >= invoice_date),
  status text not null default 'draft'
    check (status in ('draft', 'issued', 'cancelled')),
  notes text,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  unique (company_id, invoice_number),
  foreign key (company_id, client_id)
    references public.clients (company_id, id) on delete restrict
);

create index invoices_company_status_due_idx
  on public.invoices (company_id, status, due_date);
create index invoices_company_client_idx
  on public.invoices (company_id, client_id, invoice_date desc);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  invoice_id uuid not null,
  amount_cents bigint not null check (amount_cents > 0),
  paid_at timestamptz not null default now(),
  notes text,
  created_at timestamptz not null default now(),
  foreign key (company_id, invoice_id)
    references public.invoices (company_id, id) on delete restrict
);

create index payments_company_invoice_idx
  on public.payments (company_id, invoice_id, paid_at desc);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  kind text not null check (kind in ('quote_follow_up', 'invoice_overdue')),
  quote_id uuid,
  invoice_id uuid,
  due_on date not null,
  created_at timestamptz not null default now(),
  foreign key (company_id, quote_id)
    references public.quotes (company_id, id) on delete cascade,
  foreign key (company_id, invoice_id)
    references public.invoices (company_id, id) on delete cascade,
  check (
    (kind = 'quote_follow_up' and quote_id is not null and invoice_id is null)
    or
    (kind = 'invoice_overdue' and invoice_id is not null and quote_id is null)
  )
);

create index alerts_company_due_idx
  on public.alerts (company_id, due_on, created_at);

create or replace function public.current_company_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.company_id
  from public.profiles as p
  where p.id = (select auth.uid())
$$;

revoke all on function public.current_company_id() from public, anon;
grant execute on function public.current_company_id() to authenticated;

create or replace function public.create_company_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_company_id uuid;
  company_name text;
begin
  company_name := nullif(btrim(new.raw_user_meta_data ->> 'company_name'), '');
  if company_name is null or char_length(company_name) > 120 then
    raise exception 'A valid company_name is required to create an account';
  end if;

  insert into public.companies (name)
  values (company_name)
  returning id into new_company_id;

  insert into public.profiles (id, company_id, full_name)
  values (
    new.id,
    new_company_id,
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), '')
  );
  return new;
end;
$$;

revoke all on function public.create_company_for_new_user() from public, anon, authenticated;

create trigger create_company_after_signup
  after insert on auth.users
  for each row execute function public.create_company_for_new_user();

alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.quotes enable row level security;
alter table public.invoices enable row level security;
alter table public.payments enable row level security;
alter table public.alerts enable row level security;

create policy companies_select_own
  on public.companies for select to authenticated
  using (id = (select public.current_company_id()));

create policy profiles_select_own
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy clients_company_isolation
  on public.clients for all to authenticated
  using (company_id = (select public.current_company_id()))
  with check (company_id = (select public.current_company_id()));

create policy quotes_company_isolation
  on public.quotes for all to authenticated
  using (company_id = (select public.current_company_id()))
  with check (company_id = (select public.current_company_id()));

create policy invoices_company_isolation
  on public.invoices for all to authenticated
  using (company_id = (select public.current_company_id()))
  with check (company_id = (select public.current_company_id()));

create policy payments_company_isolation
  on public.payments for all to authenticated
  using (company_id = (select public.current_company_id()))
  with check (company_id = (select public.current_company_id()));

create policy alerts_company_isolation
  on public.alerts for all to authenticated
  using (company_id = (select public.current_company_id()))
  with check (company_id = (select public.current_company_id()));

revoke all on public.companies, public.profiles, public.clients, public.quotes,
  public.invoices, public.payments, public.alerts from public, anon;

grant select on public.companies, public.profiles to authenticated;
grant select, insert, update, delete on public.clients, public.quotes,
  public.invoices, public.payments, public.alerts to authenticated;
