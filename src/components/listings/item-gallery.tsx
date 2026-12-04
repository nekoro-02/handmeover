"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { ClothingItemImage } from "@/types/database";

export function ItemGallery({
  images,
  title,
}: {
  images: ClothingItemImage[];
  title: string;
}) {
  const sorted = [...images].sort((a, b) => a.sort_order - b.sort_order);
  const [activeIndex, setActiveIndex] = useState(0);
  const current = sorted[activeIndex];

  return (
    <div className="space-y-3">
      <div className="aspect-[4/5] w-full overflow-hidden rounded-lg border border-[#E4DDD1] bg-[#F2EDE4]">
        {current ? (
          <img
            src={current.public_url}
            alt={`${title} — photo ${activeIndex + 1}`}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-8 text-center text-sm text-[#787168]">
            No photos uploaded for this garment.
          </div>
        )}
      </div>

      {sorted.length > 1 && (
        <div className="grid grid-cols-5 gap-2.5">
          {sorted.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`View photo ${idx + 1}`}
              className={cn(
                "aspect-square overflow-hidden rounded-md border transition-all cursor-pointer",
                idx === activeIndex
                  ? "border-[#D9381E] ring-2 ring-[#D9381E]/30"
                  : "border-[#E4DDD1] opacity-75 hover:opacity-100"
              )}
            >
              <img
                src={img.public_url}
                alt={`${title} thumbnail ${idx + 1}`}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
