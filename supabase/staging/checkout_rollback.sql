-- Isolated staging only.
begin;
insert into public.products(id,name,slug,price,status,sizes) values ('11111111-1111-4111-8111-111111111111','Rollback test','rollback-test',100,'active',array['M']);
create function public.staging_fail_item() returns trigger language plpgsql as $$begin raise exception 'forced item failure'; end$$;
create trigger staging_fail_item before insert on public.order_items for each row execute function public.staging_fail_item();
set local role service_role;
do $$ begin
begin
perform public.checkout_atomic(gen_random_uuid(),'{"name":"Rollback Test","phone":"0000000001"}','[{"productId":"11111111-1111-4111-8111-111111111111","quantity":1,"size":"M"}]');
raise exception 'expected failure missing';
exception when raise_exception then if sqlerrm <> 'forced item failure' then raise; end if; end;
if exists(select 1 from public.customers where phone='0000000001') or exists(select 1 from public.orders where phone='0000000001') then raise exception 'partial write'; end if;
end $$;
reset role;
select 'forced item failure rollback passed' as result;
rollback;
