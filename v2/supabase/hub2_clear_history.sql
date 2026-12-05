-- Run once in the Supabase SQL editor (version 2.8.5 and later).
-- Lets the GM clear the campaign's change history from GM Settings > Backups and resets.
create or replace function public.hub2_clear_history(p_campaign uuid)
returns bigint language plpgsql volatile security definer set search_path = public as $$
declare n bigint;
begin
  if not public.hub2_is_gm(p_campaign) then
    raise exception 'Only the GM can clear the change history';
  end if;
  -- the newest entry removed; browsers drop anything up to it from their own copies
  select coalesce(max(seq), 0) into n from hub2_audit where campaign = p_campaign;
  delete from hub2_audit where campaign = p_campaign and seq <= n;
  return n;
end $$;
revoke all on function public.hub2_clear_history(uuid) from public;
grant execute on function public.hub2_clear_history(uuid) to anon, authenticated;
