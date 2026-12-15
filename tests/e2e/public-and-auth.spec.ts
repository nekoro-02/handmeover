import { expect, test } from "@playwright/test";

test.describe("Public experience, responsive layout, and route protection", () => {
  test("landing page renders editorial brand, CTAs, and has no horizontal overflow on mobile or desktop", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    await expect(page.getByText("HANDMEOVER").first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Good clothes deserve another story/i })
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /Explore the closet/i }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Join HANDMEOVER/i }).first()).toBeVisible();

    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(desktopOverflow).toBe(false);

    // Mobile viewport check
    await page.setViewportSize({ width: 375, height: 812 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(mobileOverflow).toBe(false);
  });

  test("explore and community legal pages load cleanly", async ({ page }) => {
    await page.goto("/explore");
    await expect(page.getByRole("heading", { name: "Explore the Closet" })).toBeVisible();
    await expect(page.getByLabel("Search listings")).toBeVisible();

    await page.goto("/guidelines");
    await expect(
      page.getByRole("heading", { name: "HANDMEOVER Exchange Guidelines" })
    ).toBeVisible();

    await page.goto("/privacy");
    await expect(page.getByRole("heading", { name: "Privacy Policy" })).toBeVisible();

    await page.goto("/terms");
    await expect(page.getByRole("heading", { name: "Terms of Community" })).toBeVisible();
  });

  test("protected routes redirect unauthenticated users to login", async ({ page }) => {
    const protectedPaths = [
      "/dashboard",
      "/closet",
      "/closet/new",
      "/exchanges",
      "/messages",
      "/notifications",
      "/wishlist",
      "/settings",
      "/onboarding",
      "/admin",
    ];

    for (const path of protectedPaths) {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path)}`));
    }
  });

  test("signup and login forms offer Google OAuth and surface validation messages", async ({
    page,
  }) => {
    await page.goto("/login");
    await expect(
      page.getByRole("button", { name: /Continue with Google/i })
    ).toBeVisible();

    await page.goto("/signup");
    await expect(
      page.getByRole("button", { name: /Sign up with Google/i })
    ).toBeVisible();

    await page.getByLabel("Email address").fill("invalid-email");
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page.getByLabel("Confirm password").fill("mismatch");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByText("Enter a valid email address")).toBeVisible();
    await expect(page.getByText("Password must be at least 8 characters")).toBeVisible();
    await expect(page.getByText("Passwords do not match")).toBeVisible();
  });

  test("admin moderation API rejects unauthenticated requests", async ({ request }) => {
    const res = await request.post("/api/admin/moderate", {
      data: {
        action: "remove_listing",
        itemId: "11111111-1111-4111-8111-111111111111",
      },
    });
    expect([401, 503]).toContain(res.status());
  });

  test("health endpoint and interactive FAQ accordion work", async ({ page, request }) => {
    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    const body = await healthRes.json();
    expect(body).toHaveProperty("configured");

    await page.goto("/", { waitUntil: "networkidle" });

    // Interactive Lookbook Preview switcher
    const minimalLookBtn = page.getByRole("button", { name: "02 / Minimalist" });
    await minimalLookBtn.click();
    await expect(
      page.getByText("Unlined sand linen tailoring & pleated wool trousers")
    ).toBeVisible();

    // Interactive 4-stage Swap Stepper
    const step4Btn = page.getByRole("button", { name: /04.*Dual confirmation/i });
    await step4Btn.scrollIntoViewIfNeeded();
    await step4Btn.click();
    await expect(
      page.getByRole("heading", { name: "Completed only when both confirm" })
    ).toBeVisible();

    const faqBtn = page.getByRole("button", {
      name: /How do I know a garment will match my size/i,
    });
    await faqBtn.scrollIntoViewIfNeeded();
    await faqBtn.click();
    await expect(faqBtn).toHaveAttribute("aria-expanded", "true");
    await expect(
      page.getByText(/During onboarding or in settings, you set category-specific sizes/i)
    ).toBeVisible();
  });
});
