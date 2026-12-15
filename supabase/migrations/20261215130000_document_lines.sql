create table public.document_lines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  quote_id uuid,
  invoice_id uuid,
  position integer not null check (position >= 0),
  description text not null check (char_length(btrim(description)) between 1 and 300),
  quantity numeric(12, 3) not null check (quantity > 0),
  unit_price_ht_cents bigint not null check (unit_price_ht_cents >= 0),
  vat_rate_basis_points integer not null check (vat_rate_basis_points between 0 and 10000),
  created_at timestamptz not null default now(),
  foreign key (company_id, quote_id)
    references public.quotes (company_id, id) on delete cascade,
  foreign key (company_id, invoice_id)
    references public.invoices (company_id, id) on delete cascade,
  check ((quote_id is not null and invoice_id is null) or (quote_id is null and invoice_id is not null)),
  check (round(quantity * unit_price_ht_cents) <= 9007199254740991)
);

create unique index document_lines_quote_position_key
  on public.document_lines (company_id, quote_id, position)
  where quote_id is not null;
create unique index document_lines_invoice_position_key
  on public.document_lines (company_id, invoice_id, position)
  where invoice_id is not null;

create index document_lines_company_quote_idx
  on public.document_lines (company_id, quote_id)
  where quote_id is not null;
create index document_lines_company_invoice_idx
  on public.document_lines (company_id, invoice_id)
  where invoice_id is not null;

alter table public.document_lines enable row level security;

create policy document_lines_company_isolation
  on public.document_lines for all to authenticated
  using (company_id = (select public.current_company_id()))
  with check (company_id = (select public.current_company_id()));

revoke all on public.document_lines from public, anon;
revoke all on public.document_lines from authenticated;
grant select on public.document_lines to authenticated;

revoke all on public.quotes, public.invoices from authenticated;
grant select on public.quotes, public.invoices to authenticated;
grant delete on public.quotes, public.invoices to authenticated;

revoke all on public.payments from authenticated;
grant select, insert on public.payments to authenticated;

create or replace function public.validate_document_totals()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.amount_ht_cents < 0
    or new.vat_amount_cents < 0
    or new.total_amount_cents < 0 then
    raise exception 'Document totals cannot be negative';
  end if;
  if new.amount_ht_cents > 9007199254740991
    or new.vat_amount_cents > 9007199254740991
    or new.total_amount_cents > 9007199254740991 then
    raise exception 'Document totals exceed the supported limit';
  end if;
  if new.total_amount_cents <> new.amount_ht_cents + new.vat_amount_cents then
    raise exception 'Document totals are invalid';
  end if;

  if tg_table_name = 'invoices' and tg_op = 'UPDATE'
    and exists (
      select 1
      from public.payments
      where company_id = old.company_id and invoice_id = old.id
    ) then
    raise exception 'An invoice with payments cannot be modified';
  end if;

  return new;
end;
$$;

revoke all on function public.validate_document_totals() from public, anon, authenticated;

create trigger quotes_validate_totals
  before insert or update on public.quotes
  for each row execute function public.validate_document_totals();
create trigger invoices_validate_totals_and_payments
  before insert or update on public.invoices
  for each row execute function public.validate_document_totals();

create or replace function public.prevent_paid_invoice_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.payments
    where company_id = old.company_id and invoice_id = old.id
  ) then
    raise exception 'An invoice with payments cannot be deleted';
  end if;
  return old;
end;
$$;

revoke all on function public.prevent_paid_invoice_delete() from public, anon, authenticated;

create trigger invoices_prevent_paid_delete
  before delete on public.invoices
  for each row execute function public.prevent_paid_invoice_delete();

create or replace function public.validate_payment_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total bigint;
  v_status text;
  v_paid numeric;
begin
  select total_amount_cents, status
    into v_total, v_status
  from public.invoices
  where company_id = new.company_id and id = new.invoice_id
  for update;

  if not found or v_status <> 'issued' then
    raise exception 'Payments require an issued invoice in the same company';
  end if;

  select coalesce(sum(amount_cents), 0)
    into v_paid
  from public.payments
  where company_id = new.company_id and invoice_id = new.invoice_id;

  if v_paid + new.amount_cents > v_total then
    raise exception 'Payment exceeds the invoice balance';
  end if;
  return new;
end;
$$;

create or replace function public.prevent_payment_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'Existing payments cannot be modified or deleted';
end;
$$;

revoke all on function public.validate_payment_insert() from public, anon, authenticated;
revoke all on function public.prevent_payment_mutation() from public, anon, authenticated;

create trigger payments_validate_insert
  before insert on public.payments
  for each row execute function public.validate_payment_insert();
create trigger payments_prevent_mutation
  before update or delete on public.payments
  for each row execute function public.prevent_payment_mutation();

