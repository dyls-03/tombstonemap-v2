-- Apply ONCE after 20261021000000_create_spots.sql. No existing spots are deleted.
-- First take an external database backup. The snapshot below is not disaster recovery.
begin;

lock table public.spots in access exclusive mode;

-- Permissive policies OR together. An unexpected pre-existing policy could
-- otherwise continue exposing rows after the new visibility rules are added.
-- Stop for an owner review; never silently delete unknown access policies.
do $$
begin
  if (select count(*) from pg_policies where schemaname = 'public' and tablename = 'spots') <> 1
    or not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'spots'
        and policyname = 'Published spots are publicly readable'
        and cmd = 'SELECT' and permissive = 'PERMISSIVE'
        and cardinality(roles) = 2
        and roles @> array['anon','authenticated']::name[]
    ) then
    raise exception 'Unexpected spots policies. Review database access before applying the accounts migration.';
  end if;
end;
$$;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.spots_before_accounts_20261205 as table public.spots;
alter table private.spots_before_accounts_20261205 enable row level security;
revoke all on private.spots_before_accounts_20261205 from public, anon, authenticated;
comment on table private.spots_before_accounts_20261205 is
  'Pre-migration snapshot. Owner-only. Export separately, verify migration, then drop within 30 days (2027-01-04 if applied 2026-12-05).';

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  user_number bigint generated always as identity unique,
  display_name text not null default 'Member' check (length(trim(display_name)) between 1 and 80),
  role text not null default 'member' check (role in ('member', 'admin')),
  points integer not null default 0 check (points >= 0),
  tier integer generated always as (case when points >= 150 then 3 when points >= 50 then 2 else 1 end) stored,
  terms_version text,
  privacy_version text,
  accepted_at timestamptz,
  adult_confirmed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant select, update on public.profiles to service_role;
revoke all on sequence public.profiles_user_number_seq from public, anon, authenticated;

alter table public.spots
  add column visibility text not null default 'public' check (visibility in ('public', 'members', 'private')),
  add column required_tier integer not null default 1 check (required_tier between 1 and 3);
alter table public.spots enable row level security;
alter table public.spots add constraint spots_tier_matches_visibility
  check (visibility = 'members' or required_tier = 1);
create index spots_owner_idx on public.spots(created_by) where created_by is not null;
create index spots_access_idx on public.spots(status, visibility, required_tier);

create table private.moderation_log (
  id bigint generated always as identity primary key,
  spot_id uuid references public.spots(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('approve', 'reject', 'archive', 'edit', 'delete')),
  reason text check (length(reason) <= 1000),
  created_at timestamptz not null default now()
);
alter table private.moderation_log enable row level security;
revoke all on private.moderation_log from public, anon, authenticated;

-- A stale JWT after sign-out/account deletion must not unlock member data.
create function private.current_member_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.id
  from public.profiles p
  join auth.users u on u.id = p.id
  join auth.sessions s on s.user_id = p.id
  where p.id = auth.uid()
    and s.id::text = auth.jwt()->>'session_id'
    and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until <= now())
    and (s.not_after is null or s.not_after > now())
  limit 1;
$$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->>'aal' = 'aal2' and exists (
    select 1 from public.profiles
    where id = private.current_member_id() and role = 'admin'
  ), false);
$$;

create function private.member_tier() returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((select tier from public.profiles where id = private.current_member_id()
    and adult_confirmed and accepted_at is not null and terms_version = '2026-12-05'
    and privacy_version = '2026-12-05'), 0);
$$;

revoke all on function private.current_member_id(), private.is_admin(), private.member_tier() from public;
grant execute on function private.current_member_id(), private.is_admin(), private.member_tier() to anon, authenticated;

create policy "Own profile or MFA administrator"
on public.profiles for select to authenticated
using (id = (select private.current_member_id()) or (select private.is_admin()));

-- Remove the previous permissive policy: permissive policies otherwise OR together.
drop policy "Published spots are publicly readable" on public.spots;
create policy "Public published spots"
on public.spots for select to anon, authenticated
using (status = 'published' and visibility = 'public');
create policy "Member, owner, or MFA administrator spots"
on public.spots for select to authenticated
using (
  (select private.is_admin())
  or created_by = (select private.current_member_id())
  or (status = 'published' and visibility = 'members'
      and required_tier <= (select private.member_tier()))
);

revoke all on public.spots from public, anon, authenticated;
grant select (id, slug, name, region, country, type, lat, lng, heights, tags,
  notes, access_notes, status, visibility, required_tier, sort_order) on public.spots to anon;
grant select on public.spots to authenticated;

