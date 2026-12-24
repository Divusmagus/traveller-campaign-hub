-- December 2026: character sheet pictures.
-- Lets every signed-in player upload pictures for character sheets into this campaign's
-- "chars" folder of the hub-images bucket (made by hub2_images.sql, which must be run first).
-- Pictures are readable by anyone with their link, like lore pictures; the file names are long
-- and random. Only the GM can delete. Run once in the Supabase SQL editor. Safe to run again.
create or replace function public.hub2_can_upload_char(p_folder text, p_sub text)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or p_sub is distinct from 'chars' then return false; end if;
  if p_folder is null or p_folder !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  return exists (select 1 from hub2_rows where campaign = p_folder::uuid and kind = 'doc' and id = 'rules');
end $$;
revoke all on function public.hub2_can_upload_char(text, text) from public;
grant execute on function public.hub2_can_upload_char(text, text) to authenticated;

drop policy if exists "hub char images upload" on storage.objects;
create policy "hub char images upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'hub-images'
    and public.hub2_can_upload_char((storage.foldername(name))[1], (storage.foldername(name))[2]));
