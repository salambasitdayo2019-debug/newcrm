alter table public.orders
  add column if not exists whatsapp_phone text,
  add column if not exists email text,
  add column if not exists delivery_note text,
  add column if not exists delivery_option text,
  add column if not exists delivery_date date,
  add column if not exists staff_id uuid,
  add column if not exists form_id uuid,
  add column if not exists staff_name text,
  add column if not exists form_name text,
  add column if not exists checkout_session_id text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'orders_delivery_option_check'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_delivery_option_check
      check (delivery_option is null or delivery_option in ('Today', 'Tomorrow', 'Specific Date'));
  end if;
end;
$$;

alter table public.order_forms
  add column if not exists created_by uuid references public.profiles(id);

update public.order_forms f
set created_by = (
  select p.id
  from public.profiles p
  where p.role = 'admin' and p.is_active
  order by p.created_at
  limit 1
)
where f.created_by is null;

create or replace function public.set_order_form_owner()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.created_by is null then new.created_by := auth.uid(); end if;
  return new;
end;
$$;

drop trigger if exists set_order_form_owner on public.order_forms;
create trigger set_order_form_owner
before insert or update on public.order_forms
for each row execute function public.set_order_form_owner();

drop policy if exists active_staff_order_forms_access on public.order_forms;
create policy active_staff_order_forms_access
  on public.order_forms for all to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_active
        and (p.role = 'admin' or public.order_forms.created_by = p.id)
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_active
        and (p.role = 'admin' or public.order_forms.created_by = p.id)
    )
  );

create table if not exists public.checkout_sessions (
  id text primary key,
  form_id uuid not null references public.order_forms(id) on delete cascade,
  staff_id uuid not null references public.profiles(id),
  staff_name text not null,
  form_name text not null,
  customer_name text,
  phone text,
  whatsapp_phone text,
  email text,
  status text not null default 'Active'
    check (status in ('Active', 'Abandoned', 'Converted')),
  recovery_status text not null default 'Abandoned'
    check (recovery_status in ('Abandoned', 'Contacted', 'Follow-up Required', 'Recovered', 'Lost')),
  converted_order_id uuid references public.orders(id) on delete set null,
  abandoned_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists checkout_sessions_form_idx on public.checkout_sessions(form_id);
create index if not exists checkout_sessions_staff_idx on public.checkout_sessions(staff_id);
create index if not exists checkout_sessions_status_idx on public.checkout_sessions(status);

create table if not exists public.checkout_recovery_history (
  id uuid primary key default gen_random_uuid(),
  checkout_session_id text not null references public.checkout_sessions(id) on delete cascade,
  previous_status text,
  new_status text not null,
  note text,
  changed_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.order_internal_notes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  note text not null check (length(trim(note)) > 0),
  author_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

alter table public.checkout_sessions enable row level security;
alter table public.checkout_recovery_history enable row level security;
alter table public.order_internal_notes enable row level security;

drop policy if exists checkout_sessions_authenticated_access on public.checkout_sessions;
create policy checkout_sessions_authenticated_access
  on public.checkout_sessions for all to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_active
        and (p.role = 'admin' or checkout_sessions.staff_id = p.id)
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_active
        and (p.role = 'admin' or checkout_sessions.staff_id = p.id)
    )
  );

drop policy if exists checkout_history_authenticated_access on public.checkout_recovery_history;
create policy checkout_history_authenticated_access
  on public.checkout_recovery_history for all to authenticated
  using (
    exists (
      select 1 from public.checkout_sessions c
      join public.profiles p on p.id = auth.uid()
      where c.id = checkout_recovery_history.checkout_session_id
        and p.is_active and (p.role = 'admin' or c.staff_id = p.id)
    )
  )
  with check (
    exists (
      select 1 from public.checkout_sessions c
      join public.profiles p on p.id = auth.uid()
      where c.id = checkout_recovery_history.checkout_session_id
        and p.is_active and (p.role = 'admin' or c.staff_id = p.id)
    )
  );

drop policy if exists order_internal_notes_access on public.order_internal_notes;
create policy order_internal_notes_access
  on public.order_internal_notes for all to authenticated
  using (
    exists (
      select 1 from public.orders o
      join public.profiles p on p.id = auth.uid()
      where o.id = order_internal_notes.order_id
        and p.is_active
        and (p.role = 'admin' or o.staff_id = p.id)
    )
  )
  with check (
    exists (
      select 1 from public.orders o
      join public.profiles p on p.id = auth.uid()
      where o.id = order_internal_notes.order_id
        and p.is_active
        and (p.role = 'admin' or o.staff_id = p.id)
    )
  );

