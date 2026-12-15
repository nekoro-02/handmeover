"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Heart, MapPin, Sparkles } from "lucide-react";
import { AVAILABILITY_LABELS, getCategoryLabel, getConditionLabel } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { EDITORIAL_EASE } from "@/components/ui/reveal";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import type { ClothingItemWithRelations } from "@/types/database";
import type { MatchBreakdown } from "@/lib/matching";

interface ClothingCardProps {
  item: ClothingItemWithRelations;
  viewerId?: string | null;
  match?: MatchBreakdown;
  initialWishlisted?: boolean;
  onWishlistChange?: (itemId: string, saved: boolean) => void;
}

export function ClothingCard({
  item,
  viewerId,
  match,
  initialWishlisted = false,
  onWishlistChange,
}: ClothingCardProps) {
  const [wishlisted, setWishlisted] = useState(initialWishlisted);
  const [toggling, setToggling] = useState(false);
  const [hovered, setHovered] = useState(false);

  const sortedImages = [...(item.images ?? [])].sort(
    (a, b) => a.sort_order - b.sort_order
  );
  const primaryImage = sortedImages[0];
  const secondaryImage = sortedImages[1];
  const isOwner = Boolean(viewerId && viewerId === item.owner_id);
  const statusMeta = AVAILABILITY_LABELS[item.availability_status];

  async function toggleWishlist(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    if (!viewerId) {
      toast.info("Sign in to save pieces to your wishlist");
      return;
    }
    if (isOwner) {
      toast.info("This piece is already in your closet");
      return;
    }
    if (!getSupabaseConfig().isConfigured) {
      toast.error("Supabase is not configured");
      return;
    }

    setToggling(true);
    try {
      const supabase = createClient();
      if (wishlisted) {
        const { error } = await supabase
          .from("wishlists")
          .delete()
          .eq("user_id", viewerId)
          .eq("item_id", item.id);
        if (error) throw error;
        setWishlisted(false);
        onWishlistChange?.(item.id, false);
        toast.success("Removed from wishlist");
      } else {
        const { error } = await supabase
          .from("wishlists")
          .insert({ user_id: viewerId, item_id: item.id });
        if (error && error.code !== "23505") throw error;
        setWishlisted(true);
        onWishlistChange?.(item.id, true);
        toast.success("Saved to wishlist");
      }
    } catch {
      toast.error("Could not update wishlist");
    } finally {
      setToggling(false);
    }
  }

  return (
    <article
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group flex flex-col overflow-hidden rounded-lg border border-[#E4DDD1] bg-white transition-all duration-300 hover:-translate-y-0.5 hover:border-[#141210] hover:shadow-md"
    >
      <Link
        href={`/items/${item.id}`}
        className="relative block aspect-[4/5] overflow-hidden bg-[#F2EDE4]"
      >
        {primaryImage ? (
          <motion.div
            animate={{ scale: hovered ? 1.04 : 1 }}
            transition={{ duration: 0.7, ease: EDITORIAL_EASE }}
            className="relative h-full w-full"
          >
            <img
              src={primaryImage.public_url}
              alt={item.title}
              className={cn(
                "h-full w-full object-cover transition-opacity duration-500",
                secondaryImage && hovered ? "opacity-0" : "opacity-100"
              )}
              loading="lazy"
            />
            {secondaryImage && (
              <img
                src={secondaryImage.public_url}
                alt={`${item.title} alternate view`}
                className={cn(
                  "absolute inset-0 h-full w-full object-cover transition-opacity duration-500",
                  hovered ? "opacity-100" : "opacity-0"
                )}
                loading="lazy"
              />
            )}
          </motion.div>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-[#787168]">
            <span className="font-editorial text-lg text-[#4E4942]">{item.title}</span>
            <span className="mt-1 text-xs uppercase tracking-widest">No photo added</span>
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {item.availability_status !== "available" && (
            <Badge
              variant={statusMeta.tone === "reserved" ? "warning" : "neutral"}
              className="backdrop-blur-sm"
            >
              {statusMeta.label}
            </Badge>
          )}
          {match && match.score >= 35 && item.availability_status === "available" && (
            <Badge variant="ink" className="gap-1">
              <Sparkles className="h-3 w-3 text-[#D9381E]" />
              {match.matchesSize ? "Your size" : "Style match"}
            </Badge>
          )}
        </div>

        {!isOwner && (
          <motion.button
            type="button"
            onClick={toggleWishlist}
            disabled={toggling}
            whileTap={{ scale: 0.85 }}
            aria-label={wishlisted ? "Remove from wishlist" : "Save to wishlist"}
            className={cn(
              "absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer",
              wishlisted
                ? "border-[#D9381E] bg-[#D9381E] text-white"
                : "border-[#E4DDD1] bg-white/90 text-[#141210] hover:bg-white"
            )}
          >
            <Heart className={cn("h-4 w-4", wishlisted && "fill-current")} />
          </motion.button>
        )}

        {/* Quick view bar */}
        <div
          className={cn(
            "pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between rounded-md bg-[#141210]/80 px-3 py-2 text-[11px] font-medium text-[#FAF7F2] backdrop-blur-sm transition-all duration-300",
            hovered ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
          )}
        >
          <span>Inspect &amp; propose swap</span>
          <ArrowRight className="h-3.5 w-3.5 text-[#F5C7B8]" />
        </div>
      </Link>

      <div className="flex flex-1 flex-col justify-between space-y-3 p-4">
        <div className="space-y-1">
          <div className="flex items-start justify-between gap-2">
            <Link
              href={`/items/${item.id}`}
              className="line-clamp-1 font-medium text-[#141210] transition-colors hover:text-[#D9381E]"
            >
              {item.title}
            </Link>
            <span className="shrink-0 rounded border border-[#E4DDD1] bg-[#FAF7F2] px-2 py-0.5 text-xs font-semibold text-[#141210]">
              {item.size}
            </span>
          </div>

          <p className="text-xs text-[#787168]">
            {getCategoryLabel(item.category)} · {getConditionLabel(item.condition)}
            {item.brand ? ` · ${item.brand}` : ""}
          </p>

          {match && match.reasons.length > 0 && (
            <p className="line-clamp-1 pt-0.5 text-xs text-[#B82C15]">
              {match.reasons[0]}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#F2EDE4] pt-2.5 text-xs text-[#787168]">
          {item.owner ? (
            <Link
              href={`/u/${item.owner.username}`}
              className="truncate font-medium text-[#4E4942] hover:text-[#141210]"
            >
              @{item.owner.username}
            </Link>
          ) : (
            <span>Member listing</span>
          )}

          {(item.city || item.owner?.city) && (
            <span className="inline-flex shrink-0 items-center gap-1">
              <MapPin className="h-3 w-3" />
              {item.city ?? item.owner?.city}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
