"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { CLOTHING_CATEGORIES } from "@/lib/constants";
import { EDITORIAL_EASE } from "@/components/ui/reveal";
import { cn } from "@/lib/utils";

const STYLE_SPOTLIGHTS = [
  {
    style: "Minimalist",
    summary: "Clean silhouettes, natural linen, monochrome tailoring, and quiet staples.",
    href: "/explore?style=Minimalist",
  },
  {
    style: "Workwear",
    summary: "Chore jackets, raw selvedge denim, heavyweight twill, and durable utility.",
    href: "/explore?style=Workwear",
  },
  {
    style: "Vintage",
    summary: "Broken-in knitwear, 90s washes, archival cuts, and garments with patina.",
    href: "/explore?style=Vintage",
  },
  {
    style: "Streetwear",
    summary: "Boxy outerwear, relaxed cargos, graphic sweats, and everyday layers.",
    href: "/explore?style=Streetwear",
  },
];

export function StyleDirectory() {
  return (
    <div className="divide-y divide-[#CFC5B4] border-t border-b border-[#CFC5B4]">
      {STYLE_SPOTLIGHTS.map((entry, idx) => (
        <Link
          key={entry.style}
          href={entry.href}
          className="group relative flex flex-col gap-2 py-5 transition-colors sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-baseline gap-4 transition-transform duration-300 group-hover:translate-x-2">
            <span className="text-xs font-semibold text-[#D9381E]">0{idx + 1}</span>
            <span className="font-editorial text-2xl text-[#141210] transition-colors group-hover:text-[#D9381E] sm:text-3xl">
              {entry.style}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 sm:max-w-md">
            <p className="text-xs leading-relaxed text-[#4E4942]">{entry.summary}</p>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-[#4E4942] transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:text-[#D9381E]" />
          </div>
        </Link>
      ))}
    </div>
  );
}

export function TypographicCategoryIndex() {
  const [hovered, setHovered] = useState<string>("dresses");
  const activeCat =
    CLOTHING_CATEGORIES.find((c) => c.value === hovered) ?? CLOTHING_CATEGORIES[0];

  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-12 md:items-center">
      <div className="space-y-3 md:col-span-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
          Browse Index
        </p>
        <h2 className="font-editorial text-3xl text-[#141210]">
          Jump straight into a wardrobe section
        </h2>
        <motion.p
          key={activeCat.value}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
          className="text-sm leading-relaxed text-[#4E4942]"
        >
          <span className="font-semibold text-[#141210]">{activeCat.label}:</span>{" "}
          {activeCat.description} — filter by size, condition, and city inside Explore.
        </motion.p>
      </div>

      <div className="flex flex-col items-start space-y-1 md:col-span-7 md:items-end">
        {CLOTHING_CATEGORIES.map((cat) => {
          const isActive = cat.value === hovered;
          return (
            <Link
              key={cat.value}
              href={`/explore?category=${cat.value}`}
              onMouseEnter={() => setHovered(cat.value)}
              onFocus={() => setHovered(cat.value)}
              className={cn(
                "relative font-editorial text-4xl leading-tight transition-all duration-200 sm:text-5xl",
                isActive
                  ? "-translate-x-2 text-[#141210]"
                  : "text-[#C5BEB2] hover:text-[#141210]"
              )}
            >
              {cat.label}
              {isActive && (
                <motion.span
                  layoutId="category-index-underline"
                  transition={{ type: "spring", stiffness: 360, damping: 32 }}
                  className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#D9381E]"
                />
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