drop policy if exists staff_own_orders_select on public.orders;
create policy staff_own_orders_select
  on public.orders for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_active
        and (p.role = 'admin' or orders.staff_id = p.id)
    )
  );

drop policy if exists staff_own_orders_update on public.orders;
create policy staff_own_orders_update
  on public.orders for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_active
        and (p.role = 'admin' or orders.staff_id = p.id)
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_active
        and (p.role = 'admin' or orders.staff_id = p.id)
    )
  );

create or replace function public.upsert_checkout_session(
  p_slug text,
  p_session_id text,
  p_customer_name text,
  p_phone text,
  p_whatsapp_phone text default null,
  p_email text default null
) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_form public.order_forms%rowtype;
begin
  select * into v_form from public.order_forms where public_slug = p_slug and is_active limit 1;
  if v_form.id is null then raise exception 'Order form unavailable'; end if;
  insert into public.checkout_sessions (
    id, form_id, staff_id, staff_name, form_name, customer_name, phone,
    whatsapp_phone, email, status, recovery_status
  )
  values (
    p_session_id, v_form.id, v_form.created_by,
    (select full_name from public.profiles where id = v_form.created_by),
    v_form.form_name, nullif(trim(p_customer_name), ''),
    nullif(trim(p_phone), ''), nullif(trim(p_whatsapp_phone), ''),
    nullif(trim(p_email), ''), 'Active', 'Abandoned'
  )
  on conflict (id) do update
  set customer_name = excluded.customer_name,
      phone = excluded.phone,
      whatsapp_phone = excluded.whatsapp_phone,
      email = excluded.email,
      status = case when public.checkout_sessions.status = 'Converted'
                    then 'Converted' else 'Active' end,
      updated_at = now();
  return v_form.id;
end;
$$;

revoke all on function public.upsert_checkout_session(text,text,text,text,text,text) from public;
grant execute on function public.upsert_checkout_session(text,text,text,text,text,text) to anon, authenticated;

create or replace function public.process_expired_checkouts()
returns integer language plpgsql security definer set search_path = public
as $$
declare v_count integer;
begin
  update public.checkout_sessions
  set status = 'Abandoned', abandoned_at = coalesce(abandoned_at, now()), updated_at = now()
  where status = 'Active' and updated_at < now() - interval '20 minutes';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
grant execute on function public.process_expired_checkouts() to anon, authenticated;

create or replace function public.convert_checkout_session(p_session_id text, p_order_id uuid)
returns void language plpgsql security definer set search_path = public
as $$
begin
  update public.checkout_sessions
  set status = 'Converted',
      recovery_status = 'Recovered',
      converted_order_id = p_order_id,
      abandoned_at = null,
      updated_at = now()
  where id = p_session_id
    and status <> 'Converted';
end;
$$;
grant execute on function public.convert_checkout_session(text,uuid) to anon, authenticated;

