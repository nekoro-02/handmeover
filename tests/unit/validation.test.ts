import { describe, expect, it } from "vitest";
import {
  clothingItemSchema,
  counterProposalSchema,
  onboardingSchema,
  proposalCreateSchema,
  reportSchema,
  reviewSchema,
  signUpSchema,
  validateImageFile,
  validateItemImageCount,
} from "@/lib/validation";

describe("Authentication and Onboarding validation", () => {
  it("validates matching passwords and valid email on sign up", () => {
    const good = signUpSchema.safeParse({
      email: "maya@example.com",
      password: "password123",
      confirmPassword: "password123",
    });
    expect(good.success).toBe(true);

    const mismatch = signUpSchema.safeParse({
      email: "maya@example.com",
      password: "password123",
      confirmPassword: "password456",
    });
    expect(mismatch.success).toBe(false);
  });

  it("enforces lowercase alphanumeric/underscore usernames on onboarding", () => {
    const valid = onboardingSchema.safeParse({
      display_name: "Maya Lin",
      username: "maya_lin",
      city: "Brooklyn",
    });
    expect(valid.success).toBe(true);

    const invalidChars = onboardingSchema.safeParse({
      display_name: "Maya Lin",
      username: "maya lin!",
    });
    expect(invalidChars.success).toBe(false);
  });
});

describe("Clothing Listing and Image upload validation", () => {
  it("validates listing fields and rejects short descriptions", () => {
    const ok = clothingItemSchema.safeParse({
      title: "Linen Overshirt",
      description: "Heavyweight Belgian linen overshirt, worn twice, relaxed fit.",
      category: "tops",
      size: "M",
      condition: "like_new",
      style_tags: ["Minimalist", "Workwear"],
    });
    expect(ok.success).toBe(true);

    const badDesc = clothingItemSchema.safeParse({
      title: "Linen Overshirt",
      description: "Too short",
      category: "tops",
      size: "M",
      condition: "like_new",
    });
    expect(badDesc.success).toBe(false);
  });

  it("enforces MIME type, file size, and count limits for uploaded images", () => {
    expect(
      validateImageFile({ size: 500_000, type: "image/jpeg", name: "coat.jpg" }, "item").valid
    ).toBe(true);

    const badMime = validateImageFile(
      { size: 500_000, type: "application/pdf", name: "doc.pdf" },
      "item"
    );
    expect(badMime.valid).toBe(false);

    const tooLargeItem = validateImageFile(
      { size: 6 * 1024 * 1024, type: "image/png", name: "big.png" },
      "item"
    );
    expect(tooLargeItem.valid).toBe(false);

    const tooLargeAvatar = validateImageFile(
      { size: 3 * 1024 * 1024, type: "image/webp", name: "avatar.webp" },
      "avatar"
    );
    expect(tooLargeAvatar.valid).toBe(false);

    expect(validateItemImageCount(0, 1)).toBe(true);
    expect(validateItemImageCount(3, 2)).toBe(true);
    expect(validateItemImageCount(4, 2)).toBe(false);
    expect(validateItemImageCount(0, 0)).toBe(false);
  });
});

describe("Exchange, Review, and Report validation", () => {
  const uuid1 = "11111111-1111-4111-8111-111111111111";
  const uuid2 = "22222222-2222-4222-8222-222222222222";
  const uuid3 = "33333333-3333-4333-8333-333333333333";

  it("requires at least one offered item on proposal creation", () => {
    expect(
      proposalCreateSchema.safeParse({ targetItemId: uuid1, offeredItemIds: [] }).success
    ).toBe(false);
    expect(
      proposalCreateSchema.safeParse({ targetItemId: uuid1, offeredItemIds: [uuid2] }).success
    ).toBe(true);
  });

  it("requires items on both sides of a counter-proposal", () => {
    expect(
      counterProposalSchema.safeParse({
        proposalId: uuid1,
        offeredItemIds: [uuid2],
        requestedItemIds: [uuid3],
      }).success
    ).toBe(true);
    expect(
      counterProposalSchema.safeParse({
        proposalId: uuid1,
        offeredItemIds: [],
        requestedItemIds: [uuid3],
      }).success
    ).toBe(false);
  });

  it("validates review rating bounds 1..5 and report target", () => {
    expect(
      reviewSchema.safeParse({ exchangeId: uuid1, revieweeId: uuid2, rating: 5 }).success
    ).toBe(true);
    expect(
      reviewSchema.safeParse({ exchangeId: uuid1, revieweeId: uuid2, rating: 6 }).success
    ).toBe(false);
    expect(
      reportSchema.safeParse({
        targetType: "listing",
        targetItemId: uuid1,
        reason: "Misleading condition or photos",
      }).success
    ).toBe(true);
  });
});
