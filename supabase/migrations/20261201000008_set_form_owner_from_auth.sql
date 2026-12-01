create or replace function public.set_order_form_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role public.profiles.role%type;
  v_is_active boolean;
begin
  select role, is_active
  into v_role, v_is_active
  from public.profiles
  where id = auth.uid();

  if not found or not v_is_active or v_role not in ('admin', 'staff') then
    raise exception 'An active staff or admin account is required to manage forms';
  end if;

  if v_role = 'staff' then
    new.created_by := auth.uid();
  elsif new.created_by is null then
    new.created_by := auth.uid();
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id = new.created_by
      and p.role in ('admin', 'staff')
  ) then
    raise exception 'Form owner must be an admin or staff member';
  end if;

  return new;
end;
$$;
