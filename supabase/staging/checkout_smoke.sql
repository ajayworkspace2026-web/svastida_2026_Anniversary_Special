-- Run only on isolated staging. All fixtures are rolled back.
begin;
insert into public.products(id,name,slug,price,sale_price,status,sizes) values ('11111111-1111-4111-8111-111111111111','Staging test','staging-test',100,80,'active',array['M']);
set local role service_role;
do $$ declare c jsonb:='{"name":"Synthetic Test","phone":"0000000000"}'; i jsonb:='[{"productId":"11111111-1111-4111-8111-111111111111","quantity":2,"size":"M"}]'; k uuid:=gen_random_uuid(); a jsonb; b jsonb; n int; begin
a:=public.checkout_atomic(k,c,i); if a->>'status' is distinct from 'ok' or (a->>'total')::numeric is distinct from 160 then raise exception 'checkout failed: %',a; end if;
b:=public.checkout_atomic(k,c,i); if b->>'replayed' is distinct from 'true' or b->>'id' is distinct from a->>'id' then raise exception 'replay failed'; end if;
b:=public.checkout_atomic(k,c||'{"name":"Changed"}',i); if b->>'status' is distinct from 'conflict' then raise exception 'conflict failed'; end if;
for n in 1..4 loop b:=public.checkout_atomic(gen_random_uuid(),c,i); if b->>'status' is distinct from 'ok' then raise exception 'unexpected limit'; end if; end loop;
b:=public.checkout_atomic(gen_random_uuid(),c,i); if b->>'status' is distinct from 'limited' then raise exception 'limit failed'; end if;
if (select count(*) from public.orders where phone='0000000000')<>5 then raise exception 'duplicate order'; end if;
end $$;
reset role;
select 'checkout, replay, conflict, rate limit and order count passed' as result;
rollback;
