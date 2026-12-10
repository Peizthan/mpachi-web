begin;

alter table public.guides
  add column if not exists price_amount numeric(14, 2);

alter table public.guides
  alter column price_cents drop not null,
  drop constraint if exists guides_price_cents_check;

alter table public.guides
  add constraint guides_price_cents_check
  check (price_cents is null or price_cents > 0);

alter table public.guides
  add constraint guides_price_amount_positive
  check (price_amount is null or price_amount > 0);

alter table public.guides
  add constraint guides_pyg_price_is_integer
  check (price_amount is null or lower(currency) <> 'pyg' or price_amount = trunc(price_amount));

alter table public.orders
  alter column total_amount type numeric(14, 2),
  add column if not exists currency text,
  add column if not exists product_id uuid references public.guides(id) on delete set null,
  add column if not exists product_name_snapshot text,
  add column if not exists payment_amount numeric(14, 2),
  add column if not exists payment_currency text,
  add column if not exists payment_reference text,
  add column if not exists payment_note text,
  add column if not exists bank_name_snapshot text,
  add column if not exists bank_beneficiary_snapshot text,
  add column if not exists bank_account_snapshot text,
  add column if not exists bank_instructions_snapshot text,
  add column if not exists whatsapp_number_snapshot text,
  add column if not exists payment_confirmed_by uuid references public.profiles(id) on delete set null,
  add column if not exists payment_confirmed_at timestamptz;

alter table public.order_items
  alter column unit_price type numeric(14, 2),
  alter column subtotal type numeric(14, 2);

create table if not exists public.bundle_guides (
  bundle_id uuid not null references public.guides(id) on delete restrict,
  guide_id uuid not null references public.guides(id) on delete restrict,
  position integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (bundle_id, guide_id),
  check (bundle_id <> guide_id)
);

create table if not exists public.order_entitlements (
  order_id uuid not null references public.orders(id) on delete restrict,
  guide_id uuid not null references public.guides(id) on delete restrict,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (order_id, guide_id)
);

create table if not exists public.guide_content (
  guide_id uuid primary key references public.guides(id) on delete restrict,
  content text,
  updated_at timestamptz not null default timezone('utc', now())
);

insert into public.guide_content (guide_id, content)
select id, content
from public.guides
where content is not null
on conflict (guide_id) do nothing;

update public.guides
set content = null
where content is not null
  and exists (
    select 1
    from public.guide_content gc
    where gc.guide_id = guides.id
  );

insert into public.order_entitlements (order_id, guide_id)
select distinct oi.order_id, oi.guide_id
from public.order_items oi
join public.orders o on o.id = oi.order_id
where o.payment_status = 'paid'
on conflict do nothing;

create table if not exists public.order_audit_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  actor_id uuid references public.profiles(id) on delete set null,
  event text not null check (event in ('requested', 'payment_confirmed', 'cancelled')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.page_content
  add column if not exists is_public boolean not null default true;

update public.page_content
set is_public = false
where key in (
  'about_bio_1', 'about_bio_2', 'about_bio_3',
  'consultations_duration', 'consultations_price', 'consultations_schedule'
)
or section = 'blog';

create index if not exists idx_order_audit_events_order_created
  on public.order_audit_events (order_id, created_at desc);

create unique index if not exists idx_orders_one_pending_product_per_user
  on public.orders (user_id, product_id)
  where product_id is not null and status = 'pending' and payment_status = 'pending';

create or replace function public.is_admin(_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(_user_id = auth.uid()
    and exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'admin'
    ), false);
$$;

revoke all on function public.is_admin(uuid) from public, anon, authenticated, service_role;
grant execute on function public.is_admin(uuid) to authenticated;

create or replace function public.enforce_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.role <> 'user'
        and (auth.uid() is null or not public.is_admin(auth.uid())) then
      raise exception 'Only administrators can create privileged profiles';
    end if;
  elsif new.role is distinct from old.role
      and (auth.uid() is null or not public.is_admin(auth.uid())) then
    raise exception 'Only administrators can change profile roles';
  end if;

  return new;
end;
$$;

drop trigger if exists prevent_non_admin_role_change_trigger on public.profiles;
drop trigger if exists enforce_profile_role_trigger on public.profiles;
create trigger enforce_profile_role_trigger
before insert or update on public.profiles
for each row execute function public.enforce_profile_role();

revoke all on function public.enforce_profile_role() from public, anon, authenticated;

create or replace function public.update_profiles_updated_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create or replace function public.update_guides_updated_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create or replace function public.update_orders_updated_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create or replace function public.update_discount_codes_updated_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

revoke all on function public.update_profiles_updated_at() from public, anon, authenticated;
revoke all on function public.update_guides_updated_at() from public, anon, authenticated;
revoke all on function public.update_orders_updated_at() from public, anon, authenticated;
revoke all on function public.update_discount_codes_updated_at() from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, role)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'avatar_url',
    'user'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
