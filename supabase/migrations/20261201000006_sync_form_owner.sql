create or replace function public.sync_form_owner_to_existing_orders()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_name text;
begin
  if new.created_by is not distinct from old.created_by then
    return new;
  end if;

  select full_name into v_owner_name
  from public.profiles
  where id = new.created_by;

  if not found then
    raise exception 'Form owner was not found';
  end if;

  update public.orders
  set staff_id = new.created_by,
      staff_name = v_owner_name
  where form_id = new.id
    and (staff_id is distinct from new.created_by or staff_name is distinct from v_owner_name);

  update public.checkout_sessions
  set staff_id = new.created_by,
      staff_name = v_owner_name
  where form_id = new.id
    and (staff_id is distinct from new.created_by or staff_name is distinct from v_owner_name);

  return new;
end;
$$;

drop trigger if exists sync_form_owner_to_existing_orders on public.order_forms;
create trigger sync_form_owner_to_existing_orders
after update of created_by on public.order_forms
for each row execute function public.sync_form_owner_to_existing_orders();
