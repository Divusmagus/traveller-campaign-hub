-- December 2026: the character builder (hub 2.16).
-- Adds the 'char' row kind and lets each player save their own character while they build it.
-- Run once in the Supabase SQL editor (after hub2_lore.sql). Safe to run again.
alter table public.hub2_rows drop constraint if exists hub2_rows_kind_check;
alter table public.hub2_rows add constraint hub2_rows_kind_check
  check (kind in ('doc','world','mission','intel','contact','lore','char'));

create or replace function public.hub2_push(
  p_campaign uuid, p_rows jsonb, p_log jsonb default '[]'::jsonb,
  p_who text default null, p_force boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  g boolean := public.hub2_is_gm(p_campaign);
  x jsonb; cur public.hub2_rows; k text; i text; d jsonb; base bigint;
  conflicts jsonb := '[]'::jsonb; skipped jsonb := '[]'::jsonb; done jsonb := '[]'::jsonb;
  locked boolean := false; seeded boolean; nr bigint; any_public boolean := false; wrote int := 0;
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_typeof(coalesce(p_log, '[]'::jsonb)) <> 'array' then
    raise exception 'hub2_push: rows and log must be arrays';
  end if;
  if jsonb_array_length(p_rows) > 3000 or octet_length(p_rows::text) > 4000000 then
    raise exception 'hub2_push: too much data in one save';
  end if;

  -- one save at a time per campaign keeps the version checks simple
  perform pg_advisory_xact_lock(hashtext('hub2:' || p_campaign::text));

  select exists(select 1 from hub2_rows where campaign = p_campaign) into seeded;
  select coalesce((data->>'locked')::boolean, false) into locked
    from hub2_rows where campaign = p_campaign and kind = 'doc' and id = 'ship';
  locked := coalesce(locked, false);

  if not (g and p_force) then
    for x in select * from jsonb_array_elements(p_rows) loop
      base := coalesce((x->>'base')::bigint, 0);
      select * into cur from hub2_rows
        where campaign = p_campaign and kind = x->>'k' and id = x->>'id';
      if coalesce(cur.rev, 0) <> base then
        conflicts := conflicts || jsonb_build_object('k', x->>'k', 'id', x->>'id');
      end if;
      cur := null;
    end loop;
    if jsonb_array_length(conflicts) > 0 then
      return jsonb_build_object('ok', false, 'gm', g, 'conflicts', conflicts);
    end if;
  end if;

  for x in select * from jsonb_array_elements(p_rows) loop
    k := x->>'k'; i := x->>'id'; d := coalesce(x->'d', '{}'::jsonb);
    select * into cur from hub2_rows where campaign = p_campaign and kind = k and id = i;

    if not g then
      if locked or not seeded then
        skipped := skipped || jsonb_build_object('k', k, 'id', i); cur := null; continue;
      end if;
      if k = 'doc' and i in ('ship', 'live', 'notes') and cur.rev is not null
         and not cur.deleted and not coalesce((x->>'del')::boolean, false) then
        if i = 'ship' then d := d || jsonb_build_object('locked', cur.data->'locked'); end if;
        nr := nextval('public.hub2_seq');
        update hub2_rows set data = d, rev = nr, updated_at = now(), updated_by = left(p_who, 80)
          where campaign = p_campaign and kind = k and id = i;
      elsif k = 'world' and cur.rev is not null and not cur.deleted and not cur.gm_only then
        nr := nextval('public.hub2_seq');
        update hub2_rows
           set data = cur.data || jsonb_build_object('visits', coalesce(d->'visits', '[]'::jsonb)),
               rev = nr, updated_at = now(), updated_by = left(p_who, 80)
         where campaign = p_campaign and kind = k and id = i;
      -- lore pages: with the GM's permission, players add pages and edit or delete their own.
      -- The GM's hidden part ("gm") of a page is kept as it was.
      elsif k = 'lore' and coalesce((select (data->'perms'->>'loreAdd')::boolean from hub2_rows
                                        where campaign = p_campaign and kind = 'doc' and id = 'rules'), false)
            and auth.uid() is not null
            and (cur.rev is null or (not cur.deleted and not cur.gm_only and cur.data->>'owner' = auth.uid()::text)) then
        nr := nextval('public.hub2_seq');
        if coalesce((x->>'del')::boolean, false) then
          update hub2_rows set data = '{}'::jsonb, deleted = true, rev = nr, updated_at = now(), updated_by = left(p_who, 80)
            where campaign = p_campaign and kind = k and id = i;
        else
          d := (d - 'gm') || jsonb_build_object('owner', auth.uid()::text);
          if cur.data ? 'gm' then d := d || jsonb_build_object('gm', cur.data->'gm'); end if;
          insert into hub2_rows as t (campaign, kind, id, data, gm_only, deleted, rev, updated_at, updated_by)
            values (p_campaign, k, i, d, false, false, nr, now(), left(p_who, 80))
            on conflict (campaign, kind, id) do update
              set data = excluded.data, rev = excluded.rev, updated_at = now(), updated_by = excluded.updated_by;
        end if;
      -- character builder: each player saves their own character rows (not GM-only ones)
      elsif k = 'char' and not coalesce((x->>'gm')::boolean, false)
            and (cur.rev is null or not cur.gm_only) then
        nr := nextval('public.hub2_seq');
        insert into hub2_rows as t (campaign, kind, id, data, gm_only, deleted, rev, updated_at, updated_by)
          values (p_campaign, k, i, case when coalesce((x->>'del')::boolean, false) then '{}'::jsonb else d end,
                  false, coalesce((x->>'del')::boolean, false), nr, now(), left(p_who, 80))
          on conflict (campaign, kind, id) do update
            set data = excluded.data, deleted = excluded.deleted, rev = excluded.rev,
                updated_at = now(), updated_by = excluded.updated_by;
      else
        skipped := skipped || jsonb_build_object('k', k, 'id', i); cur := null; continue;
      end if;
      any_public := true;
    else
      nr := nextval('public.hub2_seq');
      insert into hub2_rows as t (campaign, kind, id, data, gm_only, deleted, rev, updated_at, updated_by)
        values (p_campaign, k, i,
                case when coalesce((x->>'del')::boolean, false) then '{}'::jsonb else d end,
                coalesce((x->>'gm')::boolean, false), coalesce((x->>'del')::boolean, false),
                nr, now(), 'GM')
        on conflict (campaign, kind, id) do update
          set data = excluded.data, gm_only = excluded.gm_only, deleted = excluded.deleted,
              rev = excluded.rev, updated_at = now(), updated_by = 'GM';
      if not coalesce((x->>'gm')::boolean, false) or (cur.rev is not null and not cur.gm_only) then
        any_public := true;
      end if;
    end if;
    wrote := wrote + 1;
    done := done || jsonb_build_object('k', k, 'id', i, 'rev', nr);
    cur := null;
  end loop;

  -- history entries; a GM change that only touched GM-only rows stays GM-only
  if (g or (seeded and not locked)) and jsonb_array_length(coalesce(p_log, '[]'::jsonb)) between 1 and 40 then
    insert into hub2_audit (campaign, cid, at, day, who, gm, secret, text)
    select p_campaign, left(e->>'c', 40),
           -- the GM may bring in older history (imports keep their original times and names)
           case when g and (e->>'t') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T' then (e->>'t')::timestamptz else now() end,
           case when (e->>'day') ~ '^-?[0-9]{1,7}$' then (e->>'day')::int end,
           case when g then coalesce(nullif(left(e->>'who', 80), ''), 'GM') else left(coalesce(p_who, 'Player'), 80) end,
           case when g then coalesce((e->>'gm')::boolean, true) else false end,
           g and ((wrote > 0 and not any_public) or coalesce((e->>'secret')::boolean, false)), left(e->>'text', 600)
      from jsonb_array_elements(p_log) e
     where length(coalesce(e->>'text', '')) > 0;
  end if;

  return jsonb_build_object('ok', true, 'gm', g, 'done', done, 'skipped', skipped);
end $$;

revoke all on function public.hub2_push(uuid, jsonb, jsonb, text, boolean) from public;
grant execute on function public.hub2_push(uuid, jsonb, jsonb, text, boolean) to anon, authenticated;
