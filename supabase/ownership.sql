-- Activity Hub: har bir material faqat muallifi (yoki admin) tomonidan o'zgartiriladi.
-- Supabase → SQL Editor → shu faylni joylab "Run" bosing. Qayta ishga tushirsa ham xavfsiz.
-- Ko'rish hamma ustozlar uchun ochiq qoladi.

create or replace function public.my_email() returns text
language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

-- Shu material ustida o'zgartirish huquqi bormi (yangi material bo'lsa ham true)
create or replace function public.can_edit_item(item_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_teacher() and (
    public.is_admin()
    or not exists (select 1 from items where id::text = item_id)
    or exists (select 1 from items where id::text = item_id and lower(coalesce(created_by, '')) = public.my_email())
  );
$$;

drop policy if exists "teachers all items" on public.items;
drop policy if exists "teachers read items" on public.items;
drop policy if exists "teachers add own items" on public.items;
drop policy if exists "owners update items" on public.items;
drop policy if exists "owners delete items" on public.items;

create policy "teachers read items" on public.items for select
  using (public.is_teacher());
create policy "teachers add own items" on public.items for insert
  with check (public.is_teacher() and (public.is_admin() or lower(coalesce(created_by, '')) = public.my_email()));
create policy "owners update items" on public.items for update
  using (public.is_teacher() and (public.is_admin() or lower(coalesce(created_by, '')) = public.my_email()))
  with check (public.is_admin() or lower(coalesce(created_by, '')) = public.my_email());
create policy "owners delete items" on public.items for delete
  using (public.is_teacher() and (public.is_admin() or lower(coalesce(created_by, '')) = public.my_email()));

-- Fayllar: items/<id>/... ni faqat material egasi yoki admin o'zgartiradi
drop policy if exists "teachers insert files" on storage.objects;
drop policy if exists "teachers update files" on storage.objects;
drop policy if exists "teachers delete files" on storage.objects;
create policy "teachers insert files" on storage.objects for insert
  with check (bucket_id = 'materials' and public.can_edit_item((storage.foldername(name))[2]));
create policy "teachers update files" on storage.objects for update
  using (bucket_id = 'materials' and public.can_edit_item((storage.foldername(name))[2]));
create policy "teachers delete files" on storage.objects for delete
  using (bucket_id = 'materials' and public.can_edit_item((storage.foldername(name))[2]));