create or replace function public.guard_invoice_document_line()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.invoice_id is null then
      return old;
    end if;

    perform 1
    from public.invoices
    where company_id = old.company_id and id = old.invoice_id
    for update;
    if not found then
      return old;
    end if;
    if exists (
      select 1 from public.payments
      where company_id = old.company_id and invoice_id = old.invoice_id
    ) then
      raise exception 'Lines for an invoice with payments cannot be deleted';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' and old.invoice_id is not null then
    perform 1
    from public.invoices
    where company_id = old.company_id and id = old.invoice_id
    for update;
    if not found then
      raise exception 'Invoice not found';
    end if;
    if exists (
      select 1 from public.payments
      where company_id = old.company_id and invoice_id = old.invoice_id
    ) then
      raise exception 'Lines for an invoice with payments cannot be modified';
    end if;
  end if;

  if tg_op = 'INSERT' and new.invoice_id is not null then
    perform 1
    from public.invoices
    where company_id = new.company_id and id = new.invoice_id
    for update;
    if not found then
      raise exception 'Invoice not found';
    end if;
    if exists (
      select 1 from public.payments
      where company_id = new.company_id and invoice_id = new.invoice_id
    ) then
      raise exception 'Lines for an invoice with payments cannot be modified';
    end if;
  elsif tg_op = 'UPDATE' and new.invoice_id is not null
    and (old.invoice_id is distinct from new.invoice_id
      or old.company_id is distinct from new.company_id) then
    perform 1
    from public.invoices
    where company_id = new.company_id and id = new.invoice_id
    for update;
    if not found then
      raise exception 'Invoice not found';
    end if;
    if exists (
      select 1 from public.payments
      where company_id = new.company_id and invoice_id = new.invoice_id
    ) then
      raise exception 'Lines for an invoice with payments cannot be modified';
    end if;
  elsif tg_op = 'UPDATE' and new.invoice_id = old.invoice_id
    and new.company_id = old.company_id then
    return new;
  end if;

  return new;
end;
$$;

revoke all on function public.guard_invoice_document_line() from public, anon, authenticated;

create trigger document_lines_guard_invoice
  before insert or update or delete on public.document_lines
  for each row execute function public.guard_invoice_document_line();

