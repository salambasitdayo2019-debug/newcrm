do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_staff_id_fkey'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_staff_id_fkey
      foreign key (staff_id) references public.profiles(id) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_form_id_fkey'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_form_id_fkey
      foreign key (form_id) references public.order_forms(id) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_checkout_session_id_fkey'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_checkout_session_id_fkey
      foreign key (checkout_session_id)
      references public.checkout_sessions(id)
      on delete set null not valid;
  end if;
end;
$$;

create or replace function public.ensure_order_checkout_session_form()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session_form_id uuid;
  v_form_owner_id uuid;
  v_form_name text;
  v_staff_name text;
begin
  if new.checkout_session_id is null then return new; end if;

  select f.created_by, f.form_name, p.full_name
  into v_form_owner_id, v_form_name, v_staff_name
  from public.order_forms f
  join public.profiles p on p.id = f.created_by
  where f.id = new.form_id;

  if not found then
    raise exception 'Order form owner was not found';
  end if;

  select form_id into v_session_form_id
  from public.checkout_sessions
  where id = new.checkout_session_id
  for update;

  if not found then
    insert into public.checkout_sessions (
      id, form_id, staff_id, staff_name, form_name, customer_name, phone,
      whatsapp_phone, email, status, recovery_status
    )
    values (
      new.checkout_session_id, new.form_id, v_form_owner_id, v_staff_name, v_form_name,
      new.customer_name, new.phone, new.whatsapp_phone, new.email, 'Active', 'Abandoned'
    )
    on conflict (id) do nothing;

    select form_id into v_session_form_id
    from public.checkout_sessions
    where id = new.checkout_session_id
    for update;
  elsif v_session_form_id is distinct from new.form_id then
    raise exception 'Checkout session does not belong to this order form';
  end if;

  if v_session_form_id is distinct from new.form_id then
    raise exception 'Checkout session does not belong to this order form';
  end if;

  return new;
end;
$$;

drop trigger if exists ensure_order_checkout_session_form on public.orders;
create trigger ensure_order_checkout_session_form
before insert or update of checkout_session_id, form_id on public.orders
for each row execute function public.ensure_order_checkout_session_form();

create or replace function public.upsert_checkout_session(
  p_slug text,
  p_session_id text,
  p_customer_name text,
  p_phone text,
  p_whatsapp_phone text default null,
  p_email text default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_form public.order_forms%rowtype;
  v_session_id text := nullif(trim(p_session_id), '');
  v_saved_id text;
begin
  if v_session_id is null then raise exception 'Checkout session id is required'; end if;

  select * into v_form
  from public.order_forms
  where public_slug = p_slug and is_active
  limit 1;
  if v_form.id is null then raise exception 'Order form unavailable'; end if;
  if v_form.created_by is null then raise exception 'Order form has no owner'; end if;

  if exists (
    select 1 from public.orders
    where checkout_session_id = v_session_id
  ) then
    return v_form.id;
  end if;

  insert into public.checkout_sessions (
    id, form_id, staff_id, staff_name, form_name, customer_name, phone,
    whatsapp_phone, email, status, recovery_status
  )
  values (
    v_session_id, v_form.id, v_form.created_by,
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
      status = case
        when public.checkout_sessions.status = 'Converted'
          or exists (
            select 1 from public.orders
            where checkout_session_id = excluded.id
          )
        then 'Converted'
        else 'Active'
      end,
      recovery_status = case
        when public.checkout_sessions.status = 'Converted'
          or exists (
            select 1 from public.orders
            where checkout_session_id = excluded.id
          )
        then 'Recovered'
        else 'Abandoned'
      end,
      converted_order_id = coalesce(
        public.checkout_sessions.converted_order_id,
        (select id from public.orders where checkout_session_id = excluded.id limit 1)
      ),
      abandoned_at = null,
      updated_at = now()
  where public.checkout_sessions.form_id = excluded.form_id
  returning id into v_saved_id;

  if v_saved_id is null then
    raise exception 'Checkout session does not belong to this order form';
  end if;

  return v_form.id;
end;
$$;

create or replace function public.convert_checkout_session(p_session_id text, p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.checkout_sessions c
  set status = 'Converted',
      recovery_status = 'Recovered',
      converted_order_id = p_order_id,
      abandoned_at = null,
      updated_at = now()
  where c.id = p_session_id
    and c.status <> 'Converted'
    and exists (
      select 1
      from public.orders o
      where o.id = p_order_id
        and o.checkout_session_id = c.id
        and o.form_id = c.form_id
    );
end;
$$;

revoke all on function public.convert_checkout_session(text, uuid) from public, anon, authenticated;

create extension if not exists pg_cron;

do $$
declare
  v_job_id bigint;
begin
  select jobid into v_job_id
  from cron.job
  where jobname = 'process-expired-checkouts';

  if v_job_id is not null then
    perform cron.unschedule(v_job_id);
  end if;

  perform cron.schedule(
    'process-expired-checkouts',
    '*/5 * * * *',
    'select public.process_expired_checkouts()'
  );
end;
$$;
