-- Integration checks, run as postgres in a LOCAL or STAGING database after migrations.
-- Uses synthetic accounts; everything rolls back, including the Auth rows.
-- If any assertion fails, ROLLBACK before retrying. Do not use production for testing.
begin;

insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data,created_at,updated_at)
values
 ('00000000-0000-4000-a000-000000000011','rls-tier1@example.invalid',now(),'{"display_name":"Test one","terms_version":"2026-12-05","privacy_version":"2026-12-05","adult_confirmed":true}',now(),now()),
 ('00000000-0000-4000-a000-000000000021','rls-tier2@example.invalid',now(),'{"display_name":"Test two","terms_version":"2026-12-05","privacy_version":"2026-12-05","adult_confirmed":true}',now(),now()),
 ('00000000-0000-4000-a000-000000000031','rls-tier3@example.invalid',now(),'{"display_name":"Test three","terms_version":"2026-12-05","privacy_version":"2026-12-05","adult_confirmed":true}',now(),now()),
 ('00000000-0000-4000-a000-000000000091','rls-admin@example.invalid',now(),'{"display_name":"Test admin","role":"admin","points":99999,"terms_version":"2026-12-05","privacy_version":"2026-12-05","adult_confirmed":true}',now(),now());

do $$ begin
  if (select role <> 'member' or points <> 0 from public.profiles where id = '00000000-0000-4000-a000-000000000091') then
    raise exception 'User metadata promoted an administrator or awarded points';
  end if;
end $$;

insert into auth.sessions(id,user_id,created_at,updated_at)
values
 ('00000000-0000-4000-b000-000000000011','00000000-0000-4000-a000-000000000011',now(),now()),
 ('00000000-0000-4000-b000-000000000021','00000000-0000-4000-a000-000000000021',now(),now()),
 ('00000000-0000-4000-b000-000000000031','00000000-0000-4000-a000-000000000031',now(),now()),
 ('00000000-0000-4000-b000-000000000091','00000000-0000-4000-a000-000000000091',now(),now());

insert into public.spots(id,slug,name,region,country,type,lat,lng,status,visibility,required_tier,created_by)
values
 ('00000000-0000-4000-c000-000000000001','rls-test-public','RLS public','Test','Test','cliff',-88,170,'published','public',1,null),
 ('00000000-0000-4000-c000-000000000002','rls-test-members1','RLS members1','Test','Test','cliff',-88,171,'published','members',1,null),
 ('00000000-0000-4000-c000-000000000003','rls-test-members2','RLS members2','Test','Test','cliff',-88,172,'published','members',2,null),
 ('00000000-0000-4000-c000-000000000004','rls-test-members3','RLS members3','Test','Test','cliff',-88,173,'published','members',3,null),
 ('00000000-0000-4000-c000-000000000005','rls-test-own-private','RLS own private','Test','Test','cliff',-88,174,'published','private',1,'00000000-0000-4000-a000-000000000011'),
 ('00000000-0000-4000-c000-000000000006','rls-test-other-private','RLS other private','Test','Test','cliff',-88,175,'published','private',1,'00000000-0000-4000-a000-000000000021'),
 ('00000000-0000-4000-c000-000000000007','rls-test-pending','RLS own pending','Test','Test','cliff',-88,176,'pending','public',1,'00000000-0000-4000-a000-000000000011'),
 ('00000000-0000-4000-c000-000000000008','rls-test-other-pending','RLS other pending','Test','Test','cliff',-88,177,'pending','public',1,'00000000-0000-4000-a000-000000000021');

update public.profiles set points = 50 where id = '00000000-0000-4000-a000-000000000021';
update public.profiles set points = 150 where id = '00000000-0000-4000-a000-000000000031';
update public.profiles set role = 'admin' where id = '00000000-0000-4000-a000-000000000091';
insert into private.spots_before_accounts_20261205(id,slug,name)
values('00000000-0000-4000-c000-000000000005','backup-delete-test','Old private backup');

set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
do $$ begin
  if (select count(*) from public.spots where slug like 'rls-test-%') <> 1 then raise exception 'Anonymous visibility failed'; end if;
  if has_table_privilege(current_user,'public.spots','INSERT') or has_table_privilege(current_user,'public.spots','UPDATE') then raise exception 'Anonymous write privileges'; end if;
  if has_column_privilege(current_user,'public.spots','created_by','SELECT') then raise exception 'Anonymous author identity leak'; end if;
  begin
    perform public.get_my_account_export();
    raise exception 'Anonymous export unexpectedly permitted';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-4000-a000-000000000011","session_id":"00000000-0000-4000-b000-000000000011","aal":"aal1"}',true);
