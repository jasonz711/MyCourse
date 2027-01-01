import { expect, test } from "@playwright/test";

/**
 * Regression: the header nav hash links used to be bare fragments (#courses /
 * #letter), so clicking them from another page (e.g. /my-courses) produced
 * my-courses/#letter instead of navigating to the homepage section.
 */
test.describe("header hash links", () => {
  test("About from /my-courses lands on the homepage letter section", async ({ page }) => {
    await page.goto("/my-courses");
    await page.getByRole("link", { name: "About" }).click();
    await expect(page).toHaveURL(/\/#letter$/);
    await expect(page.locator("#letter")).toBeInViewport();
  });

  test("Courses from /my-courses lands on the homepage courses section", async ({ page }) => {
    await page.goto("/my-courses");
    await page.getByRole("link", { name: "Courses" }).click();
    await expect(page).toHaveURL(/\/#courses$/);
    await expect(page.locator("#courses")).toBeInViewport();
  });
});