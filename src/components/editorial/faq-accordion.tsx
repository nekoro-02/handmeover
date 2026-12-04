"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

const FAQS = [
  {
    q: "Does any money ever change hands on HANDMEOVER?",
    a: "Never. HANDMEOVER is 100% garment-for-garment barter. There is no checkout, no cash top-ups, and no seller commission.",
  },
  {
    q: "How do I know a garment will match my size?",
    a: "During onboarding or in settings, you set category-specific sizes (tops, bottoms, dresses, outerwear, shoes). Explore ranks pieces that fit your sizing and style automatically.",
  },
  {
    q: "What if I want to adjust an incoming proposal?",
    a: "You can send a counter-proposal directly inside My Exchanges — adjusting which items from either closet are included until both members agree.",
  },
  {
    q: "Can an item be promised to two people at once?",
    a: "No. Accepting a proposal atomically locks every piece in the swap as 'Reserved in exchange' at the database level so no double-booking can happen.",
  },
  {
    q: "Who can message me or see my email?",
    a: "Only participants inside an active or pending exchange proposal can message each other. Your email address and private sizes are never shown on your public profile.",
  },
];

export function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="divide-y divide-[#CFC5B4] border-y border-[#CFC5B4]">
      {FAQS.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-medium text-[#141210] hover:text-[#D9381E] transition-colors cursor-pointer"
            >
              <span>{item.q}</span>
              <span className="shrink-0 text-[#4E4942]">
                {isOpen ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              </span>
            </button>
            <div
              className={cn(
                "overflow-hidden transition-all duration-200",
                isOpen ? "max-h-40 pb-4" : "max-h-0"
              )}
            >
              <p className="text-sm leading-relaxed text-[#4E4942]">{item.a}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
