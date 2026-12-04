"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { CLOTHING_CATEGORIES } from "@/lib/constants";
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
    <div className="space-y-4">
      {STYLE_SPOTLIGHTS.map((entry, idx) => (
        <Link
          key={entry.style}
          href={entry.href}
          className="group flex flex-col gap-2 border-b border-[#CFC5B4] py-5 transition-colors hover:border-[#141210] sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-baseline gap-4">
            <span className="text-xs font-semibold text-[#D9381E]">0{idx + 1}</span>
            <span className="font-editorial text-2xl text-[#141210] group-hover:text-[#D9381E] transition-colors sm:text-3xl">
              {entry.style}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 sm:max-w-md">
            <p className="text-xs leading-relaxed text-[#4E4942]">{entry.summary}</p>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-[#4E4942] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#D9381E]" />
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
      <div className="md:col-span-5 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
          Browse Index
        </p>
        <h2 className="font-editorial text-3xl text-[#141210]">
          Jump straight into a wardrobe section
        </h2>
        <p className="text-sm leading-relaxed text-[#4E4942]">
          {activeCat.description} — filter by size, condition, and city inside Explore.
        </p>
      </div>

      <div className="md:col-span-7 flex flex-col items-start md:items-end space-y-1">
        {CLOTHING_CATEGORIES.map((cat) => {
          const isActive = cat.value === hovered;
          return (
            <Link
              key={cat.value}
              href={`/explore?category=${cat.value}`}
              onMouseEnter={() => setHovered(cat.value)}
              onFocus={() => setHovered(cat.value)}
              className={cn(
                "font-editorial text-4xl sm:text-5xl transition-colors duration-150 leading-tight",
                isActive
                  ? "text-[#141210] underline decoration-[#D9381E] decoration-2 underline-offset-8"
                  : "text-[#C5BEB2] hover:text-[#141210]"
              )}
            >
              {cat.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
