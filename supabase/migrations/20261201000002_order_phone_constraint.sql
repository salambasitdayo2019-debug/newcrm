do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'orders_phone_format_check'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_phone_format_check
      check (
        phone is not null
        and phone ~ '^(0[0-9]{10}|[+][1-9][0-9]{1,14})$'
      ) not valid;
  end if;
end;
$$;
