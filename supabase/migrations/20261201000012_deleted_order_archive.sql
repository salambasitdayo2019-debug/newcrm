create table if not exists public.deleted_orders (
  id bigint generated always as identity primary key,
  order_id uuid not null,
  deleted_at timestamptz not null default now(),
  deleted_by uuid references public.profiles(id) on delete set null,
  deletion_reason text not null check (deletion_reason in ('manual', 'automatic_test_cleanup')),
  order_data jsonb not null
);

create index if not exists deleted_orders_deleted_at_idx
  on public.deleted_orders (deleted_at desc);

alter table public.deleted_orders enable row level security;

drop policy if exists admin_deleted_orders_select on public.deleted_orders;
create policy admin_deleted_orders_select
  on public.deleted_orders for select to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active
        and p.role = 'admin'
    )
  );

revoke all on table public.deleted_orders from public, anon, authenticated;
grant select on table public.deleted_orders to authenticated;

create or replace function public.archive_deleted_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reason text := coalesce(
    nullif(current_setting('app.order_delete_reason', true), ''),
    'manual'
  );
begin
  insert into public.deleted_orders (order_id, deleted_by, deletion_reason, order_data)
  values (old.id, auth.uid(), v_reason, to_jsonb(old));
  return old;
end;
$$;

drop trigger if exists archive_deleted_order on public.orders;
create trigger archive_deleted_order
before delete on public.orders
for each row execute function public.archive_deleted_order();

create or replace function public.delete_expired_test_orders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  perform set_config('app.order_delete_reason', 'automatic_test_cleanup', true);

  delete from public.orders
  where customer_name ilike '%test%'
    and created_at <= now() - interval '10 minutes';

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.delete_expired_test_orders() from public, anon, authenticated;