drop function if exists public.prevent_non_admin_role_change();

drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;
drop policy if exists "Admins can view all profiles" on public.profiles;
drop policy if exists "Admins can update all profiles" on public.profiles;

create policy "Profiles readable by owner and admins"
on public.profiles for select to authenticated
using (auth.uid() = id or public.is_admin(auth.uid()));

create policy "Users can insert own non-privileged profile"
on public.profiles for insert to authenticated
with check (
  auth.uid() = id
  and role = 'user'
  and (
    email = auth.jwt() ->> 'email'
    or email = id::text || '@local.invalid'
  )
);

create policy "Users can update own profile"
on public.profiles for update to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

create policy "Admins can manage profiles"
on public.profiles for all to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists "Anyone can view published guides" on public.guides;
drop policy if exists "Authors can view own guides" on public.guides;
drop policy if exists "Authors can update own guides" on public.guides;
drop policy if exists "Authenticated users can create guides" on public.guides;
drop policy if exists "Admins can manage guides" on public.guides;
drop policy if exists "Anyone can view active published guides" on public.guides;

create policy "Public can view active published catalog metadata"
on public.guides for select to anon, authenticated
using (is_published = true and is_active = true);

create policy "Admins can view all guides"
on public.guides for select to authenticated
using (public.is_admin(auth.uid()));

create policy "Customers can view purchased guides"
on public.guides for select to authenticated
using (
  exists (
    select 1
    from public.order_entitlements oe
    join public.orders o on o.id = oe.order_id
    where oe.guide_id = guides.id
      and o.user_id = auth.uid()
      and o.payment_status = 'paid'
      and o.status in ('confirmed', 'shipped', 'delivered')
  )
);

create policy "Admins can insert guides"
on public.guides for insert to authenticated
with check (public.is_admin(auth.uid()));

create policy "Admins can update guides"
on public.guides for update to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists "Users can view own orders" on public.orders;
drop policy if exists "Users can create own orders" on public.orders;
drop policy if exists "Users can update own pending orders" on public.orders;
drop policy if exists "Admins can view all orders" on public.orders;
drop policy if exists "Admins can update orders" on public.orders;

create policy "Customers and admins can view orders"
on public.orders for select to authenticated
using (auth.uid() = user_id or public.is_admin(auth.uid()));

drop policy if exists "Users can view own order items" on public.order_items;
drop policy if exists "Users can create items in own orders" on public.order_items;
drop policy if exists "Admins can view all order items" on public.order_items;

create policy "Customers and admins can view order items"
on public.order_items for select to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_items.order_id
      and (o.user_id = auth.uid() or public.is_admin(auth.uid()))
  )
);

alter table public.bundle_guides enable row level security;
alter table public.order_entitlements enable row level security;
alter table public.guide_content enable row level security;
alter table public.order_audit_events enable row level security;

create policy "Admins can manage bundle contents"
on public.bundle_guides for all to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

create policy "Customers and admins can view entitlements"
on public.order_entitlements for select to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_entitlements.order_id
      and (o.user_id = auth.uid() or public.is_admin(auth.uid()))
  )
);

create policy "Admins can read guide content"
on public.guide_content for select to authenticated
using (public.is_admin(auth.uid()));

create policy "Customers can read paid guide content"
on public.guide_content for select to authenticated
using (
  exists (
    select 1
    from public.order_entitlements oe
    join public.orders o on o.id = oe.order_id
    where oe.guide_id = guide_content.guide_id
      and o.user_id = auth.uid()
      and o.payment_status = 'paid'
      and o.status in ('confirmed', 'shipped', 'delivered')
  )
  or exists (
    select 1
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    where oi.guide_id = guide_content.guide_id
      and o.user_id = auth.uid()
      and o.payment_status = 'paid'
      and o.status in ('confirmed', 'shipped', 'delivered')
  )
);

