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
import { EditorialReveal, StaggerGrid, StaggerItem } from "@/components/ui/reveal";
import { HeroEditorial } from "@/components/editorial/hero-editorial";
import { KineticMarquee } from "@/components/editorial/kinetic-marquee";
import { GarmentCategoryIcon } from "@/components/editorial/garment-icons";
import { LookbookTrio } from "@/components/editorial/lookbook-trio";
import { SwapStepper } from "@/components/editorial/swap-stepper";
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
            <Button asChild variant="accent" size="lg" className="rounded-full">
              <Link href="/closet/new">
                List your first piece
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="rounded-full">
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
      {/* 1. Animated Editorial Poster Hero with Lookbook Switcher */}
      <HeroEditorial />

      {/* 2. Category Icon Strip */}
      <section className="border-b border-[#E4DDD1] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <StaggerGrid className="grid grid-cols-3 gap-4 sm:grid-cols-6">
            {CLOTHING_CATEGORIES.map((cat) => (
              <StaggerItem key={cat.value}>
                <Link
                  href={`/explore?category=${cat.value}`}
                  className="group flex flex-col items-center gap-2 rounded-lg border border-transparent p-3 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E4DDD1] hover:bg-[#FAF7F2]"
                >
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#E4DDD1] bg-[#FAF7F2] text-[#141210] transition-all duration-300 group-hover:scale-105 group-hover:border-[#D9381E] group-hover:text-[#D9381E]">
                    <GarmentCategoryIcon category={cat.value} className="h-9 w-9" />
                  </div>
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#141210] group-hover:text-[#D9381E]">
                    {cat.label}
                  </span>
                </Link>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* 3. Smooth Infinite Kinetic Runway Marquee */}
      <KineticMarquee />

      {/* 4. Live Member Closets Showcase */}
      <section className="border-b border-[#E4DDD1] bg-[#EAE3D5]/60">
        <div className="mx-auto max-w-7xl space-y-8 px-4 py-16 sm:px-6 lg:px-8">
          <EditorialReveal className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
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
          </EditorialReveal>

          <Suspense fallback={<ListingGridSkeleton count={3} />}>
            <LiveClosetShowcase />
          </Suspense>
        </div>
      </section>

      {/* 5. Style Lookbook Trio ("Swap the Vibe") */}
      <section className="border-b border-[#E4DDD1] bg-[#FAF7F2]">
        <div className="mx-auto max-w-7xl space-y-10 px-4 py-16 sm:px-6 lg:px-8">
          <EditorialReveal className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
                Editorial Lookbook
              </p>
              <h2 className="font-editorial text-3xl text-[#141210] sm:text-4xl">
                Swap by aesthetic
              </h2>
            </div>
            <p className="max-w-sm text-xs leading-relaxed text-[#4E4942]">
              Select a silhouette to jump straight into matching garments filtered by
              style tag.
            </p>
          </EditorialReveal>

          <LookbookTrio />
        </div>
      </section>

      {/* 6. Interactive 4-Stage Swap Lifecycle Stepper */}
      <section className="border-b border-[#E4DDD1] bg-[#F2EDE4]/60">
        <div className="mx-auto max-w-7xl space-y-10 px-4 py-16 sm:px-6 lg:px-8">
          <EditorialReveal className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
              Interactive Walkthrough
            </p>
            <h2 className="font-editorial text-3xl text-[#141210] sm:text-4xl">
              How every swap moves from proposal to wardrobe
            </h2>
          </EditorialReveal>

          <SwapStepper />
        </div>
      </section>

      {/* 7. Editorial Manifesto + Style Vibe Directory */}
      <section className="border-b border-[#E4DDD1] bg-[#FAF7F2]">
        <div className="mx-auto max-w-7xl space-y-14 px-4 py-16 sm:px-6 lg:px-8">
          <EditorialReveal className="mx-auto max-w-3xl space-y-4 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
              Personal Fit &amp; Aesthetics
            </p>
            <h2 className="font-editorial text-3xl leading-snug text-[#141210] sm:text-5xl">
              Pass on unworn pieces to match{" "}
              <span className="inline-block rounded-full border border-[#CFC5B4] bg-white px-4 py-0.5 align-middle text-2xl text-[#D9381E] sm:text-3xl">
                your style
              </span>{" "}
              and evolving wardrobe.
            </h2>
            <p className="mx-auto max-w-xl text-sm text-[#4E4942]">
              Explore by aesthetic or let your saved sizing preferences automatically rank
              garments that fit you best.
            </p>
          </EditorialReveal>

          <StyleDirectory />
        </div>
      </section>

      {/* 8. Interactive Basket & FAQ + Trust Trio */}
      <section className="border-b border-[#E4DDD1] bg-white">
        <div className="mx-auto max-w-7xl space-y-16 px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
            <EditorialReveal className="lg:col-span-5">
              <div className="group overflow-hidden rounded-lg border border-[#E4DDD1] bg-[#FAF7F2] p-4">
                <img
                  src="/images/closet-basket.jpg"
                  alt="Neatly folded clothes prepared for exchange"
                  className="aspect-square w-full rounded-md object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
              </div>
            </EditorialReveal>

            <EditorialReveal delay={0.1} className="space-y-6 lg:col-span-7">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
                  Exchange Guide
                </p>
                <h2 className="font-editorial text-3xl text-[#141210]">
                  Everything to know before your first swap
                </h2>
              </div>
              <FaqAccordion />
            </EditorialReveal>
          </div>

          {/* 3 Care & Trust Pillars */}
          <StaggerGrid className="grid grid-cols-1 gap-6 border-t border-[#E4DDD1] pt-12 md:grid-cols-3">
            <StaggerItem className="flex items-start gap-4">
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
            </StaggerItem>

            <StaggerItem className="flex items-start gap-4">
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
            </StaggerItem>

            <StaggerItem className="flex items-start gap-4">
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
            </StaggerItem>
          </StaggerGrid>
        </div>
      </section>

      {/* 9. Interactive Typographic Category Index */}
      <section className="border-b border-[#E4DDD1] bg-[#FAF7F2]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <EditorialReveal>
            <TypographicCategoryIndex />
          </EditorialReveal>
        </div>
      </section>

      {/* 10. Dark Editorial Closing Banner */}
      <section>
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <EditorialReveal className="rounded-lg border border-[#141210] bg-[#141210] p-8 text-[#FAF7F2] sm:p-12">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
              <div className="space-y-4 lg:col-span-8">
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
              <div className="flex flex-col gap-3 sm:flex-row lg:col-span-4 lg:flex-col lg:items-end">
                <Button asChild variant="accent" size="lg" className="w-full rounded-full sm:w-auto">
                  <Link href="/signup">Create your account</Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="w-full rounded-full border-[#4E4942] text-[#FAF7F2] hover:bg-[#2C2723] sm:w-auto"
                >
                  <Link href="/guidelines">Read exchange rules</Link>
                </Button>
              </div>
            </div>
          </EditorialReveal>
        </div>
      </section>
    </div>
  );
}
