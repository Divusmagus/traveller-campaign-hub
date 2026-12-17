-- December 2026: picture uploads for lore pages.
-- Creates a public "hub-images" storage bucket. Pictures are readable by anyone with their link
-- (so Roll20 handouts can show them); file names are long and random, so nobody can find one
-- they were not given. Only the GM, and players while the GM's "Add lore pages" permission is on,
-- can upload, and only into this campaign's folder. Only the GM can delete.
-- Run once in the Supabase SQL editor. Safe to run again.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hub-images', 'hub-images', true, 2097152, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.hub2_can_upload(p_folder text, p_delete boolean default false)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare c uuid;
begin
  if p_folder is null or p_folder !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  c := p_folder::uuid;
  if public.hub2_is_gm(c) then return true; end if;
  if p_delete then return false; end if;
  return coalesce((select (data->'perms'->>'loreAdd')::boolean from hub2_rows
                    where campaign = c and kind = 'doc' and id = 'rules'), false);
end $$;
revoke all on function public.hub2_can_upload(text, boolean) from public;
grant execute on function public.hub2_can_upload(text, boolean) to anon, authenticated;

drop policy if exists "hub images upload" on storage.objects;
create policy "hub images upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'hub-images' and public.hub2_can_upload((storage.foldername(name))[1]));
drop policy if exists "hub images delete" on storage.objects;
create policy "hub images delete" on storage.objects for delete to authenticated
  using (bucket_id = 'hub-images' and public.hub2_can_upload((storage.foldername(name))[1], true));
