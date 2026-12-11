create extension if not exists pgtap with schema extensions;

begin;

select plan(22);

select ok(
  has_column_privilege('anon', 'public.guides', 'title', 'SELECT'),
  'anonymous visitors can read catalog metadata'
);
select ok(
  not has_column_privilege('anon', 'public.guides', 'content', 'SELECT'),
  'anonymous visitors cannot read legacy guide content'
);
select ok(
  not has_table_privilege('authenticated', 'public.orders', 'INSERT'),
  'customers cannot insert orders directly'
);
select ok(
  not has_table_privilege('authenticated', 'public.orders', 'UPDATE'),
  'customers cannot update orders directly'
);
select ok(
  not has_table_privilege('authenticated', 'public.order_items', 'INSERT'),
  'customers cannot insert order items directly'
);
select ok(
  not has_table_privilege('authenticated', 'public.order_items', 'UPDATE'),
  'customers cannot update order items directly'
);
select ok(
  not has_table_privilege('authenticated', 'public.access_logs', 'INSERT'),
  'customers cannot insert audit logs directly'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.guide_content'::regclass),
  'private guide content has row-level security enabled'
);
select ok(
  not has_table_privilege('anon', 'public.guide_content', 'SELECT'),
  'anonymous visitors cannot query private guide content'
);
select ok(
  not has_function_privilege('anon', 'public.create_manual_order(uuid)', 'EXECUTE'),
  'anonymous visitors cannot create purchase orders'
);
select ok(
  has_function_privilege('authenticated', 'public.create_manual_order(uuid)', 'EXECUTE'),
  'authenticated customers can request orders through the RPC'
);
select ok(
  has_function_privilege('anon', 'public.get_public_catalog()', 'EXECUTE'),
  'anonymous visitors can retrieve the public catalog RPC'
);
select ok(
  not has_table_privilege('anon', 'public.page_content', 'SELECT'),
  'anonymous visitors cannot read unapproved page content directly'
);
select ok(
  has_function_privilege('anon', 'public.get_public_page_content()', 'EXECUTE'),
  'anonymous visitors can retrieve only published page content'
);
select ok(
  has_function_privilege('anon', 'public.get_public_payment_instructions()', 'EXECUTE'),
  'anonymous visitors can retrieve only public payment instructions'
);
select ok(
  (select prosecdef and 'search_path=""' = any(proconfig)
   from pg_proc where oid = 'public.confirm_manual_payment(uuid,numeric,text,text,text)'::regprocedure),
  'payment confirmation is a SECURITY DEFINER function with a fixed search path'
);
select throws_ok(
  $$select public.create_manual_order('00000000-0000-0000-0000-000000000001'::uuid)$$,
  'P0001',
  'Debes iniciar sesión para solicitar una compra',
  'order requests require an authenticated user'
);
select throws_ok(
  $$select public.admin_save_guide(null, 'Sin permiso', null, null, null, null, null, null, 'PYG', 1, false, false)$$,
  'P0001',
  'Solo una persona administradora puede editar guías',
  'guide administration requires an administrator'
);
select throws_ok(
  $$select public.confirm_manual_payment('00000000-0000-0000-0000-000000000001'::uuid, 1, 'PYG', null, null)$$,
  'P0001',
  'Solo una persona administradora puede confirmar pagos',
  'payment confirmation requires an administrator'
);

select ok(has_function_privilege('anon','public.get_transfer_accounts()','EXECUTE'),
  'payment instructions are available in the catalog');
select ok(exists(select 1 from pg_constraint where conrelid='public.guides'::regclass and conname='guides_supported_currency'),
  'guide currency must be PYG or USD');
select ok(not has_table_privilege('anon','public.site_settings','SELECT'),
  'anonymous users cannot read other settings');
select * from finish();
rollback;
