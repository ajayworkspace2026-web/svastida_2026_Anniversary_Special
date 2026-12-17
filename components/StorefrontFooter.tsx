import Image from "next/image";
import Link from "next/link";

export default function StorefrontFooter() {
  return (
    <footer className="border-t border-black/10 bg-white px-5 py-12 md:px-10">
      <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Link
            href="/"
            aria-label="Svastidaa home"
            className="inline-flex rounded-xl border border-[#d2b56b]/50 bg-[#211e1b] px-4 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#98701b]"
          >
            <Image
              src="/brand/svastidaa-wordmark.webp"
              alt="Svastidaa"
              width={640}
              height={446}
              unoptimized
              className="h-24 w-auto object-contain sm:h-28"
            />
          </Link>
          <p className="mt-3 max-w-md text-sm leading-6 text-black/50">
            Custom women&apos;s fashion with a direct, personal ordering experience.
          </p>
          <a href="https://www.instagram.com/svastidaa/" target="_blank" rel="noopener noreferrer" aria-label="Svastida on Instagram (opens in a new tab)" className="mt-5 inline-flex h-11 w-11 items-center justify-center rounded-full border border-black/15 text-black transition-colors hover:border-[#98701b] hover:text-[#98701b]">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>
          </a>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em]">Explore</p>
          <div className="mt-4 space-y-3 text-sm text-black/65">
            <Link className="block hover:text-black" href="/collections">Collections</Link>
            <Link className="block hover:text-black" href="/customise">Customise</Link>
            <Link className="block hover:text-black" href="/about">About</Link>
            <Link className="block hover:text-black" href="/contact">Contact</Link>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em]">Store policy</p>
          <div className="mt-4 space-y-3 text-sm text-black/65">
            <Link className="block hover:text-black" href="/shipping">Shipping</Link>
            <Link className="block hover:text-black" href="/returns">Returns</Link>
            <Link className="block hover:text-black" href="/privacy">Privacy</Link>
          </div>
        </div>
      </div>
      <div className="mx-auto mt-10 max-w-7xl border-t border-black/10 pt-6 text-xs text-black/35">
        © {new Date().getFullYear()} Svastida. All rights reserved.
      </div>
    </footer>
  );
}
