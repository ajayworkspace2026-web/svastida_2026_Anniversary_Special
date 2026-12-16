"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { slugify } from "@/lib/format";
import type { ProductStatus } from "@/lib/types";

type Photo = {url:string;path:string;file?:File;hash?:string;key:string};
type Product = {
  product_images: {id:string;storage_path:string;sort_order:number;is_primary:boolean}[];
  id: string;
  slug: string;
  name: string;
  description: string;
  price: number;
  sale_price: number | null;
  status: ProductStatus;
  sizes: string[];
  custom_fit: boolean;
  custom_measurements_enabled: boolean;
  featured: boolean;
  new_arrival: boolean;
  bestseller: boolean;
  collection_id: string | null;
};

const emptyForm = {
  id: "",
  name: "",
  slug: "",
  description: "",
  price: "",
  salePrice: "",
  sizes: "S,M,L,XL",
  status: "draft" as ProductStatus,
  customFit: false,
  customMeasurements: false,
  featured: false,
  newArrival: false,
  bestseller: false,
  collectionId: "",
};

export default function ProductManager() {
  const supabase = useMemo(() => createClient(), []);
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [photos,setPhotos]=useState<Photo[]>([]);
  const [previous,setPrevious]=useState<string[]>([]);
  const bucket=supabase.storage.from("product-images");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [collections, setCollections] = useState<Array<{ id: string; name: string }>>([]);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("products")
      .select("id,slug,name,description,price,sale_price,status,sizes,custom_fit,custom_measurements_enabled,featured,new_arrival,bestseller,collection_id,product_images(id,storage_path,sort_order,is_primary)")
      .order("created_at", { ascending: false });
    setProducts((data ?? []) as Product[]);
    const { data: collectionRows } = await supabase.from("collections").select("id,name").order("sort_order", { ascending: true });
    setCollections(collectionRows ?? []);
    setLoading(false);
  }, [supabase]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  function edit(product: Product) {
    setForm({
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      price: String(product.price),
      salePrice: product.sale_price == null ? "" : String(product.sale_price),
      sizes: product.sizes.join(","),
      status: product.status,
      customFit: product.custom_fit,
      customMeasurements: product.custom_measurements_enabled,
      featured: product.featured,
      newArrival: product.new_arrival,
      bestseller: product.bestseller,
      collectionId: product.collection_id ?? "",
    });
    const items=[...(product.product_images??[])].sort((a,b)=>a.sort_order-b.sort_order||a.id.localeCompare(b.id));
    setPrevious(items.map(i=>i.storage_path));
    setPhotos(items.sort((a,b)=>Number(b.is_primary)-Number(a.is_primary)).map(i=>({path:i.storage_path,key:i.id,url:bucket.getPublicUrl(i.storage_path).data.publicUrl})));
    setMessage("");
  }

  function reset() {
    setForm(emptyForm);
    setPhotos([]);setPrevious([]);
    setMessage("");
  }

  function move(from:number,to:number){
    const next=photos.slice();
    next.splice(to,0,...next.splice(from,1));
    setPhotos(next);
  }

  async function add(files:File[],replace=-1){
    if(saving||!files.length)return;
    if(photos.length+files.length-Number(replace>=0)>10){setMessage("Choose up to 10 photos per product.");return}
    setSaving(true);
    const next=photos.slice(),issues:string[]=[];
    try{
      for(const original of files){
        try{
          if(!["image/jpeg","image/png","image/webp","image/avif"].includes(original.type)||original.size>5242880)throw Error("Choose JPEG, PNG, WebP or AVIF up to 5 MB.");
          const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await original.arrayBuffer())),b=>b.toString(16).padStart(2,"0")).join("");
          if(next.some((p,i)=>i!==replace&&(p.hash===hash||p.path.includes(hash))))throw Error("Duplicate photo.");
          const bitmap=await createImageBitmap(original);
          const ratio=Math.min(1,2200/Math.max(bitmap.width,bitmap.height));
          const canvas=document.createElement("canvas");
          canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
          canvas.getContext("2d")!.drawImage(bitmap,0,0,canvas.width,canvas.height);
          bitmap.close();
          const blob=await new Promise<Blob|null>(done=>canvas.toBlob(done,"image/webp",.9));
          const file=blob&&blob.size<original.size?new File([blob],original.name,{type:blob.type}):original;
          const url=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=reject;r.readAsDataURL(file)});
          const item={file,url,hash,key:crypto.randomUUID(),path:""};
          if(replace>=0)next[replace]=item;else next.push(item);
        }catch(e){issues.push(original.name+" — "+(e instanceof Error?e.message:"Could not read photo."))}
      }
      setPhotos(next);
      setMessage(issues.join(" "));
    }finally{setSaving(false)}
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");

    try {
      const name = form.name.trim();
      const price = Number(form.price);
      const salePrice = form.salePrice.trim() ? Number(form.salePrice) : null;

      if (!form.price.trim() || !name || !Number.isFinite(price) || price < 0) throw new Error("Enter a valid product name and price.");
      if (salePrice !== null && (!Number.isFinite(salePrice) || salePrice < 0 || salePrice > price)) {
        throw new Error("Sale price must be valid and cannot exceed the regular price.");
      }

      const payload = {
        name,
        slug: slugify(form.slug || name),
        description: form.description.trim(),
        price,
        sale_price: salePrice,
        sizes: form.sizes.split(",").map((value) => value.trim()).filter(Boolean),
        status: form.status,
        custom_fit: form.customFit,
        custom_measurements_enabled: form.customMeasurements,
        featured: form.featured,
        new_arrival: form.newArrival,
        bestseller: form.bestseller,
        collection_id: form.collectionId || null,
      };

      if(form.status==="active"&&(salePrice??price)<=0&&!form.customFit&&!form.customMeasurements)throw Error("Enable custom fit or custom measurements for price on request, or enter a positive price.");
      let productId = form.id;

      if (!productId) {
        const { data, error } = await supabase.from("products").insert({...payload,status:"draft"}).select("id").single();
        if (error || !data) throw error ?? new Error("Could not create the product.");
        productId = data.id;
        setForm(f=>({...f,id:productId}));
      }
      const ready=photos.slice();
      const failures:string[]=[];
      for(const [i,p] of ready.entries()){
        if(!p.file||p.path)continue;
        setMessage("Uploading photo "+(i+1)+" of "+ready.length);
        const path="products/"+productId+"/"+p.hash+"-"+p.key+"."+p.file.type.split("/")[1];
        try{
          const {error}=await bucket.upload(path,p.file,{upsert:false,contentType:p.file.type});
          if(error && error.message.toLowerCase().includes("already exists")){const check=await bucket.download(path);if(!check.data||check.data.size!==p.file.size)throw Error(error.message)}else if(error)throw Error(error.message);
          ready[i]={...p,path};
          setPhotos(ready.slice());
        }catch(e){failures.push(p.file.name+" — "+(e instanceof Error?e.message:"Upload failed"))}
      }
      if(failures.length)throw Error(failures.join(" ")+" Save again to retry failed photos.");
      const paths=ready.map(p=>p.path);
      if(JSON.stringify(previous)!==JSON.stringify(paths)){
        const {error}=await supabase.rpc("save_product_gallery",{p_id:productId,previous_paths:previous,photos:ready.map(p=>({path:p.path,size:p.file?.size,alt:name}))});
        if(error)throw Error(error.message);
        setPrevious(paths);
      }
      if(form.id||payload.status!=="draft"){
        const {error}=await supabase.from("products").update(payload).eq("id",productId);
        if(error)throw Error(error.message);
      }
      const removed=previous.filter(path=>path.startsWith("products/"+productId+"/")&&!paths.includes(path));
      reset();
      setMessage("Product saved.");
      if(removed.length){
        const {error}=await bucket.remove(removed);
        if(error)setMessage("Product saved. Some removed files could not be cleared from storage.");
      }
      await load();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not save product.");
    } finally {
      setSaving(false);
    }
  }

  async function archive(productId: string) {
    setMessage("");
    const { error } = await supabase.from("products").update({ status: "archived" }).eq("id", productId);
    setMessage(error ? error.message : "Product archived.");
    await load();
  }

  return (
    <div className="grid gap-8 xl:grid-cols-[0.8fr_1.2fr]">
      <form onSubmit={save} className="rounded-2xl bg-white p-6 shadow-sm"><fieldset className="min-w-0" disabled={saving}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[var(--gold)]">{form.id ? "Edit product" : "New product"}</p>
            <h2 className="mt-2 text-4xl">{form.id ? "Update the details." : "Add a piece."}</h2>
          </div>
          {form.id ? <button type="button" onClick={reset} className="text-xs underline">Cancel</button> : null}
        </div>

        <div className="mt-7 space-y-4">
          <label className="block text-sm">Name<input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="mt-2 w-full rounded-xl border border-black/15 px-4 py-3" /></label>
          <label className="block text-sm">Slug<input value={form.slug} onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))} className="mt-2 w-full rounded-xl border border-black/15 px-4 py-3" placeholder="auto-generated-from-name" /></label>
          <label className="block text-sm">Description<textarea rows={5} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="mt-2 w-full rounded-xl border border-black/15 px-4 py-3" /></label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">Price (enter 0 for custom quotes)<input required type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} className="mt-2 w-full rounded-xl border border-black/15 px-4 py-3" /></label>
            <label className="block text-sm">Sale price<input type="number" min="0" step="0.01" value={form.salePrice} onChange={(e) => setForm((f) => ({ ...f, salePrice: e.target.value }))} className="mt-2 w-full rounded-xl border border-black/15 px-4 py-3" /></label>
          </div>

          <label className="block text-sm">Sizes<input value={form.sizes} onChange={(e) => setForm((f) => ({ ...f, sizes: e.target.value }))} className="mt-2 w-full rounded-xl border border-black/15 px-4 py-3" placeholder="XS,S,M,L,XL" /></label>
          <label className="block text-sm">Collection
            <select value={form.collectionId} onChange={(e) => setForm((f) => ({ ...f, collectionId: e.target.value }))} className="mt-2 w-full rounded-xl border border-black/15 px-4 py-3">
              <option value="">No collection</option>
              {collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.name}</option>)}
            </select>
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ["customFit", "Custom fit"],
              ["customMeasurements", "Custom measurements"],
              ["featured", "Featured"],
              ["newArrival", "New arrival"],
              ["bestseller", "Bestseller"],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-3 rounded-xl border border-black/10 px-4 py-3 text-sm">
                <input
                  type="checkbox"
                  checked={Boolean(form[key as keyof typeof form])}
                  onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.checked }))}
                />
                {label}
              </label>
            ))}
          </div>

          <label className="block text-sm">Status
            <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as ProductStatus }))} className="mt-2 w-full rounded-xl border border-black/15 px-4 py-3">
              <option value="draft">Draft</option>
              <option value="active">Published</option>
              <option value="archived">Archived</option>
            </select>
          </label>

          <div className="sm:col-span-2">
            <label className="block rounded-xl border border-dashed border-stone-400 p-4 text-sm" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void add(Array.from(e.dataTransfer.files))}}>
              Product photos ({photos.length}/10) · Drop files here or choose photos. First photo is the cover.
              <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" className="mt-3 block w-full text-xs" onChange={e=>{void add(Array.from(e.target.files??[]));e.target.value=""}}/>
            </label>
            {photos.map((p,i)=><div key={p.key} className="flex gap-3 border-b border-stone-200 py-3 text-xs">
              <img src={p.url} alt={"Photo "+(i+1)} className="h-24 w-20 object-contain"/>
              <div className="flex flex-wrap items-center gap-3">
                {i===0?<strong>Cover</strong>:<button type="button" onClick={()=>move(i,0)}>Set cover</button>}
                {i>0&&<button type="button" onClick={()=>move(i,i-1)}>Earlier</button>}
                {i<photos.length-1&&<button type="button" onClick={()=>move(i,i+1)}>Later</button>}
                <label className="cursor-pointer underline">Replace<input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e=>{void add(Array.from(e.target.files??[]),i);e.target.value=""}}/></label>
                <button type="button" className="text-red-800" onClick={()=>setPhotos(photos.filter(x=>x.key!==p.key))}>Remove</button>
              </div>
            </div>)}
          </div>
        </div>

        {message ? <p role="status" className="mt-5 rounded-xl bg-[#f7f5f0] px-4 py-3 text-sm">{message}</p> : null}

        <button disabled={saving} type="submit" className="mt-6 w-full rounded-full bg-black px-6 py-4 text-sm font-semibold text-white disabled:opacity-50">
          {saving ? "Saving..." : form.id ? "Update product" : "Create product"}
        </button>
      </fieldset></form>

      <section>
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[var(--gold)]">Catalogue</p>
            <h2 className="mt-2 text-4xl">Products.</h2>
          </div>
          <span className="text-sm text-black/40">{products.length} total</span>
        </div>

        <div className="mt-6 overflow-hidden rounded-2xl bg-white">
          {loading ? <div className="p-8 text-sm text-black/40">Loading products...</div> : null}
          {!loading && !products.length ? <div className="p-8 text-sm text-black/40">No products yet.</div> : null}
          {!loading && products.length ? (
            <div className="divide-y divide-black/10">
              {products.map((product) => (
                <article key={product.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-lg display-font">{product.name}</p>
                    <p className="mt-1 text-xs text-black/45">{product.slug} · {Number(product.sale_price ?? product.price)>0 ? "₹"+Number(product.sale_price ?? product.price).toLocaleString("en-IN") : "Price on request"} · {product.status}</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" disabled={saving} onClick={() => edit(product)} className="rounded-full border border-black/15 px-4 py-2 text-xs">Edit</button>
                    {product.status !== "archived" ? <button type="button" onClick={() => archive(product.id)} className="rounded-full border border-black/15 px-4 py-2 text-xs">Archive</button> : null}
                  </div>
                </article>
              ))}
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
