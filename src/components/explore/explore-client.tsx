"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Filter, Search, Sparkles, X } from "lucide-react";
import {
  CLOTHING_CATEGORIES,
  CLOTHING_CONDITIONS,
  STYLE_TAGS,
} from "@/lib/constants";
import { rankItemsForUser } from "@/lib/matching";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ClothingCard } from "@/components/listings/clothing-card";
import type {
  ClothingItemWithRelations,
  Profile,
  UserPreferences,
} from "@/types/database";

type SortMode = "recommended" | "newest" | "size_match" | "style_match" | "near_you";

interface ExploreClientProps {
  items: ClothingItemWithRelations[];
  viewerProfile: Profile | null;
  viewerPreferences: UserPreferences | null;
  wishlistedIds: string[];
  initialCategory?: string;
}

export function ExploreClient({
  items,
  viewerProfile,
  viewerPreferences,
  wishlistedIds,
  initialCategory = "",
}: ExploreClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [category, setCategory] = useState(initialCategory || (searchParams.get("category") ?? ""));
  const [size, setSize] = useState(searchParams.get("size") ?? "");
  const [condition, setCondition] = useState(searchParams.get("condition") ?? "");
  const [style, setStyle] = useState(searchParams.get("style") ?? "");
  const [locationFilter, setLocationFilter] = useState(searchParams.get("location") ?? "");
  const [sortMode, setSortMode] = useState<SortMode>(
    viewerProfile ? "recommended" : "newest"
  );
  const [showFilters, setShowFilters] = useState(false);

  const wishSet = useMemo(() => new Set(wishlistedIds), [wishlistedIds]);

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => set.add(i.size));
    return Array.from(set).sort();
  }, [items]);

  const rankedItems = useMemo(() => {
    const ranked = rankItemsForUser(items, viewerProfile, viewerPreferences);

    const q = query.trim().toLowerCase();
    const loc = locationFilter.trim().toLowerCase();

    const filtered = ranked.filter(({ item, match }) => {
      if (viewerProfile && item.owner_id === viewerProfile.id) {
        // Keep other people's items in discovery
        return false;
      }
      if (category && item.category !== category) return false;
      if (size && item.size.toLowerCase() !== size.toLowerCase()) return false;
      if (condition && item.condition !== condition) return false;
      if (
        style &&
        !item.style_tags.some((t) => t.toLowerCase() === style.toLowerCase())
      ) {
        return false;
      }
      if (loc) {
        const itemCity = (item.city ?? item.owner?.city ?? "").toLowerCase();
        const itemRegion = (item.region ?? item.owner?.region ?? "").toLowerCase();
        if (!itemCity.includes(loc) && !itemRegion.includes(loc)) return false;
      }
      if (q) {
        const hay = `${item.title} ${item.description} ${item.brand ?? ""} ${item.style_tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (sortMode === "size_match" && !match.matchesSize) return false;
      if (sortMode === "style_match" && !match.matchesStyle) return false;
      if (sortMode === "near_you" && !match.matchesLocation) return false;

      return true;
    });

    if (sortMode === "newest") {
      return [...filtered].sort(
        (a, b) =>
          new Date(b.item.created_at).getTime() - new Date(a.item.created_at).getTime()
      );
    }

    return filtered;
  }, [
    items,
    viewerProfile,
    viewerPreferences,
    query,
    category,
    size,
    condition,
    style,
    locationFilter,
    sortMode,
  ]);

  const hasActiveFilters = Boolean(
    query || category || size || condition || style || locationFilter
  );

  function clearFilters() {
    setQuery("");
    setCategory("");
    setSize("");
    setCondition("");
    setStyle("");
    setLocationFilter("");
    setSortMode(viewerProfile ? "recommended" : "newest");
    router.replace("/explore");
  }

  return (
    <div className="space-y-6">
      {/* Search + Sort toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-xl">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#787168]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by garment name, fabric, brand, or vibe..."
            className="pl-10"
            aria-label="Search listings"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => setShowFilters((v) => !v)}
            className={cn(showFilters && "bg-[#F2EDE4]")}
          >
            <Filter className="h-3.5 w-3.5" />
            Filters
          </Button>

          <select
            aria-label="Sort discovery feed"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="h-10 rounded-md border border-[#CFC5B4] bg-white px-3 py-2 text-xs font-medium leading-none text-[#141210]"
          >
            {viewerProfile && <option value="recommended">Recommended for you</option>}
            <option value="newest">Recently added</option>
            {viewerProfile && <option value="size_match">Matches your size</option>}
            {viewerProfile && <option value="style_match">Similar to your style</option>}
            {viewerProfile && <option value="near_you">Near you</option>}
          </select>

          {hasActiveFilters && (
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Category quick pills with shared layoutId indicator */}
      <div className="flex flex-wrap gap-2">
        {[
          { value: "", label: "All pieces" },
          ...CLOTHING_CATEGORIES.map((c) => ({ value: c.value, label: c.label })),
        ].map((pill) => {
          const active = category === pill.value;
          return (
            <button
              key={pill.value || "all"}
              type="button"
              onClick={() =>
                setCategory(pill.value === "" ? "" : category === pill.value ? "" : pill.value)
              }
              className={cn(
                "relative rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                active
                  ? "border-[#141210] text-[#FAF7F2]"
                  : "border-[#CFC5B4] bg-white text-[#4E4942] hover:border-[#141210]"
              )}
            >
              {active && (
                <motion.span
                  layoutId="explore-category-pill"
                  transition={{ type: "spring", stiffness: 360, damping: 30 }}
                  className={cn(
                    "absolute inset-0 rounded-full",
                    pill.value === "" ? "bg-[#141210]" : "bg-[#D9381E]"
                  )}
                />
              )}
              <span className="relative z-10">{pill.label}</span>
            </button>
          );
        })}
      </div>

      {/* Expandable filters */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-[#E4DDD1] bg-white p-5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <label htmlFor="filter-size" className="text-xs font-semibold text-[#4E4942]">
                  Size
                </label>
                <select
                  id="filter-size"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#CFC5B4] bg-white px-3 text-sm"
                >
                  <option value="">Any size</option>
                  {availableSizes.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="filter-condition"
                  className="text-xs font-semibold text-[#4E4942]"
                >
                  Condition
                </label>
                <select
                  id="filter-condition"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#CFC5B4] bg-white px-3 text-sm"
                >
                  <option value="">Any condition</option>
                  {CLOTHING_CONDITIONS.map((cond) => (
                    <option key={cond.value} value={cond.value}>
                      {cond.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="filter-style" className="text-xs font-semibold text-[#4E4942]">
                  Style
                </label>
                <select
                  id="filter-style"
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#CFC5B4] bg-white px-3 text-sm"
                >
                  <option value="">Any style</option>
                  {STYLE_TAGS.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="filter-location"
                  className="text-xs font-semibold text-[#4E4942]"
                >
                  City or region
                </label>
                <Input
                  id="filter-location"
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                  placeholder="e.g. Brooklyn"
                  className="h-9"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Personalization transparency banner */}
      {viewerProfile &&
        !viewerPreferences?.size_tops &&
        !viewerPreferences?.size_bottoms &&
        (viewerPreferences?.preferred_styles?.length ?? 0) === 0 && (
          <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#E4DDD1] bg-[#F2EDE4]/70 px-5 py-3.5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5 text-xs text-[#4E4942]">
              <Sparkles className="h-4 w-4 shrink-0 text-[#D9381E]" />
              <span>
                Add your garment sizes and style tags in settings to unlock tailored
                fit & style ranking.
              </span>
            </div>
            <Button asChild variant="outline" size="sm">
              <a href="/settings">Set sizes</a>
            </Button>
          </div>
        )}

      {/* Results count */}
      <p className="text-xs font-medium uppercase tracking-wider text-[#787168]">
        {rankedItems.length} {rankedItems.length === 1 ? "garment" : "garments"} available
      </p>

      {/* Grid or Empty State */}
      {rankedItems.length === 0 ? (
        <div className="rounded-lg border border-[#E4DDD1] bg-white p-12 text-center space-y-3">
          <h2 className="font-editorial text-2xl text-[#141210]">
            No matching pieces found
          </h2>
          <p className="mx-auto max-w-md text-sm text-[#4E4942]">
            {hasActiveFilters || sortMode !== "newest"
              ? "Try broadening your search, clearing a filter, or switching back to all recently added listings."
              : "No garments from other members are currently available. Check back soon or invite friends to list."}
          </p>
          {(hasActiveFilters || sortMode !== "newest") && (
            <Button type="button" variant="outline" onClick={clearFilters}>
              Reset filters
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {rankedItems.map(({ item, match }) => (
            <ClothingCard
              key={item.id}
              item={item}
              viewerId={viewerProfile?.id}
              match={viewerProfile ? match : undefined}
              initialWishlisted={wishSet.has(item.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
