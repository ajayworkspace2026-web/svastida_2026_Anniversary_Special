"use client";

import Link from "next/link";

type Collection = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
};

export default function AtelierCollectionGrid({ collections }: { collections: Collection[] }) {
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {collections.map((collection, index) => (
        <Link
          key={collection.id}
          href={"/collections/" + collection.slug}
          className="group relative aspect-[3/4] min-h-96 overflow-hidden rounded-[1.75rem] border border-black/10 bg-[#141414] text-white"
        >
          {collection.image_url ? (
            <img
              src={collection.image_url}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105 group-hover:opacity-90"
            />
          ) : null}

          <div className="absolute bottom-0 left-0 right-0 z-10 bg-gradient-to-t from-black via-black/80 to-transparent px-6 pb-6 pt-24 text-white">
            <span className="text-[10px] uppercase tracking-[0.25em] text-[#d2b56b]">0{index + 1} / collection</span>
            <h2 className="mt-3 text-4xl capitalize leading-[0.9]">{collection.name}</h2>
            {collection.description ? (
              <p className="mt-4 max-w-sm text-sm leading-6 line-clamp-2 text-white/90">{collection.description}</p>
            ) : null}
            <span className="mt-6 inline-flex rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs backdrop-blur-md">
              Enter collection →
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}
