alter table public.orders enable row level security;

drop policy if exists staff_own_orders_select on public.orders;
create policy staff_own_orders_select
  on public.orders for select to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active
        and (
          p.role = 'admin'
          or exists (
            select 1
            from public.order_forms f
            where f.id = orders.form_id
              and f.created_by = p.id
          )
        )
    )
  );

drop policy if exists orders_staff_visibility_guard on public.orders;
create policy orders_staff_visibility_guard
  on public.orders as restrictive for select to public
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active
        and (
          p.role = 'admin'
          or exists (
            select 1
            from public.order_forms f
            where f.id = orders.form_id
              and f.created_by = p.id
          )
        )
    )
  );

drop policy if exists staff_own_orders_update on public.orders;
create policy staff_own_orders_update
  on public.orders for update to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active
        and (
          p.role = 'admin'
          or exists (
            select 1
            from public.order_forms f
            where f.id = orders.form_id
              and f.created_by = p.id
          )
        )
    )
  )
  with check (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active
        and (
          p.role = 'admin'
          or exists (
            select 1
            from public.order_forms f
            where f.id = orders.form_id
              and f.created_by = p.id
          )
        )
    )
  );

drop policy if exists orders_staff_update_guard on public.orders;
create policy orders_staff_update_guard
  on public.orders as restrictive for update to public
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active
        and (
          p.role = 'admin'
          or exists (
            select 1
            from public.order_forms f
            where f.id = orders.form_id
              and f.created_by = p.id
          )
        )
    )
  )
  with check (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active
        and (
          p.role = 'admin'
          or exists (
            select 1
            from public.order_forms f
            where f.id = orders.form_id
              and f.created_by = p.id
          )
        )
    )
  );

alter table public.order_status_history enable row level security;
drop policy if exists order_status_history_staff_read on public.order_status_history;
create policy order_status_history_staff_read
  on public.order_status_history for select to authenticated
  using (
    exists (
      select 1
      from public.orders o
      join public.profiles p on p.id = (select auth.uid())
      where o.id = order_status_history.order_id
        and p.is_active
        and (
          p.role = 'admin'
          or exists (
            select 1
            from public.order_forms f
            where f.id = o.form_id
              and f.created_by = p.id
          )
        )
    )
  );
drop policy if exists order_status_history_staff_read_guard on public.order_status_history;
create policy order_status_history_staff_read_guard
  on public.order_status_history as restrictive for select to public
  using (
    exists (
      select 1
      from public.orders o
      join public.profiles p on p.id = (select auth.uid())
      where o.id = order_status_history.order_id
        and p.is_active
        and (
          p.role = 'admin'
          or exists (
            select 1
            from public.order_forms f
            where f.id = o.form_id
              and f.created_by = p.id
          )
        )
    )
  );
drop policy if exists order_status_history_staff_insert on public.order_status_history;
create policy order_status_history_staff_insert
  on public.order_status_history for insert to authenticated
  with check (
    exists (
      select 1
      from public.orders o
      join public.profiles p on p.id = (select auth.uid())
      where o.id = order_status_history.order_id
        and p.is_active
        and (
          p.role = 'admin'
          or exists (
            select 1
            from public.order_forms f
            where f.id = o.form_id
              and f.created_by = p.id
          )
        )
    )
  );
drop policy if exists order_status_history_staff_insert_guard on public.order_status_history;
create policy order_status_history_staff_insert_guard
  on public.order_status_history as restrictive for insert to public
  with check (
    exists (
      select 1
      from public.orders o
      join public.profiles p on p.id = (select auth.uid())
      where o.id = order_status_history.order_id
        and p.is_active
        and (
          p.role = 'admin'
          or exists (
            select 1
            from public.order_forms f
            where f.id = o.form_id
              and f.created_by = p.id
          )
        )
    )
  );

