import { describe, expect, it } from "vitest";
import { rankItemsForUser, scoreItemForUser } from "@/lib/matching";
import type { ClothingItemWithRelations, Profile, UserPreferences } from "@/types/database";

const viewerProfile: Pick<Profile, "id" | "city" | "region"> = {
  id: "user-viewer",
  city: "Brooklyn",
  region: "NY",
};

const viewerPrefs: UserPreferences = {
  user_id: "user-viewer",
  size_tops: "M",
  size_bottoms: "M / 29-30",
  size_dresses: "M",
  size_outerwear: "M",
  size_shoes: "EU 40 / US 9",
  preferred_categories: ["tops", "outerwear"],
  preferred_styles: ["Minimalist", "Workwear"],
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

function makeItem(overrides: Partial<ClothingItemWithRelations>): ClothingItemWithRelations {
  return {
    id: "item-1",
    owner_id: "user-other",
    title: "Test Garment",
    description: "Clean garment in great condition",
    category: "tops",
    size: "M",
    condition: "like_new",
    brand: null,
    style_tags: [],
    city: "Austin",
    region: "TX",
    availability_status: "available",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    images: [],
    ...overrides,
  };
}

describe("Matching and relevance scoring engine", () => {
  it("awards high score when size, category, style, and city all align", () => {
    const perfect = makeItem({
      category: "outerwear",
      size: "M",
      style_tags: ["Minimalist", "Workwear"],
      city: "Brooklyn",
      region: "NY",
    });

    const result = scoreItemForUser(perfect, viewerProfile, viewerPrefs);
    expect(result.matchesSize).toBe(true);
    expect(result.matchesCategory).toBe(true);
    expect(result.matchesStyle).toBe(true);
    expect(result.matchesLocation).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(90);
    expect(result.reasons.length).toBeGreaterThanOrEqual(3);
  });

  it("does not fabricate match reasons when viewer preferences are empty", () => {
    const item = makeItem({ style_tags: ["Minimalist"], city: "Brooklyn" });
    const result = scoreItemForUser(item, { id: "u1", city: null, region: null }, null);
    expect(result.matchesSize).toBe(false);
    expect(result.matchesCategory).toBe(false);
    expect(result.matchesStyle).toBe(false);
    expect(result.reasons).toEqual([]);
  });

  it("gives 0 score to non-available items and ranks stronger matches first", () => {
    const strong = makeItem({
      id: "strong",
      category: "tops",
      size: "M",
      style_tags: ["Minimalist"],
      city: "Brooklyn",
    });
    const weak = makeItem({
      id: "weak",
      category: "shoes",
      size: "EU 44 / US 11",
      style_tags: ["Y2K"],
      city: "Seattle",
    });
    const reserved = makeItem({
      id: "reserved",
      availability_status: "reserved",
      category: "tops",
      size: "M",
      style_tags: ["Minimalist"],
      city: "Brooklyn",
    });

    const ranked = rankItemsForUser([weak, reserved, strong], viewerProfile, viewerPrefs);
    expect(ranked.map((r) => r.item.id)).toEqual(["strong", "weak", "reserved"]);
    expect(ranked[2].match.score).toBe(0);
  });
});
