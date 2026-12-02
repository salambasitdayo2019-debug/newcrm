create or replace function public.enforce_order_name_not_test()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.customer_name ilike '%test%' then
    raise exception 'Orders with test in the customer name are automatically removed';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_order_name_not_test on public.orders;
create trigger enforce_order_name_not_test
before insert or update of customer_name on public.orders
for each row execute function public.enforce_order_name_not_test();

drop policy if exists admin_orders_delete on public.orders;
create policy admin_orders_delete
  on public.orders for delete to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active
        and p.role = 'admin'
    )
  );

create or replace function public.enforce_internal_order_note_integrity()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.author_id := auth.uid();
    new.created_at := now();
    return new;
  end if;

  if tg_op = 'DELETE' and pg_trigger_depth() > 1 then
    return old;
  end if;

  raise exception 'Internal order notes cannot be changed or deleted';
end;
$$;

delete from public.orders
where customer_name ilike '%test%';
