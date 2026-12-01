create or replace function public.enforce_order_form_attribution()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_id uuid;
  v_owner_name text;
  v_form_name text;
begin
  if new.form_id is null then
    if new.staff_id is not null then
      raise exception 'Staff attribution requires an order form';
    end if;
    return new;
  end if;

  select f.created_by, p.full_name, f.form_name
  into v_owner_id, v_owner_name, v_form_name
  from public.order_forms f
  join public.profiles p on p.id = f.created_by
  where f.id = new.form_id;

  if not found then
    raise exception 'Order form owner was not found';
  end if;

  new.staff_id := v_owner_id;
  new.staff_name := v_owner_name;
  new.form_name := v_form_name;
  return new;
end;
$$;

drop trigger if exists enforce_order_form_attribution on public.orders;
create trigger enforce_order_form_attribution
before insert or update of form_id, staff_id, staff_name, form_name on public.orders
for each row execute function public.enforce_order_form_attribution();

update public.orders o
set staff_id = f.created_by,
    staff_name = p.full_name
from public.order_forms f
join public.profiles p on p.id = f.created_by
where o.form_id = f.id
  and (
    o.staff_id is distinct from f.created_by
    or o.staff_name is distinct from p.full_name
  );

create or replace function public.can_access_order(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.orders o
    join public.profiles p on p.id = (select auth.uid())
    where o.id = p_order_id
      and p.is_active
      and (p.role = 'admin' or o.staff_id = p.id)
  );
$$;

revoke all on function public.can_access_order(uuid) from public;
grant execute on function public.can_access_order(uuid) to anon, authenticated;

alter table public.orders enable row level security;

drop policy if exists staff_own_orders_select on public.orders;
create policy staff_own_orders_select
  on public.orders for select to authenticated
  using (public.can_access_order(orders.id));

drop policy if exists orders_staff_visibility_guard on public.orders;
create policy orders_staff_visibility_guard
  on public.orders as restrictive for select to public
  using (public.can_access_order(orders.id));

drop policy if exists staff_own_orders_update on public.orders;
create policy staff_own_orders_update
  on public.orders for update to authenticated
  using (public.can_access_order(orders.id))
  with check (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active
        and (p.role = 'admin' or orders.staff_id = p.id)
    )
  );

drop policy if exists orders_staff_update_guard on public.orders;
create policy orders_staff_update_guard
  on public.orders as restrictive for update to public
  using (public.can_access_order(orders.id))
  with check (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active
        and (p.role = 'admin' or orders.staff_id = p.id)
    )
  );

drop policy if exists orders_staff_insert on public.orders;
create policy orders_staff_insert
  on public.orders for insert to authenticated
  with check (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active
        and (p.role = 'admin' or orders.staff_id = p.id)
    )
  );

drop policy if exists orders_staff_insert_guard on public.orders;
create policy orders_staff_insert_guard
  on public.orders as restrictive for insert to public
  with check (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active
        and (p.role = 'admin' or orders.staff_id = p.id)
    )
  );

alter table public.order_status_history enable row level security;
drop policy if exists order_status_history_staff_read on public.order_status_history;
create policy order_status_history_staff_read
  on public.order_status_history for select to authenticated
  using (public.can_access_order(order_status_history.order_id));
drop policy if exists order_status_history_staff_read_guard on public.order_status_history;
create policy order_status_history_staff_read_guard
  on public.order_status_history as restrictive for select to public
  using (public.can_access_order(order_status_history.order_id));
drop policy if exists order_status_history_staff_insert on public.order_status_history;
create policy order_status_history_staff_insert
  on public.order_status_history for insert to authenticated
  with check (public.can_access_order(order_status_history.order_id));
drop policy if exists order_status_history_staff_insert_guard on public.order_status_history;
create policy order_status_history_staff_insert_guard
  on public.order_status_history as restrictive for insert to public
  with check (public.can_access_order(order_status_history.order_id));

alter table public.order_activity_log enable row level security;
drop policy if exists order_activity_log_staff_read on public.order_activity_log;
create policy order_activity_log_staff_read
  on public.order_activity_log for select to authenticated
  using (public.can_access_order(order_activity_log.order_id));
drop policy if exists order_activity_log_staff_read_guard on public.order_activity_log;
create policy order_activity_log_staff_read_guard
  on public.order_activity_log as restrictive for select to public
  using (public.can_access_order(order_activity_log.order_id));
drop policy if exists order_activity_log_staff_insert on public.order_activity_log;
create policy order_activity_log_staff_insert
  on public.order_activity_log for insert to authenticated
  with check (public.can_access_order(order_activity_log.order_id));
drop policy if exists order_activity_log_staff_insert_guard on public.order_activity_log;
create policy order_activity_log_staff_insert_guard
  on public.order_activity_log as restrictive for insert to public
  with check (public.can_access_order(order_activity_log.order_id));

alter table public.order_internal_notes enable row level security;
drop policy if exists order_internal_notes_read on public.order_internal_notes;
create policy order_internal_notes_read
  on public.order_internal_notes for select to authenticated
  using (public.can_access_order(order_internal_notes.order_id));
drop policy if exists order_internal_notes_insert on public.order_internal_notes;
create policy order_internal_notes_insert
  on public.order_internal_notes for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and public.can_access_order(order_internal_notes.order_id)
  );
