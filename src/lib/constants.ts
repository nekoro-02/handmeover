import type {
  AvailabilityStatus,
  ClothingCategory,
  ClothingCondition,
} from "@/types/database";

export const CLOTHING_CATEGORIES: { value: ClothingCategory; label: string; description: string }[] = [
  { value: "tops", label: "Tops", description: "Shirts, knitwear, tees, blouses" },
  { value: "bottoms", label: "Bottoms", description: "Denim, tailored trousers, skirts" },
  { value: "dresses", label: "Dresses", description: "Day dresses, slip dresses, jumpsuits" },
  { value: "outerwear", label: "Outerwear", description: "Coats, blazers, trenches, jackets" },
  { value: "shoes", label: "Shoes", description: "Boots, loafers, sneakers, heels" },
  { value: "accessories", label: "Accessories", description: "Bags, scarves, belts, hats" },
];

export const CLOTHING_CONDITIONS: {
  value: ClothingCondition;
  label: string;
  description: string;
}[] = [
  { value: "new_with_tags", label: "New with tags", description: "Unworn, original tags attached" },
  { value: "like_new", label: "Like new", description: "Worn once or twice, zero visible flaws" },
  { value: "gently_worn", label: "Gently worn", description: "Clean, well cared for, light signs of wear" },
  { value: "well_loved", label: "Well loved", description: "Softened with wear, minor noted character" },
  { value: "vintage_worn", label: "Vintage patina", description: "Authentic vintage age and character" },
];

export const STYLE_TAGS = [
  "Minimalist",
  "Tailored",
  "Vintage",
  "Workwear",
  "Streetwear",
  "Bohemian",
  "Preppy",
  "Avant-Garde",
  "Coastal",
  "Y2K",
  "Monochrome",
  "Artisanal",
] as const;

export const SIZES_BY_CATEGORY: Record<ClothingCategory, string[]> = {
  tops: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "One Size"],
  bottoms: [
    "XXS / 24",
    "XS / 25-26",
    "S / 27-28",
    "M / 29-30",
    "L / 31-32",
    "XL / 33-34",
    "XXL / 36+",
    "One Size",
  ],
  dresses: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "One Size"],
  outerwear: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "One Size"],
  shoes: [
    "EU 36 / US 5.5",
    "EU 37 / US 6.5",
    "EU 38 / US 7.5",
    "EU 39 / US 8.5",
    "EU 40 / US 9",
    "EU 41 / US 9.5",
    "EU 42 / US 10",
    "EU 43 / US 10.5",
    "EU 44 / US 11",
    "EU 45 / US 12",
  ],
  accessories: ["One Size", "S/M", "M/L"],
};

export const AVAILABILITY_LABELS: Record<
  AvailabilityStatus,
  { label: string; tone: "available" | "reserved" | "muted" }
> = {
  available: { label: "Available to swap", tone: "available" },
  reserved: { label: "Reserved in exchange", tone: "reserved" },
  exchanged: { label: "Exchanged", tone: "muted" },
  unavailable: { label: "Paused by owner", tone: "muted" },
  removed: { label: "Removed", tone: "muted" },
};

export const REPORT_REASONS = [
  "Misleading condition or photos",
  "Counterfeit or prohibited item",
  "Selling / requesting money (barter only)",
  "Harassment or unsafe behaviour",
  "Spam or duplicate listing",
  "Other",
] as const;

export const MAX_ITEM_IMAGES = 5;
export const MAX_ITEM_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export function getCategoryLabel(category: string): string {
  return CLOTHING_CATEGORIES.find((c) => c.value === category)?.label ?? category;
}

export function getConditionLabel(condition: string): string {
  return CLOTHING_CONDITIONS.find((c) => c.value === condition)?.label ?? condition;
}
