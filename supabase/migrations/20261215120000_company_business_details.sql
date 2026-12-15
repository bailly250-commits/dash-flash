alter table public.companies
  add column address text,
  add column postal_code text,
  add column city text,
  add column phone text,
  add column email text,
  add column siret text,
  add column vat_number text,
  add column legal_information text;

create policy companies_update_own
  on public.companies for update to authenticated
  using (id = (select public.current_company_id()))
  with check (id = (select public.current_company_id()));

grant update (
  name,
  address,
  postal_code,
  city,
  phone,
  email,
  siret,
  vat_number,
  legal_information
) on public.companies to authenticated;
