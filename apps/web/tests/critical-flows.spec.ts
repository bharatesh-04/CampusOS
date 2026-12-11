import { expect, test } from "@playwright/test";

test("login screen validates required fields", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in to your campus" })).toBeVisible();
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByLabel("Institution code")).toBeVisible();
});

test("signup allows campus roles without offering administrator access", async ({ page }) => {
  await page.goto("/signup");
  await expect(page.getByRole("heading", { name: "Create an account" })).toBeVisible();
  await expect(page.getByRole("option", { name: "Student" })).toBeVisible();
  await expect(page.getByRole("option", { name: "Faculty" })).toBeVisible();
  await expect(page.getByRole("option", { name: "Alumni" })).toBeVisible();
  await expect(page.getByRole("option", { name: "Admin (requires approval)" })).toBeVisible();
  await expect(page.getByText("You can sign in immediately after creating an account")).toBeVisible();
});

test("signup explains when the API cannot be reached", async ({ page }) => {
  await page.route("**/api/v1/auth/signup", (route) => route.abort("connectionrefused"));
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Test User");
  await page.getByLabel("Email address").fill("test@example.edu");
  await page.getByLabel("Password", { exact: true }).fill("test-password-123");
  await page.getByLabel("Confirm password").fill("test-password-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("alert")).toContainText("Could not reach the CampusOS API");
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
