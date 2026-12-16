create or replace function public.save_product_gallery(p_id uuid, previous_paths text[], photos jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare old_paths text[]; new_paths text[];
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and role='admin') then raise exception 'Admin required'; end if;
 perform 1 from public.products where id=p_id for update;
 if not found then raise exception 'Product unavailable'; end if;
 select coalesce(array_agg(storage_path order by sort_order,id),'{}') into old_paths from public.product_images where product_id=p_id;
 select coalesce(array_agg(item->>'path' order by ord),'{}') into new_paths from jsonb_array_elements(photos) with ordinality as a(item,ord);
 if old_paths=new_paths then return; end if;
 if old_paths is distinct from previous_paths then raise exception 'Gallery changed. Reload before saving.'; end if;
 if cardinality(new_paths)>10 or exists(select 1 from unnest(new_paths) p where p is null or (not p=any(old_paths) and p not like 'products/'||p_id::text||'/%')) then raise exception 'Invalid gallery'; end if;
 delete from public.product_images where product_id=p_id and not storage_path=any(new_paths);
 update public.product_images set is_primary=false where product_id=p_id;
 update public.product_images set sort_order=array_position(new_paths,storage_path)-1,is_primary=storage_path=new_paths[1] where product_id=p_id;
 insert into public.product_images(product_id,storage_path,alt_text,sort_order,is_primary,asset_size_bytes)
 select p_id,item->>'path',item->>'alt',ord-1,ord=1,(item->>'size')::bigint from jsonb_array_elements(photos) with ordinality as a(item,ord)
 where not ((item->>'path')=any(old_paths));
end $$;
revoke all on function public.save_product_gallery(uuid,text[],jsonb) from public,anon;
grant execute on function public.save_product_gallery(uuid,text[],jsonb) to authenticated;