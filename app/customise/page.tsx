import StorefrontNav from "@/components/StorefrontNav";
import StorefrontFooter from "@/components/StorefrontFooter";
import Link from "next/link";

export default function CustomisePage() {
  return (
    <>
      <StorefrontNav />
      <main>
        <section className="bg-black px-5 py-24 text-white md:px-10 md:py-32">
          <div className="mx-auto max-w-6xl">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[var(--gold-bright)]">
              Custom tailoring
            </p>
            <h1 className="mt-5 max-w-5xl text-7xl leading-[0.8] md:text-9xl">
              Made to your measurements.
            </h1>
            <p className="mt-7 max-w-2xl text-sm leading-7 text-white/60 md:text-base">
              Choose your garment, discuss fabric and styling preferences, and request a personalised quote.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-16 md:px-10 md:py-24">
          <h2 className="text-4xl">Plan your custom garment</h2>
          <p className="mt-4 max-w-2xl leading-7">Browse our collections or contact us to discuss measurements, fabric, neckline, sleeves and your occasion.</p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link href="/collections" className="rounded-full bg-black px-6 py-3 text-white">Browse collections</Link>
            <Link href="/contact" className="rounded-full border border-black px-6 py-3">Request a custom quote</Link>
          </div>
        </section>
      </main>
      <StorefrontFooter />
    </>
  );
}