do $$ begin
  if (select count(*) from public.spots where slug like 'rls-test-%') <> 4 then raise exception 'Tier1/own visibility failed'; end if;
  if (select count(*) from public.profiles) <> 1 then raise exception 'Other member profiles leaked'; end if;
  begin
    update public.profiles set role = 'admin' where id = auth.uid();
    raise exception 'Role escalation unexpectedly permitted';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.moderate_spot('00000000-0000-4000-c000-000000000007','approve');
    raise exception 'Member moderation unexpectedly permitted';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.admin_delete_spot('00000000-0000-4000-c000-000000000005');
    raise exception 'Member administrator delete unexpectedly permitted';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.delete_my_account();
    raise exception 'Deletion without recent password unexpectedly permitted';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.submit_spot('{"name":"Duplicate visible spot","region":"Test","country":"Test","type":"cliff","lat":-88,"lng":170,"visibility":"public"}');
    raise exception 'duplicate not detected' using errcode = '23505';
  exception when raise_exception then
    if sqlerrm not like 'A shared spot already exists nearby.%' then raise; end if;
  end;
  -- Hidden higher-tier duplicates must succeed pending: a submission response
  -- must not reveal that a hidden location exists. Approval still blocks them.
  perform public.submit_spot('{"name":"Duplicate hidden spot","region":"Test","country":"Test","type":"cliff","lat":-88,"lng":173,"visibility":"public"}');
  -- Private duplicates are explicitly allowed, even beside hidden shared spots.
  perform public.submit_spot('{"name":"Private duplicate","region":"Test","country":"Test","type":"cliff","lat":-88,"lng":173,"visibility":"private"}');
end $$;

select set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-4000-a000-000000000021","session_id":"00000000-0000-4000-b000-000000000021","aal":"aal1"}',true);
do $$ begin
  if (select count(*) from public.spots where slug like 'rls-test-%') <> 5 then raise exception 'Tier2 visibility failed'; end if;
end $$;

select set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-4000-a000-000000000031","session_id":"00000000-0000-4000-b000-000000000031","aal":"aal1"}',true);
do $$ begin
  if (select count(*) from public.spots where slug like 'rls-test-%') <> 4 then raise exception 'Tier3 visibility failed'; end if;
end $$;

select set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-4000-a000-000000000091","session_id":"00000000-0000-4000-b000-000000000091","aal":"aal1"}',true);
do $$ begin
  if (select count(*) from public.spots where slug like 'rls-test-%') <> 2 then raise exception 'Admin without MFA bypassed RLS'; end if;
  begin
    perform public.moderate_spot('00000000-0000-4000-c000-000000000007','approve');
    raise exception 'Admin moderation without MFA unexpectedly permitted';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-4000-a000-000000000091","session_id":"00000000-0000-4000-b000-000000000091","aal":"aal2"}',true);
do $$ begin
  if (select count(*) from public.spots where slug like 'rls-test-%') <> 8 then raise exception 'MFA administrator visibility failed'; end if;
  begin
    perform public.moderate_spot((select id from public.spots where name = 'Duplicate hidden spot'),'approve');
    raise exception 'Hidden duplicate approval unexpectedly permitted' using errcode = '23505';
  exception when raise_exception then
    if sqlerrm not like 'A shared spot already exists nearby.%' then raise; end if;
  end;
  begin
    perform public.admin_update_spot('00000000-0000-4000-c000-000000000005',
      '{"name":"Must remain private","region":"Test","country":"Test","type":"cliff","lat":-88,"lng":174,"visibility":"public"}');
    raise exception 'Admin unexpectedly broadened private visibility' using errcode = '23505';
  exception when insufficient_privilege then null;
  end;
  perform public.admin_update_spot('00000000-0000-4000-c000-000000000005',
    '{"name":"Edited private","region":"Test","country":"Test","type":"cliff","lat":-88,"lng":174,"visibility":"private","heights":[4.5]}');
  if (select name from public.spots where id = '00000000-0000-4000-c000-000000000005') <> 'Edited private' then
    raise exception 'Admin private edit failed';
  end if;
  perform public.admin_delete_spot('00000000-0000-4000-c000-000000000005');
  if exists(select 1 from public.spots where id = '00000000-0000-4000-c000-000000000005') then raise exception 'Admin private delete failed'; end if;
  perform public.moderate_spot('00000000-0000-4000-c000-000000000007','approve');
  if (select points from public.profiles where id = '00000000-0000-4000-a000-000000000011') <> 10 then raise exception 'Approval points failed'; end if;
  perform public.moderate_spot('00000000-0000-4000-c000-000000000007','archive');
  if (select points from public.profiles where id = '00000000-0000-4000-a000-000000000011') <> 0 then raise exception 'Archived points not reversed'; end if;
end $$;

