-- Traveller Campaign Hub v2: online storage
-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- It only ADDS new tables and functions (all named hub2_...). The live v16 hub's
-- tables and functions are not touched, so both sites can run side by side.
-- GM sign-in reuses your existing GM account through traveller_gm_status_v11.

create sequence if not exists public.hub2_seq;

-- One row per shared document (ship, rules, notes...), per world and per mission.
create table if not exists public.hub2_rows (
  campaign   uuid        not null,
  kind       text        not null,
  id         text        not null check (length(id) between 1 and 80),
  data       jsonb       not null default '{}'::jsonb,
  gm_only    boolean     not null default false,
  deleted    boolean     not null default false,
  rev        bigint      not null default nextval('public.hub2_seq'),
  updated_at timestamptz not null default now(),
  updated_by text,
  primary key (campaign, kind, id)
);
create index if not exists hub2_rows_rev on public.hub2_rows (campaign, rev);
-- v2.3: intel handouts and contacts are stored as rows too (safe to run again)
alter table public.hub2_rows drop constraint if exists hub2_rows_kind_check;
alter table public.hub2_rows add constraint hub2_rows_kind_check
  check (kind in ('doc','world','mission','intel','contact','lore','char'));

-- Change history.
create table if not exists public.hub2_audit (
  seq      bigint      primary key default nextval('public.hub2_seq'),
  campaign uuid        not null,
  cid      text,
  at       timestamptz not null default now(),
  day      integer,
  who      text,
  gm       boolean     not null default false,
  secret   boolean     not null default false,
  text     text        not null
);
create index if not exists hub2_audit_c on public.hub2_audit (campaign, seq);

-- Locked down: the tables are reachable only through the functions below.
alter table public.hub2_rows  enable row level security;
alter table public.hub2_audit enable row level security;
revoke all on public.hub2_rows, public.hub2_audit from anon, authenticated;

-- Is the signed-in user this campaign's GM? Uses the live hub's existing GM check.
create or replace function public.hub2_is_gm(p_campaign uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare ok text;
begin
  if auth.uid() is null then return false; end if;
  execute 'select (public.traveller_gm_status_v11($1))::text' into ok using p_campaign;
  return coalesce(ok, 'false') = 'true';
exception when others then
  return false;
end $$;

-- Everything that changed after p_since. Players never receive GM-only rows
-- (hidden worlds and missions, encounter tables), GM notes on worlds, or GM-only history.
create or replace function public.hub2_pull(p_campaign uuid, p_since bigint default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  g boolean := public.hub2_is_gm(p_campaign);
  r jsonb; a jsonb; mx bigint; ma bigint;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
           'k', kind, 'id', id, 'rev', rev,
           'del', deleted or (gm_only and not g), 'gm', gm_only and g,
           'd', case when deleted or (gm_only and not g) then null
                     when kind in ('world','contact','intel','lore') and not g then data - 'gm'
                     else data end) order by rev), '[]'::jsonb)
    into r
    from hub2_rows where campaign = p_campaign and rev > p_since;

  select coalesce(jsonb_agg(jsonb_build_object(
           's', seq, 'c', cid, 't', at, 'day', day, 'who', who, 'gm', gm, 'text', text) order by seq), '[]'::jsonb)
    into a
    from (select * from hub2_audit
           where campaign = p_campaign and seq > p_since and (g or not secret)
           order by seq desc limit 600) q;

  select coalesce(max(rev), 0) into mx from hub2_rows  where campaign = p_campaign;
  select coalesce(max(seq), 0) into ma from hub2_audit where campaign = p_campaign;
  return jsonb_build_object('gm', g, 'rev', greatest(mx, ma, p_since),
                            'empty', mx = 0, 'rows', r, 'audit', a);
end $$;

-- Save changes. Each row says which version it was edited from ("base"); if someone
-- else saved that row since, nothing is written and the conflicting rows come back,
-- so the browser can merge and try again.
-- Players may only change the ship, shared-draft and notes documents, and the visit
-- log of worlds they can see. Everything else needs the GM. While the GM has the
-- hub locked, players cannot change anything.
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

revoke all on function public.hub2_is_gm(uuid) from public;
revoke all on function public.hub2_pull(uuid, bigint) from public;
revoke all on function public.hub2_push(uuid, jsonb, jsonb, text, boolean) from public;
grant execute on function public.hub2_is_gm(uuid) to anon, authenticated;
grant execute on function public.hub2_pull(uuid, bigint) to anon, authenticated;
grant execute on function public.hub2_push(uuid, jsonb, jsonb, text, boolean) to anon, authenticated;

-- Quick check after running: should return {"gm": false, "rev": 0, "empty": true, ...}
-- select public.hub2_pull('21840000-0000-4000-8000-000000000001', 0);

-- Clear the change history (GM only).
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
