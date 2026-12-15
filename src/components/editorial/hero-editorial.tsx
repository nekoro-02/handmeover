"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";
import { EDITORIAL_EASE } from "@/components/ui/reveal";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const EDITORIAL_LOOKS = [
  {
    id: "vintage",
    label: "01 / Vintage",
    style: "Vintage",
    image: "/images/look-vintage.jpg",
    alt: "Editorial look featuring vintage terracotta crewneck and relaxed straight denim",
    caption: "Washed terracotta fleece & straight-leg vintage denim",
    note: "Curated for warm casual rotation",
  },
  {
    id: "minimal",
    label: "02 / Minimalist",
    style: "Minimalist",
    image: "/images/look-minimal.jpg",
    alt: "Editorial look featuring tailored sand linen blazer and wide-leg charcoal trousers",
    caption: "Unlined sand linen tailoring & pleated wool trousers",
    note: "Crisp architectural proportions",
  },
  {
    id: "workwear",
    label: "03 / Workwear",
    style: "Workwear",
    image: "/images/look-workwear.jpg",
    alt: "Editorial look featuring olive canvas chore jacket and indigo selvedge denim",
    caption: "Heavyweight olive chore coat & raw selvedge denim",
    note: "Built for years of second chapters",
  },
];

export function HeroEditorial() {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = EDITORIAL_LOOKS[activeIndex];

  return (
    <section className="relative overflow-hidden border-b border-[#E4DDD1] bg-[#FAF7F2]">
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8 lg:pb-24 lg:pt-12">
        {/* Issue micro-bar */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EDITORIAL_EASE }}
          className="mb-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#E4DDD1] pb-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#787168]"
        >
          <span>Issue 01 · Circular Wardrobe Exchange</span>
          <span className="inline-flex items-center gap-1.5 text-[#D9381E]">
            <Sparkles className="h-3 w-3" />
            100% Barter · Zero Checkout
          </span>
        </motion.div>

        <div className="relative grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          {/* Left column thesis */}
          <div className="z-10 space-y-6 lg:col-span-5">
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.05, ease: EDITORIAL_EASE }}
              className="inline-flex items-center gap-2 rounded-full border border-[#CFC5B4] bg-white px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#141210]"
            >
              Peer-to-Peer Clothing Barter
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.12, ease: EDITORIAL_EASE }}
              className="font-editorial text-5xl leading-[1.02] text-[#141210] sm:text-6xl lg:text-7xl"
            >
              Good clothes deserve another story.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.2, ease: EDITORIAL_EASE }}
              className="max-w-md text-sm leading-relaxed text-[#4E4942] sm:text-base"
            >
              Trade garments sitting unworn in your closet for pieces tailored to your
              current fit and taste. Propose swaps directly with real wardrobes — no
              prices, no fees.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.28, ease: EDITORIAL_EASE }}
              className="flex flex-wrap items-center gap-3 pt-1"
            >
              <Button
                asChild
                variant="accent"
                size="lg"
                className="group rounded-full px-7 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <Link href="/explore">
                  Explore the closet
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="rounded-full px-7 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <Link href="/signup">Join HANDMEOVER</Link>
              </Button>
            </motion.div>

            {/* Interactive Lookbook Switcher */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.36 }}
              className="pt-4 space-y-2"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#787168]">
                Editorial Lookbook Preview
              </p>
              <div className="flex flex-wrap gap-2">
                {EDITORIAL_LOOKS.map((look, idx) => {
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={look.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={cn(
                        "relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer border",
                        active
                          ? "border-[#141210] text-[#FAF7F2]"
                          : "border-[#CFC5B4] bg-white text-[#4E4942] hover:border-[#141210]"
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="hero-look-pill"
                          transition={{ type: "spring", stiffness: 360, damping: 30 }}
                          className="absolute inset-0 rounded-full bg-[#141210]"
                        />
                      )}
                      <span className="relative z-10">{look.label}</span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </div>

          {/* Right editorial lookbook frame */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.16, ease: EDITORIAL_EASE }}
            className="lg:col-span-7"
          >
            <div className="relative mx-auto grid max-w-2xl grid-cols-12 items-end gap-4">
              <div
                aria-hidden="true"
                className="pointer-events-none col-span-12 -mb-6 hidden select-none text-right font-editorial text-7xl leading-none tracking-tight text-[#E4DDD1]/85 sm:block lg:text-8xl"
              >
                SWAP &amp; WEAR
              </div>

              <div className="group relative col-span-12 aspect-[4/5] overflow-hidden rounded-lg border border-[#141210] bg-[#E8DFD1] shadow-sm sm:col-span-7">
                <AnimatePresence mode="wait">
                  <motion.img
                    key={current.id}
                    src={current.image}
                    alt={current.alt}
                    initial={{ opacity: 0, scale: 1.04 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.55, ease: EDITORIAL_EASE }}
                    className="h-full w-full object-cover object-top"
                  />
                </AnimatePresence>

                <Link
                  href={`/explore?style=${current.style}`}
                  className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 rounded-md border border-white/30 bg-[#141210]/75 px-3.5 py-2.5 text-xs text-[#FAF7F2] backdrop-blur-md transition-transform duration-300 group-hover:-translate-y-0.5"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{current.caption}</p>
                    <p className="text-[11px] text-[#D4CEC3]">{current.note}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#D9381E] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white">
                    Explore
                  </span>
                </Link>
              </div>

              <div className="col-span-12 flex flex-col justify-between gap-4 sm:col-span-5">
                <div className="group overflow-hidden rounded-lg border border-[#CFC5B4] bg-white p-3 transition-colors hover:border-[#141210]">
                  <div className="overflow-hidden rounded">
                    <img
                      src="/images/closet-basket.jpg"
                      alt="Curated garments folded inside a wire closet basket"
                      className="aspect-square w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  </div>
                  <p className="mt-2.5 text-xs font-medium text-[#141210]">
                    Curated, laundered &amp; ready for a second life
                  </p>
                </div>

                <div className="rounded-lg border border-[#141210] bg-[#141210] p-4 text-[#FAF7F2] transition-transform duration-300 hover:-translate-y-0.5">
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
          </motion.div>
        </div>
      </div>
    </section>
  );
}