reset role;
do $$ begin
  if exists(select 1 from private.spots_before_accounts_20261205 where id = '00000000-0000-4000-c000-000000000005') then
    raise exception 'Administrator deletion left dated snapshot payload';
  end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object(
  'role','authenticated','sub','00000000-0000-4000-a000-000000000091',
  'session_id','00000000-0000-4000-b000-000000000091','aal','aal2',
  'amr',jsonb_build_array(jsonb_build_object('method','password','timestamp',extract(epoch from now())))
)::text,true);
do $$ begin
  begin
    perform public.delete_my_account();
    raise exception 'Last administrator deletion unexpectedly permitted' using errcode = '23505';
  exception when insufficient_privilege then
    if sqlerrm not like 'Assign another administrator%' then raise; end if;
  end;
end $$;
reset role;
-- Existing users can explicitly accept current terms/privacy without changing
-- their points or role. These fields are not directly writable by a member.
update public.profiles set terms_version = null,privacy_version = null,accepted_at = null,adult_confirmed = false
where id = '00000000-0000-4000-a000-000000000021';
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-4000-a000-000000000021","session_id":"00000000-0000-4000-b000-000000000021","aal":"aal1"}',true);
do $$ begin
  if exists(select 1 from public.spots where id = '00000000-0000-4000-c000-000000000003') then raise exception 'Unaccepted current terms exposed member tier'; end if;
  perform public.accept_current_terms();
  if not exists(select 1 from public.spots where id = '00000000-0000-4000-c000-000000000003') then raise exception 'Accepting terms did not restore eligible tier'; end if;
end $$;
reset role;
-- Expired/revoked sessions cannot unlock their former account data.
delete from auth.sessions where id = '00000000-0000-4000-b000-000000000011';
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-4000-a000-000000000011","session_id":"00000000-0000-4000-b000-000000000011","aal":"aal1"}',true);
do $$ begin
  if (select count(*) from public.spots where slug like 'rls-test-%') <> 1 then raise exception 'Revoked session retained protected data access'; end if;
  if (select count(*) from public.profiles) <> 0 then raise exception 'Revoked session retained profile access'; end if;
end $$;

reset role;
-- Account export/erasure with a fresh password session. Geographic shared data
-- survives without attribution/notes; private and pending data must disappear.
insert into public.spots(id,slug,name,region,country,type,lat,lng,status,visibility,created_by,notes,access_notes)
values
 ('00000000-0000-4000-d000-000000000001','erase-test-public','Geographic name','Test','Test','cliff',-89,140,'published','public','00000000-0000-4000-a000-000000000031','Personal notes','Personal directions'),
 ('00000000-0000-4000-d000-000000000002','erase-test-private','Private name','Test','Test','cliff',-89,141,'published','private','00000000-0000-4000-a000-000000000031','Private notes',null),
 ('00000000-0000-4000-d000-000000000003','erase-test-pending','Pending name','Test','Test','cliff',-89,142,'pending','members','00000000-0000-4000-a000-000000000031',null,null);
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object(
  'role','authenticated','sub','00000000-0000-4000-a000-000000000031',
  'session_id','00000000-0000-4000-b000-000000000031','aal','aal1',
  'amr',jsonb_build_array(jsonb_build_object('method','password','timestamp',extract(epoch from now())))
)::text,true);
do $$ declare exported jsonb; begin
  exported := public.get_my_account_export();
  if exported->'account'->>'id' <> auth.uid()::text
    or jsonb_array_length(exported->'spots') <> 3
    or exported->'profile'->>'display_name' <> 'Test three' then
    raise exception 'Own account export failed';
  end if;
  perform public.delete_my_account();
  if (select count(*) from public.profiles) <> 0 then raise exception 'Deleted profile remains visible'; end if;
  if exists(select 1 from public.spots where id = '00000000-0000-4000-d000-000000000002') then raise exception 'Deleted private spot remains visible'; end if;
end $$;
reset role;
do $$ begin
  if exists(select 1 from auth.users where id = '00000000-0000-4000-a000-000000000031')
    or exists(select 1 from auth.sessions where user_id = '00000000-0000-4000-a000-000000000031')
    or exists(select 1 from public.profiles where id = '00000000-0000-4000-a000-000000000031')
    or exists(select 1 from public.spots where id in ('00000000-0000-4000-d000-000000000002','00000000-0000-4000-d000-000000000003')) then
    raise exception 'Account erasure left active account/private data';
  end if;
  if not exists(select 1 from public.spots where id = '00000000-0000-4000-d000-000000000001'
    and created_by is null and notes is null and access_notes is null) then
    raise exception 'Shared geographic contribution was not de-attributed';
  end if;
end $$;

rollback;
-- Success: all assertions completed and every fixture was rolled back.