create or replace function public.submit_public_order_payload(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_form public.order_forms%rowtype;
  v_product public.products%rowtype;
  v_package public.product_packages%rowtype;
  v_phone text := trim(coalesce(p_payload->>'phone', ''));
  v_whatsapp text := trim(coalesce(p_payload->>'whatsapp_phone', ''));
  v_email text := trim(coalesce(p_payload->>'email', ''));
  v_quantity integer := least(greatest(coalesce((p_payload->>'quantity')::int, 1), 1), 50);
  v_order public.orders%rowtype;
  v_owner public.profiles%rowtype;
  v_session text := nullif(trim(coalesce(p_payload->>'checkout_session_id', '')), '');
begin
  select * into v_form
  from public.order_forms
  where public_slug = p_payload->>'slug' and is_active
  limit 1;
  if v_form.id is null then raise exception 'This order form is not available'; end if;

  select * into v_package
  from public.product_packages
  where id = (p_payload->>'package_id')::uuid
    and product_id = v_form.product_id
    and is_active;
  if v_package.id is null then raise exception 'Choose a valid package'; end if;

  select * into v_product from public.products where id = v_form.product_id and is_active;
  if v_product.id is null then raise exception 'This product is not available'; end if;

  if v_phone like '0%' then
    if v_phone !~ '^0[0-9]{10}$' then raise exception 'Enter a valid 11-digit Nigerian phone number'; end if;
  elsif v_phone like '+%' then
    if v_phone !~ '^\+[1-9][0-9]{1,14}$' then raise exception 'Enter a valid international phone number'; end if;
  else
    raise exception 'Enter a valid phone number';
  end if;

  if v_whatsapp <> '' and not (
    (v_whatsapp like '0%' and v_whatsapp ~ '^0[0-9]{10}$')
    or (v_whatsapp like '+%' and v_whatsapp ~ '^\+[1-9][0-9]{1,14}$')
  ) then raise exception 'Enter a valid WhatsApp number'; end if;

  if v_email <> '' and v_email !~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
  then raise exception 'Enter a valid email address'; end if;

  if coalesce(p_payload->>'delivery_option', 'Today') not in ('Today', 'Tomorrow', 'Specific Date')
  then raise exception 'Invalid delivery option'; end if;

  if coalesce(p_payload->>'delivery_option', 'Today') = 'Specific Date'
     and nullif(p_payload->>'delivery_date', '') is null
  then raise exception 'Choose a delivery date'; end if;

  select * into v_owner from public.profiles where id = v_form.created_by;

  insert into public.orders (
    order_number, customer_name, phone, alternative_phone, state, city, delivery_address,
    quantity, unit_price, total_price, status, notes, package_name, product_id,
    whatsapp_phone, email, delivery_note, delivery_option, delivery_date,
    staff_id, form_id, staff_name, form_name, checkout_session_id
  )
  values (
    'ORD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
    trim(p_payload->>'customer_name'), v_phone,
    nullif(trim(coalesce(p_payload->>'alternative_phone', '')), ''),
    trim(p_payload->>'state'), trim(p_payload->>'city'),
    trim(p_payload->>'delivery_address'), v_quantity,
    v_package.price, v_package.price * v_quantity, 'unconfirmed',
    null, v_package.package_name, v_form.product_id,
    nullif(v_whatsapp, ''), nullif(v_email, ''),
    nullif(trim(coalesce(p_payload->>'delivery_note', '')), ''),
    nullif(trim(coalesce(p_payload->>'delivery_option', '')), ''),
    nullif(p_payload->>'delivery_date', '')::date,
    v_form.created_by, v_form.id, v_owner.full_name, v_form.form_name, v_session
  )
  returning * into v_order;

  if v_session is not null then
    perform public.convert_checkout_session(v_session, v_order.id);
  end if;

  return jsonb_build_object(
    'order_number', v_order.order_number,
    'product_name', v_product.name,
    'package_name', v_package.package_name,
    'quantity', v_quantity,
    'total_price', v_package.price * v_quantity
  );
end;
$$;

revoke all on function public.submit_public_order_payload(jsonb) from public;
grant execute on function public.submit_public_order_payload(jsonb) to anon, authenticated;

create or replace function public.update_checkout_recovery(
  p_session_id text,
  p_status text,
  p_note text default null
) returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_previous text;
  v_staff uuid := auth.uid();
  v_allowed boolean;
begin
  if p_status not in ('Abandoned', 'Contacted', 'Follow-up Required', 'Recovered', 'Lost')
  then raise exception 'Invalid recovery status'; end if;

  select recovery_status into v_previous
  from public.checkout_sessions
  where id = p_session_id;
  if v_previous is null then raise exception 'Checkout session not found'; end if;

  select exists (
    select 1 from public.profiles p
    join public.checkout_sessions c on c.id = p_session_id
    where p.id = v_staff and p.is_active
      and (p.role = 'admin' or c.staff_id = p.id)
  ) into v_allowed;
  if not v_allowed then raise exception 'Not authorized'; end if;

  update public.checkout_sessions
  set recovery_status = p_status,
      status = case when p_status = 'Recovered' then 'Converted' else status end,
      updated_at = now()
  where id = p_session_id;

  insert into public.checkout_recovery_history(
    checkout_session_id, previous_status, new_status, note, changed_by
  ) values (p_session_id, v_previous, p_status, nullif(trim(p_note), ''), v_staff);
end;
$$;

revoke all on function public.update_checkout_recovery(text,text,text) from public;
grant execute on function public.update_checkout_recovery(text,text,text) to authenticated;
