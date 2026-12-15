begin;
insert into public.checkout_rate_windows(subject,window_start,attempts) values('global',date_trunc('minute',now()),60) on conflict(subject,window_start) do update set attempts=60;
set local role service_role;
do $$ declare a jsonb; begin a:=public.checkout_atomic(gen_random_uuid(),'{"name":"Synthetic","phone":"0000000099"}','[]'); if a->>'status' is distinct from 'limited' then raise exception 'global limit failed: %',a; end if; end $$;
reset role;
select 'global rate limit passed' as result;
rollback;