create or replace function public.save_document_with_lines(
  p_kind text,
  p_document jsonb,
  p_manage_lines boolean,
  p_lines jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company_id uuid := public.current_company_id();
  v_id uuid;
  v_ht bigint;
  v_vat bigint;
  v_total bigint;
  v_existing_line_count bigint;
  v_line_count bigint;
  v_has_id boolean := coalesce(nullif(p_document ->> 'id', '') is not null, false);
begin
  if auth.uid() is null or v_company_id is null then
    raise exception 'An authenticated company is required';
  end if;
  if p_document is null or jsonb_typeof(p_document) <> 'object' then
    raise exception 'Document data is invalid';
  end if;
  if p_kind is null or p_kind not in ('quote', 'invoice') then
    raise exception 'Invalid document type';
  end if;
  if p_manage_lines is null then
    raise exception 'Document line mode is required';
  end if;

  if p_manage_lines then
    if p_lines is null or jsonb_typeof(p_lines) <> 'array' then
      raise exception 'Document lines must be an array';
    end if;
    v_line_count := jsonb_array_length(p_lines);
    if v_line_count > 100 or (v_line_count = 0 and not v_has_id) then
      raise exception 'A new document must contain at least one line and no document may exceed 100 lines';
    end if;

    select
      coalesce(sum(round(lines.quantity * lines.unit_price_ht_cents)), 0)::bigint,
      coalesce(
        sum(round(round(lines.quantity * lines.unit_price_ht_cents) * lines.vat_rate_basis_points / 10000)),
        0
      )::bigint
    into v_ht, v_vat
    from jsonb_to_recordset(p_lines) as lines(
      description text,
      quantity numeric,
      unit_price_ht_cents bigint,
      vat_rate_basis_points integer
    )
    where char_length(btrim(lines.description)) between 1 and 300
      and lines.quantity > 0
      and lines.quantity <= 999999999.999
      and lines.quantity = round(lines.quantity, 3)
      and lines.unit_price_ht_cents >= 0
      and lines.unit_price_ht_cents <= 9007199254740991
      and lines.vat_rate_basis_points between 0 and 10000;

    if v_line_count <> (
      select count(*)
      from jsonb_to_recordset(p_lines) as lines(
        description text,
        quantity numeric,
        unit_price_ht_cents bigint,
        vat_rate_basis_points integer
      )
      where char_length(btrim(lines.description)) between 1 and 300
        and lines.quantity > 0
        and lines.quantity <= 999999999.999
        and lines.quantity = round(lines.quantity, 3)
        and lines.unit_price_ht_cents >= 0
        and lines.unit_price_ht_cents <= 9007199254740991
        and lines.vat_rate_basis_points between 0 and 10000
    ) then
      raise exception 'One or more document lines are invalid';
    end if;
    if v_ht > 9007199254740991
      or v_vat > 9007199254740991
      or v_ht + v_vat > 9007199254740991 then
      raise exception 'Document totals exceed the supported limit';
    end if;
    v_total := v_ht + v_vat;
  else
    if not v_has_id then
      raise exception 'New documents require at least one line';
    end if;
    if p_kind = 'quote' then
      select count(*) into v_existing_line_count
      from public.document_lines
      where company_id = v_company_id and quote_id = (p_document ->> 'id')::uuid;
    else
      select count(*) into v_existing_line_count
      from public.document_lines
      where company_id = v_company_id and invoice_id = (p_document ->> 'id')::uuid;
    end if;
    if v_existing_line_count > 0 then
      raise exception 'Existing document lines must be submitted with the document';
    end if;

    v_ht := (p_document ->> 'amount_ht_cents')::bigint;
    v_vat := (p_document ->> 'vat_amount_cents')::bigint;
    v_total := (p_document ->> 'total_amount_cents')::bigint;
    if v_ht < 0 or v_vat < 0 or v_total < 0
      or v_ht > 9007199254740991
      or v_vat > 9007199254740991
      or v_total > 9007199254740991
      or v_total <> v_ht + v_vat then
      raise exception 'Document totals are invalid';
    end if;
  end if;

  if p_kind = 'quote' then
    if v_has_id then
      v_id := (p_document ->> 'id')::uuid;
      update public.quotes
      set quote_number = p_document ->> 'quote_number',
          client_id = (p_document ->> 'client_id')::uuid,
          amount_ht_cents = v_ht,
          vat_amount_cents = v_vat,
          total_amount_cents = v_total,
          status = p_document ->> 'status',
          sent_at = nullif(p_document ->> 'sent_at', '')::timestamptz,
          follow_up_date = nullif(p_document ->> 'follow_up_date', '')::date,
          notes = nullif(p_document ->> 'notes', '')
      where company_id = v_company_id and id = v_id;
      if not found then
        raise exception 'Document not found';
      end if;
    else
      insert into public.quotes (
        company_id, client_id, quote_number, amount_ht_cents, vat_amount_cents,
        total_amount_cents, status, sent_at, follow_up_date, notes
      )
      values (
        v_company_id,
        (p_document ->> 'client_id')::uuid,
        p_document ->> 'quote_number',
        v_ht,
        v_vat,
        v_total,
        p_document ->> 'status',
        nullif(p_document ->> 'sent_at', '')::timestamptz,
        nullif(p_document ->> 'follow_up_date', '')::date,
        nullif(p_document ->> 'notes', '')
      )
      returning id into v_id;
    end if;

    if p_manage_lines then
      delete from public.document_lines
      where company_id = v_company_id and quote_id = v_id;
      insert into public.document_lines (
        company_id, quote_id, position, description, quantity,
        unit_price_ht_cents, vat_rate_basis_points
      )
      select
        v_company_id,
        v_id,
        (lines.ordinality - 1)::integer,
        lines.line ->> 'description',
        (lines.line ->> 'quantity')::numeric,
        (lines.line ->> 'unit_price_ht_cents')::bigint,
        (lines.line ->> 'vat_rate_basis_points')::integer
      from jsonb_array_elements(p_lines) with ordinality as lines(line, ordinality);
    end if;
  else
    if v_has_id then
      v_id := (p_document ->> 'id')::uuid;
      update public.invoices
      set invoice_number = p_document ->> 'invoice_number',
          client_id = (p_document ->> 'client_id')::uuid,
          amount_ht_cents = v_ht,
          vat_amount_cents = v_vat,
          total_amount_cents = v_total,
          invoice_date = (p_document ->> 'invoice_date')::date,
          due_date = (p_document ->> 'due_date')::date,
          status = p_document ->> 'status',
          notes = nullif(p_document ->> 'notes', '')
      where company_id = v_company_id and id = v_id;
      if not found then
        raise exception 'Document not found';
      end if;
    else
      insert into public.invoices (
        company_id, client_id, invoice_number, amount_ht_cents, vat_amount_cents,
        total_amount_cents, invoice_date, due_date, status, notes
      )
      values (
        v_company_id,
        (p_document ->> 'client_id')::uuid,
        p_document ->> 'invoice_number',
        v_ht,
        v_vat,
        v_total,
        (p_document ->> 'invoice_date')::date,
        (p_document ->> 'due_date')::date,
        p_document ->> 'status',
        nullif(p_document ->> 'notes', '')
      )
      returning id into v_id;
    end if;

    if p_manage_lines then
      delete from public.document_lines
      where company_id = v_company_id and invoice_id = v_id;
      insert into public.document_lines (
        company_id, invoice_id, position, description, quantity,
        unit_price_ht_cents, vat_rate_basis_points
      )
      select
        v_company_id,
        v_id,
        (lines.ordinality - 1)::integer,
        lines.line ->> 'description',
        (lines.line ->> 'quantity')::numeric,
        (lines.line ->> 'unit_price_ht_cents')::bigint,
        (lines.line ->> 'vat_rate_basis_points')::integer
      from jsonb_array_elements(p_lines) with ordinality as lines(line, ordinality);
    end if;
  end if;

  return v_id;
end;
$$;

revoke all on function public.save_document_with_lines(text, jsonb, boolean, jsonb)
  from public, anon;
grant execute on function public.save_document_with_lines(text, jsonb, boolean, jsonb)
  to authenticated;
