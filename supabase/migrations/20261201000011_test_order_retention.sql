drop trigger if exists enforce_order_name_not_test on public.orders;
drop function if exists public.enforce_order_name_not_test();

create or replace function public.delete_expired_test_orders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  delete from public.orders
  where customer_name ilike '%test%'
    and created_at <= now() - interval '10 minutes';

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.delete_expired_test_orders() from public, anon, authenticated;

do $$
declare
  v_job_id bigint;
begin
  select jobid into v_job_id
  from cron.job
  where jobname = 'delete-expired-test-orders';

  if v_job_id is not null then
    perform cron.unschedule(v_job_id);
  end if;

  perform cron.schedule(
    'delete-expired-test-orders',
    '* * * * *',
    'select public.delete_expired_test_orders()'
  );
end;
$$;