create policy "Admins can manage guide content"
on public.guide_content for all to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

create policy "Admins can view order audit events"
on public.order_audit_events for select to authenticated
using (public.is_admin(auth.uid()));

drop policy if exists "Users can view own access logs" on public.access_logs;
drop policy if exists "Admins can view all access logs" on public.access_logs;
drop policy if exists "System can insert access logs" on public.access_logs;
create policy "Admins can view access logs"
on public.access_logs for select to authenticated
using (public.is_admin(auth.uid()));

drop policy if exists "Admin read site_settings" on public.site_settings;
drop policy if exists "Admin write site_settings" on public.site_settings;
create policy "Admins can manage site settings"
on public.site_settings for all to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists "Public can read page content" on public.page_content;
drop policy if exists "Admins can manage page content" on public.page_content;
create policy "Admins can manage page content"
on public.page_content for all to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists "Admins can manage discount codes" on public.discount_codes;
drop policy if exists "Authenticated users can validate discount codes" on public.discount_codes;
create policy "Admins can manage discount codes"
on public.discount_codes for all to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

revoke all on public.guides from public, anon, authenticated;
grant select (
  id, title, description, image_url, category, author_id, is_published,
  views_count, created_at, updated_at, slug, price_cents, currency,
  is_active, price_amount
) on public.guides to anon, authenticated;
grant insert (
  title, description, image_url, category, author_id, is_published,
  slug, price_cents, currency, is_active, price_amount
) on public.guides to authenticated;
grant update (
  title, description, image_url, category, is_published, views_count,
  updated_at, slug, price_cents, currency, is_active, price_amount
) on public.guides to authenticated;

revoke all on public.orders, public.order_items, public.order_entitlements,
  public.order_audit_events, public.access_logs from public, anon, authenticated;
grant select on public.orders, public.order_items, public.order_entitlements to authenticated;
grant select on public.order_audit_events, public.access_logs to authenticated;

revoke all on public.bundle_guides, public.guide_content from public, anon, authenticated;
grant select, insert, update, delete on public.bundle_guides to authenticated;
grant select, insert, update, delete on public.guide_content to authenticated;

revoke all on public.profiles from public, anon, authenticated;
grant select, insert, update on public.profiles to authenticated;

revoke all on public.site_settings from public, anon, authenticated;
grant select, insert, update, delete on public.site_settings to authenticated;

revoke all on public.page_content from public, anon, authenticated;
grant select, insert, update on public.page_content to authenticated;

revoke all on public.discount_codes from public, anon, authenticated;
grant select, insert, update, delete on public.discount_codes to authenticated;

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
    max(s.value) filter (where s.key = 'bank_instructions'),
    max(s.value) filter (where s.key = 'whatsapp_number')
  into v_bank_name, v_beneficiary_name, v_bank_account, v_bank_instructions, v_whatsapp_number
  from public.site_settings s
  where s.key in ('bank_name', 'bank_beneficiary', 'bank_account', 'bank_instructions', 'whatsapp_number');

  if nullif(trim(v_bank_name), '') is null
      or nullif(trim(v_beneficiary_name), '') is null
      or nullif(trim(v_bank_account), '') is null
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
  if v_currency !~ '^[A-Z]{3}$' then
    raise exception 'La moneda de este producto necesita revisión administrativa';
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

