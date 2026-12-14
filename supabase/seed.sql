do $$
declare
  target_company_id uuid;
  company_count integer;
  client_id uuid;
  target_quote_id uuid;
  target_invoice_id uuid;
begin
  select count(*)
    into company_count
    from public.companies
    where name = 'Atelier Démo fictif';

  if company_count <> 1 then
    raise exception
      'Seed cancelled: create exactly one test account named "Atelier Démo fictif" first';
  end if;
  select id into target_company_id
    from public.companies
    where name = 'Atelier Démo fictif';

  select id into client_id
    from public.clients
    where company_id = target_company_id
      and email = 'camille@example.invalid';

  if client_id is null then
    insert into public.clients (
      company_id, name, email, phone, address, notes
    ) values (
      target_company_id,
      'Camille Martin — démo',
      'camille@example.invalid',
      '+33 0 00 00 00 00',
      '1 rue du Test, 00000 Démonstration',
      'Données fictives de démonstration Dash Flash.'
    )
    returning id into client_id;
  end if;

  insert into public.quotes (
    company_id, client_id, quote_number, amount_ht_cents,
    vat_amount_cents, total_amount_cents, status, sent_at,
    follow_up_date, notes
  ) values (
    target_company_id, client_id, 'DEVIS-DEMO-001',
    125000, 25000, 150000, 'sent',
    now() - interval '7 days', current_date - 2,
    'DÉMO — montant et relance fictifs.'
  )
  on conflict (company_id, quote_number) do update
    set notes = excluded.notes
  returning id into target_quote_id;

  insert into public.invoices (
    company_id, client_id, invoice_number, amount_ht_cents,
    vat_amount_cents, total_amount_cents, invoice_date, due_date,
    status, notes
  ) values (
    target_company_id, client_id, 'FACT-DEMO-001',
    100000, 20000, 120000, current_date - 35, current_date - 5,
    'issued', 'DÉMO — facture et échéance fictives.'
  )
  on conflict (company_id, invoice_number) do update
    set notes = excluded.notes
  returning id into target_invoice_id;

  if not exists (
    select 1 from public.payments
    where company_id = target_company_id
      and payments.invoice_id = target_invoice_id
  ) then
    insert into public.payments (
      company_id, invoice_id, amount_cents, paid_at, notes
    ) values (
      target_company_id, target_invoice_id, 20000,
      now() - interval '3 days', 'DÉMO — règlement fictif.'
    );
  end if;

  if not exists (
    select 1 from public.alerts
    where company_id = target_company_id
      and kind = 'quote_follow_up'
      and alerts.quote_id = target_quote_id
  ) then
    insert into public.alerts (
      company_id, kind, quote_id, due_on
    ) values (
      target_company_id, 'quote_follow_up', target_quote_id, current_date - 2
    );
  end if;
end
$$;
