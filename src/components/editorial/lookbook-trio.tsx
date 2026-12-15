"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { EDITORIAL_EASE, StaggerGrid, StaggerItem } from "@/components/ui/reveal";

const LOOKBOOK_FRAMES = [
  {
    style: "Vintage",
    title: "Relaxed Heritage",
    subtitle: "Faded crewnecks & worn-in straight denim",
    image: "/images/look-vintage.jpg",
    tilt: "-rotate-1",
  },
  {
    style: "Minimalist",
    title: "Quiet Tailoring",
    subtitle: "Natural linen blazers & pleated wool",
    image: "/images/look-minimal.jpg",
    tilt: "rotate-0",
  },
  {
    style: "Workwear",
    title: "Utility Layers",
    subtitle: "Canvas chore coats & selvedge indigo",
    image: "/images/look-workwear.jpg",
    tilt: "rotate-1",
  },
];

export function LookbookTrio() {
  return (
    <StaggerGrid className="grid grid-cols-1 gap-6 md:grid-cols-3">
      {LOOKBOOK_FRAMES.map((frame) => (
        <StaggerItem key={frame.style}>
          <Link
            href={`/explore?style=${frame.style}`}
            className="group block overflow-hidden rounded-lg border border-[#141210] bg-white p-3 transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
          >
            <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-[#E8DFD1]">
              <motion.img
                src={frame.image}
                alt={`${frame.title} editorial style`}
                whileHover={{ scale: 1.04 }}
                transition={{ duration: 0.7, ease: EDITORIAL_EASE }}
                className="h-full w-full object-cover object-top"
              />
              <div className="absolute left-3 top-3 rounded-full border border-white/40 bg-[#141210]/75 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FAF7F2] backdrop-blur-sm">
                {frame.style}
              </div>
              <div className="absolute right-3 bottom-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#141210] opacity-0 transition-all duration-300 group-hover:opacity-100 group-hover:scale-100 scale-90">
                <ArrowUpRight className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3.5 flex items-baseline justify-between gap-2 px-1 pb-1">
              <div>
                <h3 className="font-editorial text-xl text-[#141210] group-hover:text-[#D9381E] transition-colors">
                  {frame.title}
                </h3>
                <p className="text-xs text-[#4E4942]">{frame.subtitle}</p>
              </div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#787168]">
                Browse
              </span>
            </div>
          </Link>
        </StaggerItem>
      ))}
    </StaggerGrid>
  );
}
