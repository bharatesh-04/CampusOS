import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const routes = [
  "/login",
  "/signup",
  "/dashboard",
  "/bookings",
  "/students",
  "/students/1",
  "/timetable",
  "/facilities",
  "/map",
  "/library",
  "/people",
  "/bus",
  "/admin",
];

for (const route of routes) {
  test(`WCAG AA scan: ${route}`, async ({ page }) => {
    await page.goto(route);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}