alter table public.order_activity_log enable row level security;
drop policy if exists order_activity_log_staff_read on public.order_activity_log;
create policy order_activity_log_staff_read
  on public.order_activity_log for select to authenticated
  using (
    exists (
      select 1
      from public.orders o
      join public.profiles p on p.id = (select auth.uid())
      where o.id = order_activity_log.order_id
        and p.is_active
        and (
          p.role = 'admin'
          or exists (
            select 1
            from public.order_forms f
            where f.id = o.form_id
              and f.created_by = p.id
          )
        )
    )
  );
drop policy if exists order_activity_log_staff_read_guard on public.order_activity_log;
create policy order_activity_log_staff_read_guard
  on public.order_activity_log as restrictive for select to public
  using (
    exists (
      select 1
      from public.orders o
      join public.profiles p on p.id = (select auth.uid())
      where o.id = order_activity_log.order_id
        and p.is_active
        and (
          p.role = 'admin'
          or exists (
            select 1
            from public.order_forms f
            where f.id = o.form_id
              and f.created_by = p.id
          )
        )
    )
  );
drop policy if exists order_activity_log_staff_insert on public.order_activity_log;
create policy order_activity_log_staff_insert
  on public.order_activity_log for insert to authenticated
  with check (
    exists (
      select 1
      from public.orders o
      join public.profiles p on p.id = (select auth.uid())
      where o.id = order_activity_log.order_id
        and p.is_active
        and (
          p.role = 'admin'
          or exists (
            select 1
            from public.order_forms f
            where f.id = o.form_id
              and f.created_by = p.id
          )
        )
    )
  );
drop policy if exists order_activity_log_staff_insert_guard on public.order_activity_log;
create policy order_activity_log_staff_insert_guard
  on public.order_activity_log as restrictive for insert to public
  with check (
    exists (
      select 1
      from public.orders o
      join public.profiles p on p.id = (select auth.uid())
      where o.id = order_activity_log.order_id
        and p.is_active
        and (
          p.role = 'admin'
          or exists (
            select 1
            from public.order_forms f
            where f.id = o.form_id
              and f.created_by = p.id
          )
        )
    )
  );

drop policy if exists order_internal_notes_read on public.order_internal_notes;
drop policy if exists order_internal_notes_insert on public.order_internal_notes;
create policy order_internal_notes_read
  on public.order_internal_notes for select to authenticated
  using (
    exists (
      select 1
      from public.orders o
      join public.profiles p on p.id = (select auth.uid())
      where o.id = order_internal_notes.order_id
        and p.is_active
        and (
          p.role = 'admin'
          or exists (
            select 1
            from public.order_forms f
            where f.id = o.form_id
              and f.created_by = p.id
          )
        )
    )
  );
create policy order_internal_notes_insert
  on public.order_internal_notes for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and exists (
      select 1
      from public.orders o
      join public.profiles p on p.id = (select auth.uid())
      where o.id = order_internal_notes.order_id
        and p.is_active
        and (
          p.role = 'admin'
          or exists (
            select 1
            from public.order_forms f
            where f.id = o.form_id
              and f.created_by = p.id
          )
        )
    )
  );

create or replace function public.get_visible_order_stats()
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  select jsonb_build_object(
    'total', count(*),
    'today', count(*) filter (
      where created_at >= (
        (now() at time zone 'Africa/Lagos')::date::timestamp
        at time zone 'Africa/Lagos'
      )
      and created_at < (
        ((now() at time zone 'Africa/Lagos')::date + 1)::timestamp
        at time zone 'Africa/Lagos'
      )
    ),
    'unconfirmed', count(*) filter (where status = 'unconfirmed'),
    'confirmed', count(*) filter (where status = 'confirmed'),
    'in_process', count(*) filter (where status = 'in_process'),
    'delivered', count(*) filter (where status = 'delivered'),
    'cancelled', count(*) filter (where status = 'cancelled'),
    'delivered_revenue', coalesce(sum(total_price) filter (where status = 'delivered'), 0)
  )
  from public.orders;
$$;

revoke all on function public.get_visible_order_stats() from public, anon;
grant execute on function public.get_visible_order_stats() to authenticated;
revoke all on function public.get_order_stats() from public, anon, authenticated;