create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  accepted_time timestamptz;
begin
  -- Metadata is user-controlled. It may describe a name/acknowledgement, never a role.
  if new.raw_user_meta_data->>'terms_version' = '2026-12-05'
    and new.raw_user_meta_data->>'privacy_version' = '2026-12-05'
    and new.raw_user_meta_data->>'adult_confirmed' = 'true' then
    accepted_time := now();
  end if;
  insert into public.profiles(id, display_name, terms_version, privacy_version, accepted_at, adult_confirmed)
  values (new.id,
    coalesce(nullif(left(trim(new.raw_user_meta_data->>'display_name'), 80), ''), 'Member'),
    case when accepted_time is not null then '2026-12-05' end,
    case when accepted_time is not null then '2026-12-05' end,
    accepted_time, accepted_time is not null);
  return new;
end;
$$;
revoke all on function private.create_profile() from public, anon, authenticated;
create trigger on_auth_user_created_profile after insert on auth.users
for each row execute function private.create_profile();

-- Existing Auth users are members, regardless of existing user metadata.
insert into public.profiles(id, display_name)
select id, coalesce(nullif(left(trim(raw_user_meta_data->>'display_name'),80),''),'Member')
from auth.users;

create function private.require_member() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare member_id uuid := private.current_member_id();
begin
  if member_id is null then raise exception 'Sign in with a verified account first.' using errcode = '42501'; end if;
  return member_id;
end;
$$;
revoke all on function private.require_member() from public, anon, authenticated;

create function private.nearby_shared_spot(latitude double precision, longitude double precision, exclude_id uuid default null, visible_only boolean default false)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.spots s
    where s.visibility <> 'private' and s.status in ('pending','published')
      and (exclude_id is null or s.id <> exclude_id)
      -- Submission checks only rows already visible to its caller. Otherwise
      -- success/failure could be used to probe hidden higher-tier coordinates.
      -- Moderation/admin edits use visible_only=false and check every shared row.
      and (not visible_only or private.is_admin()
        or s.created_by = private.current_member_id()
        or (s.status = 'published' and s.visibility = 'public')
        or (s.status = 'published' and s.visibility = 'members'
          and s.required_tier <= private.member_tier()))
      and 12742000.0 * asin(sqrt(least(1.0,
        power(sin(radians(s.lat - latitude) / 2), 2)
        + cos(radians(latitude)) * cos(radians(s.lat))
          * power(sin(radians(s.lng - longitude) / 2), 2)
      ))) <= 75
  );
$$;
revoke all on function private.nearby_shared_spot(double precision,double precision,uuid,boolean) from public, anon, authenticated;

