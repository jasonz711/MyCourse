import { expect, test } from "@playwright/test";

test.describe("storefront homepage", () => {
  test("guest can browse the whole storefront", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      // The header probes /api/v1/me on mount; with no API running in E2E the
      // browser logs a network-level resource error — expected, not an app bug.
      const isNetworkNoise = /Failed to load resource/i.test(msg.text());
      if (msg.type() === "error" && !isNetworkNoise) consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(String(err)));

    await page.goto("/");

    await expect(page.locator("h1")).toHaveText(/I closed the books by hand for a decade\./);
    await expect(page.getByRole("link", { name: "See what I teach" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "What I teach" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Things people ask me" })).toBeVisible();
    await expect(page.getByText(/Questions\? Email me/)).toBeVisible();

    // API is not running yet: the course table must fall back to placeholders.
    await expect(page.locator("table tbody tr")).toHaveCount(3);
    await expect(page.locator("table tbody tr").first()).toContainText("AI for the Month-End Close");

    expect(consoleErrors, `unexpected console errors: ${consoleErrors.join("; ")}`).toEqual([]);
  });

  test("FAQ accordion opens and closes", async ({ page }) => {
    await page.goto("/");
    const firstItem = page.locator("details").first();
    const answer = firstItem.locator("p");

    await expect(answer).toBeHidden();
    await firstItem.locator("summary").click();
    await expect(answer).toBeVisible();
    await expect(answer).toContainText(/VLOOKUP/);
    await firstItem.locator("summary").click();
    await expect(answer).toBeHidden();
  });

  test("/zh/ sets the locale cookie and still renders", async ({ page }) => {
    await page.goto("/zh/");
    const cookies = await page.context().cookies("http://localhost:3000");
    expect(cookies.find((c) => c.name === "locale")?.value).toBe("zh");
    await expect(page.locator("h1")).toHaveText(/I closed the books by hand for a decade\./);
  });
});