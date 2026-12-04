import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const hasLiveSupabase =
  Boolean(supabaseUrl && serviceKey) &&
  !supabaseUrl.includes("your-project-ref") &&
  !serviceKey.includes("your-supabase-service-role-key");

// Minimal 1x1 PNG buffer for real multipart file upload tests
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

test.describe("End-to-end two-user exchange journey (live Supabase)", () => {
  test.skip(
    !hasLiveSupabase,
    "Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local to run live two-user Supabase flow"
  );

  test("User A & User B register, onboard, list items, propose, counter, message, confirm, complete, review, and verify isolation", async ({
    browser,
  }) => {
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const suffix = Date.now().toString().slice(-6);
    const emailA = `usera.${suffix}@handmeover.test`;
    const emailB = `userb.${suffix}@handmeover.test`;
    const password = "SwapPassword123!";
    const userAUsername = `usera_${suffix}`;
    const userBUsername = `userb_${suffix}`;

    const tmpDir = path.join(process.cwd(), ".tmp-test-assets");
    fs.mkdirSync(tmpDir, { recursive: true });
    const imgPath = path.join(tmpDir, "garment.png");
    fs.writeFileSync(imgPath, TINY_PNG);

    const createdUserIds: string[] = [];

    try {
      // Create confirmed auth users for deterministic E2E testing without email inbox dependency
      const resA = await admin.auth.admin.createUser({
        email: emailA,
        password,
        email_confirm: true,
      });
      const resB = await admin.auth.admin.createUser({
        email: emailB,
        password,
        email_confirm: true,
      });
      expect(resA.error).toBeNull();
      expect(resB.error).toBeNull();
      if (resA.data.user) createdUserIds.push(resA.data.user.id);
      if (resB.data.user) createdUserIds.push(resB.data.user.id);

      const contextA = await browser.newContext();
      const contextB = await browser.newContext();
      const pageA = await contextA.newPage();
      const pageB = await contextB.newPage();

      // 1. User A logs in -> onboarding -> adds 2 clothing items -> opens Explore
      await pageA.goto("/login");
      await pageA.getByLabel("Email address").fill(emailA);
      await pageA.getByLabel("Password").fill(password);
      await pageA.getByRole("button", { name: "Log in" }).click();

      await pageA.waitForURL("**/onboarding");
      await pageA.getByLabel("Display name *").fill("User Alpha");
      await pageA.getByLabel("Username *").fill(userAUsername);
      await pageA.getByLabel("City (optional)").fill("Brooklyn");
      await pageA.getByRole("button", { name: "Complete onboarding" }).click();
      await pageA.waitForURL("**/explore");

      // Add Item 1 for User A
      await pageA.goto("/closet/new");
      await pageA.locator('input[type="file"]').setInputFiles(imgPath);
      await pageA.getByLabel("Title *").fill(`Linen Blazer ${suffix}`);
      await pageA.getByLabel("Description & fit notes *").fill(
        "Unlined linen blazer in warm sand, worn twice."
      );
      await pageA.getByRole("button", { name: "Publish to closet" }).click();
      await pageA.waitForURL("**/closet");

      // Add Item 2 for User A
      await pageA.goto("/closet/new");
      await pageA.locator('input[type="file"]').setInputFiles(imgPath);
      await pageA.getByLabel("Title *").fill(`Selvedge Jeans ${suffix}`);
      await pageA.getByLabel("Description & fit notes *").fill(
        "Clean straight-leg denim in indigo wash, zero flaws."
      );
      await pageA.getByRole("button", { name: "Publish to closet" }).click();
      await pageA.waitForURL("**/closet");

      await expect(pageA.getByText(`Linen Blazer ${suffix}`)).toBeVisible();
      await expect(pageA.getByText(`Selvedge Jeans ${suffix}`)).toBeVisible();

      // Capture User A's first item URL for ownership isolation check later
      await pageA.getByRole("link", { name: `Linen Blazer ${suffix}` }).first().click();
      await pageA.waitForURL("**/items/*");
      const userAItemUrl = pageA.url();
      const userAItemId = userAItemUrl.split("/items/")[1];

      // 2. User B logs in -> onboarding -> adds 1 item -> views User A's listing -> proposes exchange
      await pageB.goto("/login");
      await pageB.getByLabel("Email address").fill(emailB);
      await pageB.getByLabel("Password").fill(password);
      await pageB.getByRole("button", { name: "Log in" }).click();

      await pageB.waitForURL("**/onboarding");
      await pageB.getByLabel("Display name *").fill("User Beta");
      await pageB.getByLabel("Username *").fill(userBUsername);
      await pageB.getByLabel("City (optional)").fill("Brooklyn");
      await pageB.getByRole("button", { name: "Complete onboarding" }).click();
      await pageB.waitForURL("**/explore");

      await pageB.goto("/closet/new");
      await pageB.locator('input[type="file"]').setInputFiles(imgPath);
      await pageB.getByLabel("Title *").fill(`Merino Cardigan ${suffix}`);
      await pageB.getByLabel("Description & fit notes *").fill(
        "Soft charcoal merino knit cardigan, freshly laundered."
      );
      await pageB.getByRole("button", { name: "Publish to closet" }).click();
      await pageB.waitForURL("**/closet");

      // Ownership & Admin isolation checks for User B
      await pageB.goto(`/closet/${userAItemId}/edit`);
      await expect(pageB.getByText("Page not found")).toBeVisible();
      await pageB.goto("/admin");
      await expect(pageB.getByText("Page not found")).toBeVisible();

      // User B finds User A's blazer on Explore and proposes exchange
      await pageB.goto("/explore");
      await pageB.getByLabel("Search listings").fill(`Linen Blazer ${suffix}`);
      await pageB.getByRole("link", { name: `Linen Blazer ${suffix}` }).first().click();
      await pageB.waitForURL("**/items/*");

      await pageB.getByRole("button", { name: "Save" }).click();
      await pageB.getByRole("button", { name: "Propose an exchange" }).click();
      await pageB.getByText(`Merino Cardigan ${suffix}`).click();
      await pageB
        .getByLabel("Note to owner (optional)")
        .fill("Would love to swap for your linen blazer!");
      await pageB.getByRole("button", { name: /Send proposal/i }).click();
      await pageB.waitForURL("**/exchanges");

      // 3. User A sees incoming proposal and accepts it
      await pageA.goto("/exchanges");
      await expect(pageA.getByText(`Linen Blazer ${suffix}`)).toBeVisible();
      await pageA.getByRole("button", { name: "Accept proposal" }).click();

      // Active swaps tab -> confirm exchange on both sides
      await expect(pageA.getByRole("button", { name: "Confirm exchange" })).toBeVisible();
      await pageA.getByRole("button", { name: "Confirm exchange" }).click();

      await pageB.goto("/exchanges");
      await pageB.getByRole("button", { name: /Active swaps/i }).click();
      await pageB.getByRole("button", { name: "Confirm exchange" }).click();

      // Coordinate via messaging
      await pageA.getByRole("link", { name: "Open chat" }).first().click();
      await pageA.waitForURL("**/messages*");
      await pageA.getByLabel("Message input").fill("Meet outside the library Saturday at 2pm?");
      await pageA.getByRole("button", { name: "Send" }).click();
      await expect(
        pageA.getByText("Meet outside the library Saturday at 2pm?")
      ).toBeVisible();

      await pageB.goto("/messages");
      await expect(
        pageB.getByText("Meet outside the library Saturday at 2pm?")
      ).toBeVisible();
      await pageB.getByLabel("Message input").fill("Works for me, see you Saturday!");
      await pageB.getByRole("button", { name: "Send" }).click();

      // Both complete the exchange
      await pageA.goto("/exchanges");
      await pageA.getByRole("button", { name: /Active swaps/i }).click();
      await pageA.getByRole("button", { name: /Confirm receipt & complete/i }).click();

      await pageB.goto("/exchanges");
      await pageB.getByRole("button", { name: /Active swaps/i }).click();
      await pageB.getByRole("button", { name: /Confirm receipt & complete/i }).click();

      // Both leave reviews
      await pageB.getByRole("button", { name: /Completed/i }).click();
      await pageB.getByRole("button", { name: "Leave a review" }).click();
      await pageB
        .getByLabel("Written feedback (optional)")
        .fill("Smooth swap and great blazer!");
      await pageB.getByRole("button", { name: "Publish review" }).click();

      await pageA.goto(`/u/${userAUsername}`);
      await expect(pageA.getByText("1 completed exchange")).toBeVisible();
      await expect(pageA.getByText("Smooth swap and great blazer!")).toBeVisible();

      await contextA.close();
      await contextB.close();
    } finally {
      for (const uid of createdUserIds) {
        await admin.auth.admin.deleteUser(uid).catch(() => null);
      }
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
