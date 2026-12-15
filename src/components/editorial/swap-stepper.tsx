"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeftRight, CheckCircle2, MessageSquare, ShieldCheck, Sparkles } from "lucide-react";
import { EDITORIAL_EASE } from "@/components/ui/reveal";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const STEPS = [
  {
    id: "propose",
    number: "01",
    title: "Propose a swap",
    statusLabel: "Pending",
    statusTone: "warning" as const,
    headline: "Offer 1+ pieces from your closet",
    body: "Spot a garment you love on Explore, select one or more available pieces from your own closet to trade, and attach a quick fit or styling note.",
    leftSide: "Your Linen Blazer (M)",
    rightSide: "Their Merino Knit (M)",
    icon: Sparkles,
  },
  {
    id: "counter",
    number: "02",
    title: "Negotiate openly",
    statusLabel: "Counter-proposed",
    statusTone: "accent" as const,
    headline: "Adjust items with zero friction",
    body: "The other member can accept outright, decline, or send a counter-proposal adding or swapping pieces until both sides feel the trade is fair.",
    leftSide: "Your Linen Blazer + Tee",
    rightSide: "Their Merino Knit + Scarf",
    icon: ArrowLeftRight,
  },
  {
    id: "lock",
    number: "03",
    title: "Reserve & chat",
    statusLabel: "Reserved & In Progress",
    statusTone: "warning" as const,
    headline: "Items lock automatically on accept",
    body: "The moment a proposal is accepted, every included garment locks at the database level against double-booking while private exchange chat opens.",
    leftSide: "Locked in exchange",
    rightSide: "Handover chat unlocked",
    icon: MessageSquare,
  },
  {
    id: "complete",
    number: "04",
    title: "Dual confirmation",
    statusLabel: "Completed",
    statusTone: "success" as const,
    headline: "Completed only when both confirm",
    body: "Neither party can fabricate completion alone. Both members confirm receipt, garments mark Exchanged, and verified profile reviews unlock.",
    leftSide: "Confirmed by Proposer",
    rightSide: "Confirmed by Recipient",
    icon: CheckCircle2,
  },
];

export function SwapStepper() {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = STEPS[activeIdx];
  const Icon = current.icon;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
      {/* Left step selector */}
      <div className="lg:col-span-5 space-y-3">
        {STEPS.map((step, idx) => {
          const active = idx === activeIdx;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={cn(
                "relative flex w-full items-start gap-4 rounded-lg border p-4 text-left transition-colors cursor-pointer",
                active
                  ? "border-[#141210] bg-white"
                  : "border-[#E4DDD1] bg-white/50 hover:border-[#CFC5B4] hover:bg-white"
              )}
            >
              {active && (
                <motion.span
                  layoutId="swap-step-indicator"
                  transition={{ type: "spring", stiffness: 360, damping: 32 }}
                  className="absolute inset-y-2 left-1.5 w-1 rounded-full bg-[#D9381E]"
                />
              )}
              <span
                className={cn(
                  "pl-2 font-editorial text-2xl transition-colors",
                  active ? "text-[#D9381E]" : "text-[#8E877D]"
                )}
              >
                {step.number}
              </span>
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[#141210]">{step.title}</p>
                <p className="text-xs text-[#4E4942]">{step.headline}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Right animated stage preview */}
      <div className="lg:col-span-7">
        <div className="overflow-hidden rounded-lg border border-[#141210] bg-white p-6 sm:p-8 min-h-[300px] flex flex-col justify-between">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
              className="space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2EDE4] pb-4">
                <div className="inline-flex items-center gap-2">
                  <Icon className="h-4 w-4 text-[#D9381E]" />
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#787168]">
                    Stage {current.number} · {current.title}
                  </span>
                </div>
                <Badge variant={current.statusTone}>{current.statusLabel}</Badge>
              </div>

              <div className="space-y-2">
                <h3 className="font-editorial text-2xl sm:text-3xl text-[#141210]">
                  {current.headline}
                </h3>
                <p className="text-sm leading-relaxed text-[#4E4942]">{current.body}</p>
              </div>

              <div className="grid grid-cols-1 gap-3 rounded-md border border-[#E4DDD1] bg-[#FAF7F2] p-4 sm:grid-cols-11 sm:items-center">
                <div className="sm:col-span-5 rounded border border-[#E4DDD1] bg-white px-3.5 py-2.5 text-xs font-medium text-[#141210]">
                  {current.leftSide}
                </div>
                <div className="sm:col-span-1 flex justify-center text-[#D9381E]">
                  <ArrowLeftRight className="h-4 w-4" />
                </div>
                <div className="sm:col-span-5 rounded border border-[#E4DDD1] bg-white px-3.5 py-2.5 text-xs font-medium text-[#141210]">
                  {current.rightSide}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#F2EDE4] pt-4">
            <span className="inline-flex items-center gap-1.5 text-xs text-[#787168]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#D9381E]" />
              Enforced by PostgreSQL row-locked RPCs
            </span>
            <Button asChild variant="outline" size="sm" className="rounded-full">
              <Link href="/explore">Try exploring listings</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
