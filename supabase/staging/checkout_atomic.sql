-- Candidate migration: apply only to isolated staging first.
begin;
create table public.checkout_requests (
  request_key uuid primary key,
  payload jsonb not null,
  order_id uuid not null references public.orders(id),
  created_at timestamptz not null default now()
);
create table public.checkout_rate_windows (
  subject text not null,
  window_start timestamptz not null,
  attempts integer not null check (attempts > 0),
  primary key(subject, window_start)
);
alter table public.checkout_requests enable row level security;
alter table public.checkout_rate_windows enable row level security;
revoke all on public.checkout_requests, public.checkout_rate_windows from public, anon, authenticated;
grant select, insert, update on public.checkout_requests, public.checkout_rate_windows to service_role;

create function public.checkout_atomic(p_key uuid, p_customer jsonb, p_items jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  prior public.checkout_requests%rowtype;
  c_id uuid;
  o public.orders%rowtype;
  i jsonb;
  p public.products%rowtype;
  lines jsonb := '[]'::jsonb;
  amount numeric := 0;
  qty integer;
  price numeric;
  attempts_count integer;
  payload jsonb := jsonb_build_object('customer',p_customer,'items',p_items);
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key::text,0));
  select * into prior from public.checkout_requests where request_key=p_key;
  if found then
    if prior.payload <> payload then return jsonb_build_object('status','conflict'); end if;
    select * into strict o from public.orders where id=prior.order_id;
    select coalesce(jsonb_agg(to_jsonb(oi) order by oi.id),'[]'::jsonb) into lines from public.order_items oi where oi.order_id=o.id;
    return jsonb_build_object('status','ok','replayed',true,'id',o.id,'order_number',o.order_number,'items',lines,'total',o.total);
  end if;
  insert into public.checkout_rate_windows(subject,window_start,attempts)
  values ('global',date_trunc('minute',now()),1)
  on conflict(subject,window_start) do update set attempts=least(public.checkout_rate_windows.attempts+1,61)
  returning attempts into attempts_count;
  if attempts_count > 60 then return jsonb_build_object('status','limited'); end if;
  insert into public.checkout_rate_windows(subject,window_start,attempts)
  values (regexp_replace(p_customer->>'phone','[^0-9]','','g'),date_trunc('hour',now()),1)
  on conflict(subject,window_start) do update set attempts=public.checkout_rate_windows.attempts+1
  returning attempts into attempts_count;
  if attempts_count > 5 then return jsonb_build_object('status','limited'); end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 30 then return jsonb_build_object('status','invalid'); end if;
  for i in select value from jsonb_array_elements(p_items) loop
    qty := (i->>'quantity')::integer;
    select * into p from public.products where id=(i->>'productId')::uuid and status='active' for share;
    if not found or qty is null or qty not between 1 and 10 then return jsonb_build_object('status','invalid'); end if;
    if cardinality(p.sizes)>0 and (i->>'size' is null or not ((i->>'size')=any(p.sizes))) then return jsonb_build_object('status','invalid'); end if;
    price := coalesce(p.sale_price,p.price);
    amount := amount + price*qty;
    lines := lines || jsonb_build_array(jsonb_build_object('product_id',p.id,'product_name',p.name,'product_slug',p.slug,'unit_price',price,'quantity',qty,'size_label',i->>'size','measurements',coalesce(i->'measurements','{}'::jsonb),'ai_design_url',null));
  end loop;
  insert into public.customers(name,phone,whatsapp_phone,email,address_line_1,address_line_2,city,state,pincode)
  values(p_customer->>'name',p_customer->>'phone',p_customer->>'whatsapp_phone',p_customer->>'email',p_customer->>'address_line_1',p_customer->>'address_line_2',p_customer->>'city',p_customer->>'state',p_customer->>'pincode') returning id into c_id;
  insert into public.orders(order_number,customer_id,customer_name,phone,whatsapp_phone,email,address_line_1,address_line_2,city,state,pincode,customer_notes,subtotal,total)
  values('',c_id,p_customer->>'name',p_customer->>'phone',p_customer->>'whatsapp_phone',p_customer->>'email',p_customer->>'address_line_1',p_customer->>'address_line_2',p_customer->>'city',p_customer->>'state',p_customer->>'pincode',p_customer->>'customer_notes',amount,amount) returning * into o;
  insert into public.order_items(order_id,product_id,product_name,product_slug,unit_price,quantity,size_label,measurements)
  select o.id,l.product_id,l.product_name,l.product_slug,l.unit_price,l.quantity,l.size_label,l.measurements
  from jsonb_to_recordset(lines) as l(product_id uuid,product_name text,product_slug text,unit_price numeric,quantity integer,size_label text,measurements jsonb);
  insert into public.checkout_requests(request_key,payload,order_id) values(p_key,payload,o.id);
  return jsonb_build_object('status','ok','replayed',false,'id',o.id,'order_number',o.order_number,'items',lines,'total',amount);
end;
$$;
revoke all on function public.checkout_atomic(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.checkout_atomic(uuid,jsonb,jsonb) to service_role;
commit;