create function public.submit_spot(payload jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  member_id uuid := private.require_member();
  new_id uuid := gen_random_uuid();
  spot_name text := trim(payload->>'name');
  spot_region text := trim(payload->>'region');
  spot_country text := trim(payload->>'country');
  spot_type text := payload->>'type';
  spot_visibility text := payload->>'visibility';
  latitude double precision;
  longitude double precision;
  tier_needed integer;
  spot_heights numeric[];
  spot_tags text[];
begin
  if jsonb_typeof(payload) <> 'object'
    or spot_name is null or length(spot_name) not between 1 and 120
    or spot_region is null or length(spot_region) not between 1 and 100
    or spot_country is null or length(spot_country) not between 1 and 100
    or spot_type is null or spot_type not in ('cliff','board','bridge','platform','swing','tree','roof')
    or spot_visibility is null or spot_visibility not in ('public','members','private')
    or coalesce(length(payload->>'notes'),0) > 4000
    or coalesce(length(payload->>'access_notes'),0) > 4000 then
    raise exception 'Check the spot details and field lengths.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = member_id and adult_confirmed
    and accepted_at is not null and terms_version = '2026-12-05'
    and privacy_version = '2026-12-05') then
    raise exception 'Accept the current account terms before submitting spots.' using errcode = '42501';
  end if;
  begin
    latitude := (payload->>'lat')::double precision;
    longitude := (payload->>'lng')::double precision;
    tier_needed := case when spot_visibility = 'members' then (payload->>'required_tier')::integer else 1 end;
    if payload->'heights' is not null and payload->'heights' <> 'null'::jsonb then
      if jsonb_typeof(payload->'heights') <> 'array' or jsonb_array_length(payload->'heights') > 16 then
        raise exception 'Invalid heights';
      end if;
      select array_agg(v::numeric) into spot_heights from jsonb_array_elements_text(payload->'heights') as a(v);
    end if;
    if payload->'tags' is not null and payload->'tags' <> 'null'::jsonb then
      if jsonb_typeof(payload->'tags') <> 'array' or jsonb_array_length(payload->'tags') > 7 then
        raise exception 'Invalid tags';
      end if;
      select array_agg(v) into spot_tags from jsonb_array_elements_text(payload->'tags') as a(v);
    end if;
  exception when others then
    raise exception 'Check coordinates, heights, tags, and member tier.' using errcode = '22023';
  end;
  if latitude is null or not (latitude between -90 and 90)
    or longitude is null or not (longitude between -180 and 180)
    or tier_needed is null or tier_needed not between 1 and 3
    or (spot_heights is not null and (array_position(spot_heights,null) is not null
      or not (0 < all(spot_heights) and 200 >= all(spot_heights))))
    or (spot_tags is not null and (array_position(spot_tags,null) is not null
      or not spot_tags <@ array['cliff','board','bridge','platform','swing','tree','roof']::text[])) then
    raise exception 'Check coordinates, heights, tags, and member tier.' using errcode = '22023';
  end if;

  -- Serialize per-user quotas and shared duplicate checks, including concurrent requests.
  perform pg_advisory_xact_lock(hashtextextended(member_id::text, 0));
  if (select count(*) from public.spots where created_by = member_id and created_at > now() - interval '1 hour') >= 20
    or (select count(*) from public.spots where created_by = member_id) >= 500 then
    raise exception 'Submission limit reached. Please try again later.' using errcode = 'P0001';
  end if;
  if spot_visibility <> 'private' then
    perform pg_advisory_xact_lock(20261205, 1);
    if private.nearby_shared_spot(latitude, longitude, null, true) then
      raise exception 'A shared spot already exists nearby. Check existing spots or save this location privately.' using errcode = 'P0001';
    end if;
  end if;

  insert into public.spots(id,slug,name,region,country,type,lat,lng,heights,tags,notes,access_notes,status,created_by,visibility,required_tier)
  values(new_id,new_id::text,spot_name,spot_region,spot_country,spot_type,latitude,longitude,spot_heights,spot_tags,
    nullif(trim(payload->>'notes'),''),nullif(trim(payload->>'access_notes'),''),
    case when spot_visibility = 'private' then 'published' else 'pending' end,member_id,spot_visibility,tier_needed);
  return new_id;
end;
$$;
revoke all on function public.submit_spot(jsonb) from public, anon;
grant execute on function public.submit_spot(jsonb) to authenticated;

create function private.recalculate_contribution_points() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner_id uuid;
begin
  for owner_id in select distinct value from unnest(array[
    case when tg_op <> 'INSERT' then old.created_by end,
    case when tg_op <> 'DELETE' then new.created_by end
  ]) as ids(value) where value is not null loop
    -- Lock profile before calculating so concurrent writes cannot overwrite a newer total.
    perform 1 from public.profiles where id = owner_id for update;
    update public.profiles set points = (
      select coalesce(sum(case visibility when 'public' then 10 when 'members' then 5 else 0 end),0)::integer
      from public.spots where created_by = owner_id and status = 'published'
    ), updated_at = now() where id = owner_id;
  end loop;
  return null;
end;
$$;
revoke all on function private.recalculate_contribution_points() from public, anon, authenticated;
create trigger spots_contribution_points after insert or update or delete on public.spots
for each row execute function private.recalculate_contribution_points();