create or replace function public.admin_save_guide(
  p_guide_id uuid,
  p_title text,
  p_description text,
  p_content text,
  p_image_url text,
  p_category text,
  p_slug text,
  p_price_cents integer,
  p_currency text,
  p_price_amount numeric,
  p_is_published boolean,
  p_is_active boolean,
  p_bundle_guide_ids uuid[] default '{}'::uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_guide public.guides%rowtype;
  v_currency text := lower(trim(p_currency));
begin
  if auth.uid() is null or not public.is_admin(auth.uid()) then
    raise exception 'Solo una persona administradora puede editar guías';
  end if;

  if nullif(trim(p_title), '') is null or v_currency !~ '^[a-z]{3}$' then
    raise exception 'El título y una moneda válida son obligatorios';
  end if;

  if p_price_amount is not null and (
    p_price_amount <= 0
    or (v_currency = 'pyg' and p_price_amount <> trunc(p_price_amount))
  ) then
    raise exception 'El precio no es válido para la moneda seleccionada';
  end if;

  if coalesce(p_is_published, false) and coalesce(p_is_active, false)
      and p_price_amount is null
      and not (v_currency = 'usd' and p_price_cents is not null) then
    raise exception 'Configura un precio aprobado antes de publicar la guía';
  end if;

  if p_price_cents is not null and p_price_cents <= 0 then
    raise exception 'El precio histórico debe ser mayor a cero';
  end if;

  if p_guide_id is null then
    insert into public.guides (
      title, description, image_url, category, author_id,
      is_published, slug, price_cents, currency, is_active, price_amount
    )
    values (
      trim(p_title), nullif(trim(p_description), ''), nullif(trim(p_image_url), ''),
      nullif(trim(p_category), ''), auth.uid(), coalesce(p_is_published, false),
      nullif(trim(p_slug), ''), p_price_cents, v_currency,
      coalesce(p_is_active, false), p_price_amount
    )
    returning * into v_guide;
  else
    update public.guides
    set title = trim(p_title),
        description = nullif(trim(p_description), ''),
        image_url = nullif(trim(p_image_url), ''),
        category = nullif(trim(p_category), ''),
        is_published = coalesce(p_is_published, false),
        slug = nullif(trim(p_slug), ''),
        price_cents = p_price_cents,
        currency = v_currency,
        is_active = coalesce(p_is_active, false),
        price_amount = p_price_amount
    where id = p_guide_id
    returning * into v_guide;

    if not found then
      raise exception 'No se encontró la guía que intentas editar';
    end if;
  end if;

  insert into public.guide_content (guide_id, content)
  values (v_guide.id, nullif(trim(p_content), ''))
  on conflict (guide_id) do update
  set content = excluded.content,
      updated_at = timezone('utc', now());

  if lower(coalesce(v_guide.category, '')) = 'pack' then
    if coalesce(p_is_published, false) and coalesce(p_is_active, false)
        and coalesce(cardinality(p_bundle_guide_ids), 0) = 0 then
      raise exception 'Configura al menos una guía para este pack antes de publicarlo';
    end if;

    if coalesce(p_is_published, false) and coalesce(p_is_active, false) and exists (
      select 1
      from unnest(coalesce(p_bundle_guide_ids, '{}'::uuid[])) selected(id)
      left join public.guides child on child.id = selected.id
      where child.id is null
        or child.id = v_guide.id
        or lower(coalesce(child.category, '')) = 'pack'
        or not child.is_published
        or not child.is_active
    ) then
      raise exception 'El pack solo puede incluir guías individuales publicadas y activas';
    end if;

    delete from public.bundle_guides where bundle_id = v_guide.id;
    insert into public.bundle_guides (bundle_id, guide_id, position)
    select v_guide.id, selected.id, selected.position::integer
    from (
      select distinct on (id) id, position
      from unnest(coalesce(p_bundle_guide_ids, '{}'::uuid[])) with ordinality selected(id, position)
      order by id, position
    ) selected;
  else
    delete from public.bundle_guides where bundle_id = v_guide.id;
  end if;

  return to_jsonb(v_guide) || jsonb_build_object('content', nullif(trim(p_content), ''));
end;
$$;

create or replace function public.get_public_catalog()
returns table (
  id uuid,
  title text,
  description text,
  image_url text,
  category text,
  slug text,
  price_cents integer,
  price_amount numeric,
  currency text
)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.title, g.description, g.image_url, g.category, g.slug,
         g.price_cents, g.price_amount, g.currency
  from public.guides g
  where g.is_published and g.is_active
    and (g.price_amount > 0 or (upper(g.currency) = 'USD' and g.price_cents > 0))
    and (
      lower(coalesce(g.category, '')) <> 'pack'
      or (
        exists (select 1 from public.bundle_guides bg where bg.bundle_id = g.id)
        and not exists (
          select 1
          from public.bundle_guides bg
          join public.guides child on child.id = bg.guide_id
          where bg.bundle_id = g.id
            and (not child.is_published or not child.is_active)
        )
      )
    )
  order by g.created_at desc;
$$;

create or replace function public.confirm_manual_payment(
  p_order_id uuid,
  p_payment_amount numeric,
  p_payment_currency text,
  p_payment_reference text default null,
  p_payment_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_currency text := upper(trim(p_payment_currency));
  v_admin_id uuid := auth.uid();
begin
  if v_admin_id is null or not public.is_admin(v_admin_id) then
    raise exception 'Solo una persona administradora puede confirmar pagos';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found or v_order.status <> 'pending' or v_order.payment_status <> 'pending' then
    raise exception 'El pedido ya no está pendiente de confirmación';
  end if;

  if p_payment_amount is distinct from v_order.total_amount
      or v_currency is distinct from upper(v_order.currency) then
    raise exception 'El monto y la moneda deben coincidir con el pedido';
  end if;

  if length(coalesce(p_payment_reference, '')) > 120
      or length(coalesce(p_payment_note, '')) > 500 then
    raise exception 'La referencia o nota supera el límite permitido';
  end if;

  update public.orders
  set status = 'confirmed',
      payment_status = 'paid',
      payment_method = 'bank_transfer',
      payment_amount = p_payment_amount,
      payment_currency = v_currency,
      payment_reference = nullif(trim(p_payment_reference), ''),
      payment_note = nullif(trim(p_payment_note), ''),
      payment_confirmed_by = v_admin_id,
      payment_confirmed_at = timezone('utc', now())
  where id = p_order_id;

  insert into public.order_audit_events (order_id, actor_id, event, details)
  values (
    p_order_id,
    v_admin_id,
    'payment_confirmed',
    jsonb_build_object('amount', p_payment_amount, 'currency', v_currency)
  );
end;
$$;

create or replace function public.cancel_manual_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders%rowtype;
begin
  if v_user_id is null then
    raise exception 'Debes iniciar sesión para cancelar el pedido';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
    and (user_id = v_user_id or public.is_admin(v_user_id))
  for update;

  if not found or v_order.status <> 'pending' or v_order.payment_status <> 'pending' then
    raise exception 'Solo se pueden cancelar pedidos pendientes';
  end if;

  update public.orders set status = 'cancelled' where id = p_order_id;

  insert into public.order_audit_events (order_id, actor_id, event)
  values (p_order_id, v_user_id, 'cancelled');
end;
$$;

create or replace function public.get_public_page_content()
returns table (key text, value text)
language sql
stable
security definer
set search_path = ''
as $$
  select pc.key, pc.value
  from public.page_content pc
  where pc.is_public and pc.section <> 'blog';
$$;

create or replace function public.get_public_payment_instructions()
returns table (
  whatsapp_number text,
  bank_name text,
  beneficiary_name text,
  account_number text,
  payment_instructions text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select s.value from public.site_settings s where s.key = 'whatsapp_number'),
    (select s.value from public.site_settings s where s.key = 'bank_name'),
    (select s.value from public.site_settings s where s.key = 'bank_beneficiary'),
    (select s.value from public.site_settings s where s.key = 'bank_account'),
    (select s.value from public.site_settings s where s.key = 'bank_instructions');
$$;

revoke all on function public.create_manual_order(uuid) from public, anon, authenticated;
revoke all on function public.admin_save_guide(uuid, text, text, text, text, text, text, integer, text, numeric, boolean, boolean, uuid[]) from public, anon, authenticated;
revoke all on function public.get_public_catalog() from public, anon, authenticated;
revoke all on function public.get_public_page_content() from public, anon, authenticated;
revoke all on function public.confirm_manual_payment(uuid, numeric, text, text, text) from public, anon, authenticated;
revoke all on function public.cancel_manual_order(uuid) from public, anon, authenticated;
revoke all on function public.get_public_payment_instructions() from public, anon, authenticated;
grant execute on function public.create_manual_order(uuid) to authenticated;
grant execute on function public.admin_save_guide(uuid, text, text, text, text, text, text, integer, text, numeric, boolean, boolean, uuid[]) to authenticated;
grant execute on function public.get_public_catalog() to anon, authenticated;
grant execute on function public.get_public_page_content() to anon, authenticated;
grant execute on function public.confirm_manual_payment(uuid, numeric, text, text, text) to authenticated;
grant execute on function public.cancel_manual_order(uuid) to authenticated;
grant execute on function public.get_public_payment_instructions() to anon, authenticated;

commit;
