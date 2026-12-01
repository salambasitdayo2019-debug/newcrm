drop policy if exists order_internal_notes_access on public.order_internal_notes;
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
        and (p.role = 'admin' or o.staff_id = p.id)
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
        and (p.role = 'admin' or o.staff_id = p.id)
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

  raise exception 'Internal order notes cannot be changed or deleted';
end;
$$;

drop trigger if exists enforce_internal_order_note_integrity on public.order_internal_notes;
create trigger enforce_internal_order_note_integrity
before insert or update or delete on public.order_internal_notes
for each row execute function public.enforce_internal_order_note_integrity();
