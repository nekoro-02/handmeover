import { z } from "zod";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_AVATAR_BYTES,
  MAX_ITEM_IMAGE_BYTES,
  MAX_ITEM_IMAGES,
} from "./constants";

export const signUpSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, "Display name must be at least 2 characters")
      .max(60, "Display name must be 60 characters or fewer")
      .optional()
      .or(z.literal("")),
    email: z.string().trim().email("Enter a valid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(72, "Password is too long"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

export const resetPasswordRequestSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const updatePasswordSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters").max(72),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const usernameRegex = /^[a-z0-9_]{3,30}$/;

export const onboardingSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters")
    .max(60, "Display name must be 60 characters or fewer"),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(usernameRegex, "Username must be 3–30 lowercase letters, numbers, or underscores"),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  region: z.string().trim().max(80).optional().or(z.literal("")),
  country: z.string().trim().max(80).optional().or(z.literal("")),
  bio: z.string().trim().max(400, "Bio must be 400 characters or fewer").optional().or(z.literal("")),
  size_tops: z.string().trim().max(30).optional().or(z.literal("")),
  size_bottoms: z.string().trim().max(30).optional().or(z.literal("")),
  size_dresses: z.string().trim().max(30).optional().or(z.literal("")),
  size_outerwear: z.string().trim().max(30).optional().or(z.literal("")),
  size_shoes: z.string().trim().max(30).optional().or(z.literal("")),
  preferred_categories: z.array(z.string()).max(6).default([]),
  preferred_styles: z.array(z.string()).max(12).default([]),
});

export const clothingItemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Give your piece a concise title (at least 2 characters)")
    .max(100, "Title must be 100 characters or fewer"),
  description: z
    .string()
    .trim()
    .min(10, "Describe fabric, fit, and any wear in at least 10 characters")
    .max(2000, "Description must be 2000 characters or fewer"),
  category: z.enum(["tops", "bottoms", "dresses", "outerwear", "shoes", "accessories"]),
  size: z.string().trim().min(1, "Select or enter a size").max(40),
  condition: z.enum([
    "new_with_tags",
    "like_new",
    "gently_worn",
    "well_loved",
    "vintage_worn",
  ]),
  brand: z.string().trim().max(60).optional().or(z.literal("")),
  style_tags: z.array(z.string().trim().max(30)).max(6).default([]),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  region: z.string().trim().max(80).optional().or(z.literal("")),
  availability_status: z.enum(["available", "unavailable"]).default("available"),
});

export const proposalCreateSchema = z.object({
  targetItemId: z.string().uuid("Invalid listing ID"),
  offeredItemIds: z
    .array(z.string().uuid("Invalid offered item ID"))
    .min(1, "Choose at least one item from your closet to offer")
    .max(6, "You can offer up to 6 items in a single proposal"),
  message: z.string().trim().max(800, "Note must be 800 characters or fewer").optional(),
});

export const counterProposalSchema = z.object({
  proposalId: z.string().uuid("Invalid proposal ID"),
  offeredItemIds: z.array(z.string().uuid()).min(1, "Keep at least one offered item").max(6),
  requestedItemIds: z.array(z.string().uuid()).min(1, "Keep at least one requested item").max(6),
  counterMessage: z.string().trim().max(800).optional(),
});

export const handoverNotesSchema = z.object({
  handoverNotes: z
    .string()
    .trim()
    .max(1000, "Handover notes must be 1000 characters or fewer")
    .optional(),
});

export const messageSchema = z.object({
  conversationId: z.string().uuid(),
  body: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(2000, "Message must be 2000 characters or fewer"),
});

export const reviewSchema = z.object({
  exchangeId: z.string().uuid(),
  revieweeId: z.string().uuid(),
  rating: z.number().int().min(1, "Select a rating").max(5),
  comment: z.string().trim().max(1000, "Review must be 1000 characters or fewer").optional(),
});

export const reportSchema = z.object({
  targetType: z.enum(["listing", "user", "message"]),
  targetItemId: z.string().uuid().optional(),
  targetUserId: z.string().uuid().optional(),
  reason: z.string().trim().min(3, "Select a reason").max(120),
  details: z.string().trim().max(1000).optional(),
});

export function validateImageFile(
  file: { size: number; type: string; name?: string },
  kind: "item" | "avatar" = "item"
): { valid: true } | { valid: false; error: string } {
  const maxBytes = kind === "avatar" ? MAX_AVATAR_BYTES : MAX_ITEM_IMAGE_BYTES;
  const maxMb = Math.round(maxBytes / (1024 * 1024));

  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: `${file.name ?? "File"} must be a JPEG, PNG, or WebP image.`,
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: `${file.name ?? "File"} appears to be empty.` };
  }
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `${file.name ?? "File"} exceeds the ${maxMb}MB upload limit.`,
    };
  }
  return { valid: true };
}

export function validateItemImageCount(existingCount: number, newCount: number): boolean {
  return existingCount + newCount >= 1 && existingCount + newCount <= MAX_ITEM_IMAGES;
}
