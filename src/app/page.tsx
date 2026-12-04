import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ShieldCheck,
  Shirt,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { CLOTHING_CATEGORIES } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { ClothingCard } from "@/components/listings/clothing-card";
import { ListingGridSkeleton } from "@/components/ui/skeleton";
import { GarmentCategoryIcon } from "@/components/editorial/garment-icons";
import { FaqAccordion } from "@/components/editorial/faq-accordion";
import {
  StyleDirectory,
  TypographicCategoryIndex,
} from "@/components/editorial/style-directory";
import type { ClothingItemWithRelations } from "@/types/database";

async function LiveClosetShowcase() {
  const supabase = await createClient();
  let items: ClothingItemWithRelations[] = [];
  let viewerId: string | null = null;

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    viewerId = user?.id ?? null;

    const { data } = await supabase
      .from("clothing_items")
      .select(
        `
        *,
        images:clothing_item_images(*),
        owner:profiles!clothing_items_owner_id_fkey(id, username, display_name, avatar_url, city, region, account_status)
      `
      )
      .eq("availability_status", "available")
      .order("created_at", { ascending: false })
      .limit(6);

    if (data) {
      items = (data as unknown as ClothingItemWithRelations[]).filter(
        (item) => item.owner?.account_status === "active"
      );
    }
  }

  if (items.length === 0) {
    return (
      <div className="grid grid-cols-1 border border-[#141210] bg-white md:grid-cols-12">
        <div className="flex flex-col justify-between border-b border-[#141210] p-8 md:col-span-7 md:border-b-0 md:border-r md:p-10">
          <div className="space-y-3">
            <span className="inline-block rounded-full border border-[#141210] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#141210]">
              Fresh Racks Open
            </span>
            <h3 className="font-editorial text-3xl text-[#141210]">
              Be among the first wardrobes on the rack.
            </h3>
            <p className="max-w-lg text-sm leading-relaxed text-[#4E4942]">
              Every garment shown in Explore comes directly from a real member&apos;s
              closet. Upload pieces you no longer wear and unlock direct barter swaps.
            </p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="accent" size="lg">
              <Link href="/closet/new">
                List your first piece
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/explore">Open Explore</Link>
            </Button>
          </div>
        </div>

        <div className="flex flex-col justify-between bg-[#F2EDE4]/70 p-8 md:col-span-5 md:p-10">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
              Swap Mechanics
            </p>
            <ol className="space-y-3 text-sm text-[#141210]">
              <li className="flex items-start gap-3">
                <span className="font-editorial text-lg text-[#D9381E]">01</span>
                <span>Create your profile and set your sizes per category.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-editorial text-lg text-[#D9381E]">02</span>
                <span>Upload garments with clear daylight photos and condition notes.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-editorial text-lg text-[#D9381E]">03</span>
                <span>Propose, counter-propose, chat privately, and confirm receipt.</span>
              </li>
            </ol>
          </div>
          <Link
            href="/guidelines"
            className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#141210] underline underline-offset-4 hover:text-[#D9381E]"
          >
            Read Exchange Charter
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <ClothingCard key={item.id} item={item} viewerId={viewerId} />
      ))}
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="bg-[#FAF7F2]">
      {/* 1. Editorial Poster Hero (inspired by HUSH + VLOM + Retro Bloom) */}
      <section className="relative overflow-hidden border-b border-[#E4DDD1]">
        <div className="mx-auto max-w-7xl px-4 pb-14 pt-8 sm:px-6 lg:px-8 lg:pb-20 lg:pt-12">
          {/* Top micro-bar */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-[#E4DDD1] pb-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#787168]">
            <span>Issue 01 · Circular Wardrobe Exchange</span>
            <span className="text-[#D9381E]">100% Barter · Zero Checkout</span>
          </div>

          <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            {/* Left column thesis */}
            <div className="lg:col-span-5 space-y-6 z-10">
              <p className="inline-flex items-center gap-2 rounded-full border border-[#CFC5B4] bg-white px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#141210]">
                Peer-to-Peer Clothing Barter
              </p>

              <h1 className="font-editorial text-5xl leading-[1.02] text-[#141210] sm:text-6xl lg:text-7xl">
                Good clothes deserve another story.
              </h1>

              <p className="max-w-md text-sm leading-relaxed text-[#4E4942] sm:text-base">
                Trade garments sitting unworn in your closet for pieces tailored to your
                current fit and taste. Propose swaps directly with real wardrobes — no
                prices, no fees.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild variant="accent" size="lg" className="rounded-full px-7">
                  <Link href="/explore">
                    Explore the closet
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="rounded-full px-7">
                  <Link href="/signup">Join HANDMEOVER</Link>
                </Button>
              </div>
            </div>

            {/* Center/Right editorial framed lookbook */}
            <div className="lg:col-span-7">
              <div className="relative mx-auto grid max-w-2xl grid-cols-12 gap-4 items-end">
                {/* Oversized background watermark display type */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none col-span-12 hidden sm:block select-none text-right font-editorial text-7xl tracking-tight text-[#E4DDD1]/80 lg:text-8xl leading-none -mb-6"
                >
                  SWAP &amp; WEAR
                </div>

                <div className="col-span-12 sm:col-span-7 overflow-hidden rounded-lg border border-[#141210] bg-[#E8DFD1] shadow-sm">
                  <img
                    src="/images/look-vintage.jpg"
                    alt="Editorial wardrobe look featuring vintage crewneck and relaxed denim"
                    className="aspect-[4/5] w-full object-cover object-top"
                  />
                </div>

                <div className="col-span-12 sm:col-span-5 flex flex-col justify-between gap-4">
                  <div className="overflow-hidden rounded-lg border border-[#CFC5B4] bg-white p-3">
                    <img
                      src="/images/closet-basket.jpg"
                      alt="Curated garments folded inside a wire closet basket"
                      className="aspect-square w-full rounded object-cover"
                    />
                    <p className="mt-2.5 text-xs font-medium text-[#141210]">
                      Curated, laundered &amp; ready for a second life
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#141210] bg-[#141210] p-4 text-[#FAF7F2]">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F5C7B8]">
                      How a swap works
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#D4CEC3]">
                      Pick an item you love, offer 1+ pieces from your own closet, and
                      confirm handover together.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Category Icon Strip (inspired by Retro Bloom) */}
      <section className="border-b border-[#E4DDD1] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-6">
            {CLOTHING_CATEGORIES.map((cat) => (
              <Link
                key={cat.value}
                href={`/explore?category=${cat.value}`}
                className="group flex flex-col items-center gap-2 rounded-lg border border-transparent p-3 text-center transition-colors hover:border-[#E4DDD1] hover:bg-[#FAF7F2]"
              >
                <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#E4DDD1] bg-[#FAF7F2] text-[#141210] transition-colors group-hover:border-[#D9381E] group-hover:text-[#D9381E]">
                  <GarmentCategoryIcon category={cat.value} className="h-9 w-9" />
                </div>
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#141210] group-hover:text-[#D9381E]">
                  {cat.label}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Repeating Editorial Ticker Band (inspired by VLOM) */}
      <div className="overflow-hidden border-b border-[#141210] bg-[#141210] py-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#FAF7F2]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-6 gap-y-1 px-4 text-center">
          <span>/ BARTER ONLY</span>
          <span className="text-[#D9381E]">/ SIZE &amp; STYLE MATCHED</span>
          <span>/ ATOMIC RESERVATION</span>
          <span className="text-[#D9381E]">/ DUAL CONFIRMATION</span>
          <span>/ VERIFIED REVIEWS</span>
        </div>
      </div>

      {/* 4. Color-Blocked Showcase Band + Live Member Closets */}
      <section className="border-b border-[#E4DDD1] bg-[#EAE3D5]/60">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
                Live From Member Wardrobes
              </p>
              <h2 className="font-editorial text-3xl text-[#141210] sm:text-4xl">
                Available to exchange now
              </h2>
            </div>
            <Button asChild variant="outline" size="sm" className="rounded-full">
              <Link href="/explore">
                View full catalog
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          <Suspense fallback={<ListingGridSkeleton count={3} />}>
            <LiveClosetShowcase />
          </Suspense>
        </div>
      </section>

      {/* 5. Editorial Manifesto + Style Vibe Directory (inspired by Simply) */}
      <section className="border-b border-[#E4DDD1] bg-[#FAF7F2]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-14">
          <div className="mx-auto max-w-3xl text-center space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
              Personal Fit &amp; Aesthetics
            </p>
            <h2 className="font-editorial text-3xl leading-snug text-[#141210] sm:text-5xl">
              Pass on unworn pieces to match{" "}
              <span className="inline-block rounded-full border border-[#CFC5B4] bg-white px-4 py-0.5 text-2xl sm:text-3xl align-middle text-[#D9381E]">
                your style
              </span>{" "}
              and evolving wardrobe.
            </h2>
            <p className="mx-auto max-w-xl text-sm text-[#4E4942]">
              Explore by aesthetic or let your saved sizing preferences automatically rank
              garments that fit you best.
            </p>
          </div>

          <StyleDirectory />
        </div>
      </section>

      {/* 6. Interactive Basket & FAQ + Trust Trio (inspired by Retro Bloom) */}
      <section className="border-b border-[#E4DDD1] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-16">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-lg border border-[#E4DDD1] bg-[#FAF7F2] p-4">
                <img
                  src="/images/closet-basket.jpg"
                  alt="Neatly folded clothes prepared for exchange"
                  className="aspect-square w-full rounded-md object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
                  Exchange Guide
                </p>
                <h2 className="font-editorial text-3xl text-[#141210]">
                  Everything to know before your first swap
                </h2>
              </div>
              <FaqAccordion />
            </div>
          </div>

          {/* 3 Care & Trust Pillars */}
          <div className="grid grid-cols-1 gap-6 border-t border-[#E4DDD1] pt-12 md:grid-cols-3">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E4DDD1] bg-[#FAF7F2] text-[#D9381E]">
                <Shirt className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#141210]">
                  Clean &amp; ready to wear
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#4E4942]">
                  Every piece is expected to be freshly laundered with accurate fit and
                  flaw notes.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E4DDD1] bg-[#FAF7F2] text-[#D9381E]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#141210]">
                  Atomic item locking
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#4E4942]">
                  Accepted proposals lock garments cleanly so the same piece can never be
                  double-booked.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E4DDD1] bg-[#FAF7F2] text-[#D9381E]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#141210]">
                  Dual-party completion
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#4E4942]">
                  Swaps complete and unlock reviews only after both members confirm
                  receipt.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Interactive Typographic Category Index */}
      <section className="border-b border-[#E4DDD1] bg-[#FAF7F2]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <TypographicCategoryIndex />
        </div>
      </section>

      {/* 8. Dark Editorial Closing Banner */}
      <section>
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="rounded-lg border border-[#141210] bg-[#141210] p-8 text-[#FAF7F2] sm:p-12">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8 space-y-4">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#F5C7B8]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Circular Fashion, Personal Scale
                </div>
                <h2 className="font-editorial text-3xl sm:text-4xl">
                  The most sustainable garment is the one already hanging in someone&apos;s
                  closet.
                </h2>
                <p className="max-w-2xl text-sm leading-relaxed text-[#D4CEC3]">
                  Create your wardrobe account, set your sizes, list what you no longer
                  wear, and trade directly with members who value longevity and craft.
                </p>
              </div>
              <div className="lg:col-span-4 flex flex-col gap-3 sm:flex-row lg:flex-col lg:items-end">
                <Button asChild variant="accent" size="lg" className="w-full sm:w-auto rounded-full">
                  <Link href="/signup">Create your account</Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto rounded-full border-[#4E4942] text-[#FAF7F2] hover:bg-[#2C2723]"
                >
                  <Link href="/guidelines">Read exchange rules</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
