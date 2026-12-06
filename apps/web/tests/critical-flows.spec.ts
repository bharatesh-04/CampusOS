import { expect, test } from "@playwright/test";

test("login screen validates required fields", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in to your campus" })).toBeVisible();
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByLabel("Institution code")).toBeVisible();
});

test("dashboard shell and attention feed", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Good morning" })).toBeVisible();
  await expect(page.getByText("Needs review")).toBeVisible();
  await expect(page.getByText("Room utilization")).toBeVisible();
});

test("booking calendar supports slot selection", async ({ page }) => {
  await page.goto("/bookings");
  await expect(page.getByRole("heading", { name: "Room bookings" })).toBeVisible();
  await page.getByRole("button", { name: "Select Mon 08:00" }).click();
  await expect(page.getByRole("button", { name: "Select Mon 08:00" })).toHaveClass(/selected/);
});

test("student table search filters rows", async ({ page }) => {
  await page.goto("/students");
  await expect(page.getByRole("heading", { name: "Students" })).toBeVisible();
  await page.getByPlaceholder("Search students…").fill("Meera");
  await expect(page.getByText("Meera Singh")).toBeVisible();
  await expect(page.getByText("Arjun Mehta")).not.toBeVisible();
});

test("student 360 and timetable screens render", async ({ page }) => {
  await page.goto("/students/1");
  await expect(page.getByRole("heading", { name: "Ananya Rao" })).toBeVisible();
  await page.goto("/timetable");
  await expect(page.getByRole("heading", { name: "Timetable" })).toBeVisible();
  await expect(page.getByText("Operating Systems")).toBeVisible();
});
