import type {
  ClothingCategory,
  ClothingItemWithRelations,
  Profile,
  UserPreferences,
} from "@/types/database";

export interface MatchBreakdown {
  score: number; // 0 - 100
  reasons: string[];
  matchesSize: boolean;
  matchesCategory: boolean;
  matchesStyle: boolean;
  matchesLocation: boolean;
}

export function getUserSizeForCategory(
  prefs: Pick<
    UserPreferences,
    "size_tops" | "size_bottoms" | "size_dresses" | "size_outerwear" | "size_shoes"
  > | null | undefined,
  category: ClothingCategory
): string | null {
  if (!prefs) return null;
  switch (category) {
    case "tops":
      return prefs.size_tops;
    case "bottoms":
      return prefs.size_bottoms;
    case "dresses":
      return prefs.size_dresses;
    case "outerwear":
      return prefs.size_outerwear;
    case "shoes":
      return prefs.size_shoes;
    case "accessories":
      return "One Size";
    default:
      return null;
  }
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function sizesCompatible(userSize: string | null, itemSize: string): boolean {
  if (!userSize) return false;
  const u = normalizeText(userSize);
  const i = normalizeText(itemSize);
  if (!u || !i) return false;
  if (u === i) return true;
  if (i === "one size") return true;
  // Handle dual labels such as "S / 27-28" vs "S" or "EU 39 / US 8.5"
  const uParts = u.split("/").map((p) => p.trim());
  const iParts = i.split("/").map((p) => p.trim());
  return uParts.some((up) => iParts.includes(up));
}

export function scoreItemForUser(
  item: ClothingItemWithRelations,
  viewerProfile: Pick<Profile, "id" | "city" | "region"> | null | undefined,
  viewerPrefs: UserPreferences | null | undefined,
  nowMs = Date.now()
): MatchBreakdown {
  if (item.availability_status !== "available") {
    return {
      score: 0,
      reasons: [],
      matchesSize: false,
      matchesCategory: false,
      matchesStyle: false,
      matchesLocation: false,
    };
  }

  let score = 0;
  const reasons: string[] = [];

  // 1. Size compatibility (max 35 pts)
  const preferredSize = getUserSizeForCategory(viewerPrefs, item.category);
  const matchesSize = sizesCompatible(preferredSize, item.size);
  if (matchesSize && preferredSize) {
    score += 35;
    reasons.push(`Matches your ${item.category} size (${item.size})`);
  }

  // 2. Category compatibility (max 20 pts)
  const prefCats = (viewerPrefs?.preferred_categories ?? []).map((c) => normalizeText(c));
  const matchesCategory = prefCats.includes(normalizeText(item.category));
  if (matchesCategory) {
    score += 20;
    reasons.push(`In your preferred category`);
  }

  // 3. Style preference overlap (max 25 pts)
  const userStyles = new Set(
    (viewerPrefs?.preferred_styles ?? []).map((s) => normalizeText(s)).filter(Boolean)
  );
  const itemStyles = (item.style_tags ?? []).map((s) => normalizeText(s)).filter(Boolean);
  const overlappingStyles = itemStyles.filter((s) => userStyles.has(s));
  const matchesStyle = overlappingStyles.length > 0;
  if (matchesStyle) {
    const stylePoints = Math.min(25, overlappingStyles.length * 12 + 5);
    score += stylePoints;
    reasons.push(`Shares ${overlappingStyles.length === 1 ? "style" : "styles"} you like`);
  }

  // 4. Location proximity (max 15 pts)
  const viewerCity = normalizeText(viewerProfile?.city);
  const viewerRegion = normalizeText(viewerProfile?.region);
  const itemCity = normalizeText(item.city ?? item.owner?.city);
  const itemRegion = normalizeText(item.region ?? item.owner?.region);
  let matchesLocation = false;
  if (viewerCity && itemCity && viewerCity === itemCity) {
    score += 15;
    matchesLocation = true;
    reasons.push(`Located in ${item.city ?? item.owner?.city}`);
  } else if (viewerRegion && itemRegion && viewerRegion === itemRegion) {
    score += 8;
    matchesLocation = true;
    reasons.push(`Same region (${item.region ?? item.owner?.region})`);
  }

  // 5. Listing freshness (max 5 pts)
  const createdMs = new Date(item.created_at).getTime();
  const ageDays = Number.isFinite(createdMs) ? Math.max(0, (nowMs - createdMs) / 86_400_000) : 30;
  if (ageDays <= 3) {
    score += 5;
  } else if (ageDays <= 14) {
    score += 3;
  } else if (ageDays <= 30) {
    score += 1;
  }

  return {
    score: Math.min(100, score),
    reasons,
    matchesSize,
    matchesCategory,
    matchesStyle,
    matchesLocation,
  };
}

export interface RankedItem {
  item: ClothingItemWithRelations;
  match: MatchBreakdown;
}

export function rankItemsForUser(
  items: ClothingItemWithRelations[],
  viewerProfile: Pick<Profile, "id" | "city" | "region"> | null | undefined,
  viewerPrefs: UserPreferences | null | undefined
): RankedItem[] {
  const nowMs = Date.now();
  return items
    .map((item) => ({
      item,
      match: scoreItemForUser(item, viewerProfile, viewerPrefs, nowMs),
    }))
    .sort((a, b) => {
      if (b.match.score !== a.match.score) {
        return b.match.score - a.match.score;
      }
      return new Date(b.item.created_at).getTime() - new Date(a.item.created_at).getTime();
    });
}