create function public.moderate_spot(spot_id uuid, decision text, reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare selected_spot public.spots%rowtype;
begin
  if not private.is_admin() then raise exception 'Administrator access with MFA is required.' using errcode = '42501'; end if;
  if decision is null or decision not in ('approve','reject','archive') or coalesce(length(reason),0) > 1000 then
    raise exception 'Invalid moderation decision or reason.' using errcode = '22023';
  end if;
  -- Same global lock as submission; order it before row locks to avoid deadlocks.
  perform pg_advisory_xact_lock(20261205, 1);
  select * into selected_spot from public.spots where id = spot_id for update;
  if not found then raise exception 'Spot not found.' using errcode = 'P0002'; end if;
  if selected_spot.visibility = 'private' then
    raise exception 'Private spots do not enter shared moderation.' using errcode = '22023';
  end if;
  if decision = 'approve' then
    if selected_spot.status <> 'pending' then raise exception 'Only pending spots can be approved.' using errcode = '22023'; end if;
    if private.nearby_shared_spot(selected_spot.lat, selected_spot.lng, spot_id) then
      raise exception 'A shared spot already exists nearby. Review this submission before publishing.' using errcode = 'P0001';
    end if;
  end if;
  update public.spots set status = case when decision = 'approve' then 'published' else 'archived' end where id = spot_id;
  insert into private.moderation_log(spot_id,actor_id,action,reason)
  values(spot_id,auth.uid(),decision,nullif(trim(reason),''));
end;
$$;
revoke all on function public.moderate_spot(uuid,text,text) from public, anon;
grant execute on function public.moderate_spot(uuid,text,text) to authenticated;

create function public.update_my_profile(display_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare member_id uuid := private.require_member();
begin
  if display_name is null or length(trim(display_name)) not between 1 and 80 then
    raise exception 'Display name must contain 1 to 80 characters.' using errcode = '22023';
  end if;
  update public.profiles set display_name = trim(update_my_profile.display_name),updated_at = now() where id = member_id;
end;
$$;
revoke all on function public.update_my_profile(text) from public, anon;
grant execute on function public.update_my_profile(text) to authenticated;

create function public.accept_current_terms() returns void
language plpgsql security definer set search_path = '' as $$
declare member_id uuid := private.require_member();
begin
  -- Invoking this explicit RPC asserts agreement/read receipt and age 18+.
  -- No account role or points are accepted from the caller.
  update public.profiles set terms_version = '2026-12-05', privacy_version = '2026-12-05',
    accepted_at = now(), adult_confirmed = true, updated_at = now() where id = member_id;
end;
$$;
revoke all on function public.accept_current_terms() from public, anon;
grant execute on function public.accept_current_terms() to authenticated;

create function public.admin_update_spot(spot_id uuid, payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  selected_spot public.spots%rowtype;
  spot_name text := trim(payload->>'name');
  spot_region text := trim(payload->>'region');
  spot_country text := trim(payload->>'country');
  spot_type text := payload->>'type';
  spot_visibility text := payload->>'visibility';
  latitude double precision;
  longitude double precision;
  tier_needed integer;
  spot_heights numeric[];
  spot_tags text[];
begin
  if not private.is_admin() then raise exception 'Administrator access with MFA is required.' using errcode = '42501'; end if;
  if jsonb_typeof(payload) <> 'object'
    or spot_name is null or length(spot_name) not between 1 and 120
    or spot_region is null or length(spot_region) not between 1 and 100
    or spot_country is null or length(spot_country) not between 1 and 100
    or spot_type is null or spot_type not in ('cliff','board','bridge','platform','swing','tree','roof')
    or spot_visibility is null or spot_visibility not in ('public','members','private')
    or coalesce(length(payload->>'notes'),0) > 4000
    or coalesce(length(payload->>'access_notes'),0) > 4000 then
    raise exception 'Check the spot details and field lengths.' using errcode = '22023';
  end if;
  begin
    latitude := (payload->>'lat')::double precision;
    longitude := (payload->>'lng')::double precision;
    tier_needed := case when spot_visibility = 'members' then (payload->>'required_tier')::integer else 1 end;
    if payload->'heights' is not null and payload->'heights' <> 'null'::jsonb then
      if jsonb_typeof(payload->'heights') <> 'array' or jsonb_array_length(payload->'heights') > 16 then raise exception 'Invalid heights'; end if;
      select array_agg(v::numeric) into spot_heights from jsonb_array_elements_text(payload->'heights') as a(v);
    end if;
    if payload->'tags' is not null and payload->'tags' <> 'null'::jsonb then
      if jsonb_typeof(payload->'tags') <> 'array' or jsonb_array_length(payload->'tags') > 7 then raise exception 'Invalid tags'; end if;
      select array_agg(v) into spot_tags from jsonb_array_elements_text(payload->'tags') as a(v);
    end if;
  exception when others then
    raise exception 'Check coordinates, heights, tags, and member tier.' using errcode = '22023';
  end;
  if latitude is null or not (latitude between -90 and 90)
    or longitude is null or not (longitude between -180 and 180)
    or tier_needed is null or tier_needed not between 1 and 3
    or (spot_heights is not null and (array_position(spot_heights,null) is not null
      or not (0 < all(spot_heights) and 200 >= all(spot_heights))))
    or (spot_tags is not null and (array_position(spot_tags,null) is not null
      or not spot_tags <@ array['cliff','board','bridge','platform','swing','tree','roof']::text[])) then
    raise exception 'Check coordinates, heights, tags, and member tier.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(20261205, 1);
  select * into selected_spot from public.spots where id = spot_id for update;
  if not found then raise exception 'Spot not found.' using errcode = 'P0002'; end if;
  if selected_spot.visibility = 'private' and spot_visibility <> 'private' then
    raise exception 'Private spots cannot be shared by an administrator.' using errcode = '42501';
  end if;
  if spot_visibility <> 'private' and selected_spot.status in ('pending','published')
    and private.nearby_shared_spot(latitude, longitude, spot_id) then
    raise exception 'A shared spot already exists nearby. Review this edit before saving.' using errcode = 'P0001';
  end if;
  update public.spots set name = spot_name, region = spot_region, country = spot_country,
    type = spot_type, lat = latitude, lng = longitude, heights = spot_heights, tags = spot_tags,
    notes = nullif(trim(payload->>'notes'),''), access_notes = nullif(trim(payload->>'access_notes'),''),
    visibility = spot_visibility, required_tier = tier_needed where id = spot_id;
  insert into private.moderation_log(spot_id,actor_id,action) values(spot_id,auth.uid(),'edit');
end;
$$;
revoke all on function public.admin_update_spot(uuid,jsonb) from public, anon;
grant execute on function public.admin_update_spot(uuid,jsonb) to authenticated;

create function public.admin_delete_spot(spot_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Administrator access with MFA is required.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(20261205, 1);
  perform 1 from public.spots where id = spot_id for update;
  if not found then raise exception 'Spot not found.' using errcode = 'P0002'; end if;
  insert into private.moderation_log(spot_id,actor_id,action) values(spot_id,auth.uid(),'delete');
  delete from public.spots where id = spot_id;
  if to_regclass('private.spots_before_accounts_20261205') is not null then
    execute 'delete from private.spots_before_accounts_20261205 where id = $1' using spot_id;
  end if;
end;
$$;
revoke all on function public.admin_delete_spot(uuid) from public, anon;
grant execute on function public.admin_delete_spot(uuid) to authenticated;

create function public.get_my_account_export() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare member_id uuid := private.require_member(); result jsonb;
begin
  select jsonb_build_object(
    'exported_at', now(),
    'account', (select jsonb_build_object('id',id,'email',email,'created_at',created_at,'email_confirmed_at',email_confirmed_at)
      from auth.users where id = member_id),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = member_id),
    'spots', coalesce((select jsonb_agg(to_jsonb(s) order by created_at,id) from public.spots s where s.created_by = member_id),'[]'::jsonb),
    'moderation_actions', coalesce((select jsonb_agg(to_jsonb(l) - 'reason' order by created_at,id)
      from private.moderation_log l where l.actor_id = member_id),'[]'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function public.get_my_account_export() from public, anon;
grant execute on function public.get_my_account_export() to authenticated;

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare member_id uuid := private.require_member();
begin
  -- JWT iat alone is insufficient: refreshing an old session issues a new token.
  if not exists(select 1 from auth.sessions where user_id = member_id
    and id::text = auth.jwt()->>'session_id' and created_at > now() - interval '5 minutes')
    or not exists(select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) as a(value)
      where value->>'method' = 'password'
        and (value->>'timestamp')::double precision > extract(epoch from now() - interval '5 minutes')) then
    raise exception 'Sign in again with your password before deleting your account.' using errcode = '42501';
  end if;
  -- Serialize last-admin checks; role provisioning is an owner-only SQL operation.
  perform pg_advisory_xact_lock(20261205, 2);
  if exists(select 1 from public.profiles where id = member_id and role = 'admin') then
    if not private.is_admin() then raise exception 'Administrator MFA is required.' using errcode = '42501'; end if;
    if (select count(*) from public.profiles where role = 'admin') <= 1 then
      raise exception 'Assign another administrator before deleting the last administrator account.' using errcode = '42501';
    end if;
  end if;

  -- Match submission lock ordering and serialize shared changes with moderation.
  perform pg_advisory_xact_lock(hashtextextended(member_id::text, 0));
  perform pg_advisory_xact_lock(20261205, 1);
  delete from public.spots where created_by = member_id and (visibility = 'private' or status <> 'published');
  -- Retain only shared geographic contributions; remove attribution and free-text notes.
  update public.spots set created_by = null,notes = null,access_notes = null where created_by = member_id;
  if to_regclass('private.spots_before_accounts_20261205') is not null then
    execute 'delete from private.spots_before_accounts_20261205 where created_by = $1' using member_id;
  end if;
  delete from private.moderation_log where actor_id = member_id;
  -- Auth sessions/identities and the profile cascade; refresh tokens stop working.
  delete from auth.users where id = member_id;
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- No default EXECUTE leakage for future helper functions in the private schema.
alter default privileges in schema private revoke execute on functions from public;
alter default privileges in schema private revoke all on tables from public, anon, authenticated;
alter default privileges in schema private revoke all on sequences from public, anon, authenticated;

commit;
