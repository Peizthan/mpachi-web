-- One currency per guide. Never convert an order or reuse a bank account for another currency.
alter table public.guides add constraint guides_supported_currency check (lower(currency) in ('pyg','usd'));
create or replace function public.get_transfer_accounts()
returns table(whatsapp_number text,bank_name text,beneficiary_name text,account_number text,payment_instructions text,account_number_usd text)
language sql stable security definer set search_path = '' as $$
  select p.*, (select s.value from public.site_settings s where s.key='bank_account_usd')
  from public.get_public_payment_instructions() p;
$$;
revoke all on function public.get_transfer_accounts() from public, anon, authenticated;
grant execute on function public.get_transfer_accounts() to anon, authenticated;

create or replace function public.create_manual_order(p_product_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_product public.guides%rowtype;
  v_amount numeric(14, 2);
  v_currency text;
  v_order_id uuid;
  v_entitlement_count integer;
  v_bank_name text;
  v_beneficiary_name text;
  v_bank_account text;
  v_usd_account text;
  v_bank_instructions text;
  v_whatsapp_number text;
begin
  if v_user_id is null then
    raise exception 'Debes iniciar sesión para solicitar una compra';
  end if;

  select
    max(s.value) filter (where s.key = 'bank_name'),
    max(s.value) filter (where s.key = 'bank_beneficiary'),
    max(s.value) filter (where s.key = 'bank_account'),
    max(s.value) filter (where s.key = 'bank_account_usd'),
    max(s.value) filter (where s.key = 'bank_instructions'),
    max(s.value) filter (where s.key = 'whatsapp_number')
  into v_bank_name, v_beneficiary_name, v_bank_account, v_usd_account, v_bank_instructions, v_whatsapp_number
  from public.site_settings s
  where s.key in ('bank_name', 'bank_beneficiary', 'bank_account', 'bank_account_usd', 'bank_instructions', 'whatsapp_number');

  if nullif(trim(v_bank_name), '') is null
      or nullif(trim(v_beneficiary_name), '') is null
      or nullif(trim(v_whatsapp_number), '') is null then
    raise exception 'Las instrucciones de transferencia todavía no están configuradas';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':' || p_product_id::text, 0));

  select * into v_product
  from public.guides
  where id = p_product_id and is_published and is_active;

  if not found then
    raise exception 'El producto no está disponible';
  end if;

  v_currency := upper(v_product.currency);
  if v_currency not in ('USD','PYG') then
    raise exception 'Moneda no admitida';
  end if;
  if v_currency = 'USD' then
    v_bank_account := v_usd_account;
  end if;
  if nullif(trim(v_bank_account), '') is null then
    raise exception 'Falta configurar la cuenta bancaria en %', v_currency;
  end if;
  if v_product.price_amount is not null then
    v_amount := v_product.price_amount;
  elsif v_currency = 'USD' then
    v_amount := v_product.price_cents::numeric / 100;
  else
    raise exception 'El precio de este producto necesita revisión antes de solicitar la compra';
  end if;

  if v_amount is null or v_amount <= 0 or (v_currency = 'PYG' and v_amount <> trunc(v_amount)) then
    raise exception 'El precio configurado no es válido para la moneda seleccionada';
  end if;

  if lower(coalesce(v_product.category, '')) = 'pack' then
    select count(*) into v_entitlement_count
    from public.bundle_guides
    where bundle_id = v_product.id;
    if v_entitlement_count = 0 then
      raise exception 'Este pack todavía no tiene sus guías configuradas';
    end if;
    if exists (
      select 1
      from public.bundle_guides bg
      join public.guides child on child.id = bg.guide_id
      where bg.bundle_id = v_product.id
        and (not child.is_published or not child.is_active)
    ) then
      raise exception 'Este pack contiene una guía que ya no está disponible';
    end if;
  else
    v_entitlement_count := 1;
  end if;

  if exists (
    select 1
    from public.orders o
    join public.order_items oi on oi.order_id = o.id
    where o.user_id = v_user_id
      and o.payment_status = 'paid'
      and (
        (lower(coalesce(v_product.category, '')) = 'pack' and oi.guide_id in (
          select bg.guide_id from public.bundle_guides bg where bg.bundle_id = v_product.id
        ))
        or (lower(coalesce(v_product.category, '')) <> 'pack' and oi.guide_id = v_product.id)
      )
  ) then
    raise exception 'Ya tienes acceso a este producto o a parte de su contenido';
  end if;

  if exists (
    select 1
    from public.order_entitlements oe
    join public.orders o on o.id = oe.order_id
    where o.user_id = v_user_id
      and o.payment_status = 'paid'
      and (
        (lower(coalesce(v_product.category, '')) = 'pack' and oe.guide_id in (
          select bg.guide_id from public.bundle_guides bg where bg.bundle_id = v_product.id
        ))
        or (lower(coalesce(v_product.category, '')) <> 'pack' and oe.guide_id = v_product.id)
      )
  ) then
    raise exception 'Ya tienes acceso a este producto o a parte de su contenido';
  end if;

  select id into v_order_id
  from public.orders
  where user_id = v_user_id
    and product_id = v_product.id
    and status = 'pending'
    and payment_status = 'pending'
  limit 1;

  if v_order_id is not null then
    if exists (select 1 from public.orders where id = v_order_id and currency is distinct from v_currency) then
      raise exception 'Ya existe un pedido pendiente en otra moneda. Revisá tu pedido antes de continuar.';
    end if;
    return v_order_id;
  end if;

  insert into public.orders (
    user_id, order_number, status, total_amount, payment_method,
    payment_status, currency, product_id, product_name_snapshot,
    bank_name_snapshot, bank_beneficiary_snapshot, bank_account_snapshot,
    bank_instructions_snapshot, whatsapp_number_snapshot
  )
  values (
    v_user_id,
    'MP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
    'pending',
    v_amount,
    'bank_transfer',
    'pending',
    v_currency,
    v_product.id,
    v_product.title,
    v_bank_name,
    v_beneficiary_name,
    v_bank_account,
    v_bank_instructions,
    v_whatsapp_number
  )
  returning id into v_order_id;

  insert into public.order_items (order_id, guide_id, quantity, unit_price, subtotal)
  values (v_order_id, v_product.id, 1, v_amount, v_amount);

  if lower(coalesce(v_product.category, '')) = 'pack' then
    insert into public.order_entitlements (order_id, guide_id)
    select v_order_id, bg.guide_id
    from public.bundle_guides bg
    where bg.bundle_id = v_product.id;
  else
    insert into public.order_entitlements (order_id, guide_id)
    values (v_order_id, v_product.id);
  end if;

  insert into public.order_audit_events (order_id, actor_id, event, details)
  values (v_order_id, v_user_id, 'requested', jsonb_build_object('currency', v_currency));

  return v_order_id;
end;
$$;
revoke all on function public.create_manual_order(uuid) from public,anon,authenticated;
grant execute on function public.create_manual_order(uuid) to authenticated;
