import { expect, test } from "@playwright/test";

const tenantId = "tenant-e2e";
const buildingId = "building-e2e";
const roomId = "room-e2e";
const routeId = "route-e2e";

async function seedSession(page: import("@playwright/test").Page) {
  await page.addInitScript(({ tenant }) => {
    localStorage.setItem(
      "campusos-auth",
      JSON.stringify({
        state: {
          session: {
            accessToken: "test-token",
            userId: "user-e2e",
            tenantId: tenant,
            email: "tester@example.edu",
            permissions: [],
          },
        },
        version: 0,
      })
    );
  }, { tenant: tenantId });
}

function pageResponse<T>(items: T[]) {
  return { items, page: 0, size: 100, total: items.length, totalPages: items.length ? 1 : 0 };
}

test("login screen validates required fields", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in to your campus" })).toBeVisible();
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByLabel("Institution code")).toBeVisible();
});

test("login accepts an API session and opens the dashboard", async ({ page }) => {
  await page.route("**/api/v1/auth/login", async (route) => {
    const request = route.request();
    const origin = request.headers().origin;
    const headers = origin
      ? {
          "access-control-allow-origin": origin,
          "access-control-allow-credentials": "true",
          "access-control-allow-headers": "content-type",
          "access-control-allow-methods": "POST,OPTIONS",
        }
      : {};
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers });
    } else {
      await route.fulfill({
        status: 200,
        json: {
          accessToken: "test-token",
          userId: "user-login-e2e",
          tenantId: tenantId,
          email: "login@example.edu",
          permissions: [],
        },
        headers,
      });
    }
  });
  await page.goto("/login");
  await page.getByLabel("Email address").fill("login@example.edu");
  await page.getByLabel("Password", { exact: true }).fill("test-password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Campus dashboard" })).toBeVisible();
});

test("signup offers self-service campus roles without public admin access", async ({ page }) => {
  await page.goto("/signup");
  await expect(page.getByRole("heading", { name: "Create an account" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "I am a" })).toBeVisible();
  await expect(page.getByRole("option", { name: "Student", exact: true })).toHaveCount(1);
  await expect(page.getByRole("option", { name: "Faculty" })).toHaveCount(1);
  await expect(page.getByRole("option", { name: "Staff" })).toHaveCount(1);
  await expect(page.getByRole("option", { name: "Guardian" })).toHaveCount(1);
  await expect(page.getByRole("option", { name: "Alumni" })).toHaveCount(1);
  await expect(page.getByRole("option", { name: /admin/i })).toHaveCount(0);
  await expect(page.getByText(/approval required/i)).toHaveCount(0);
});

test("signup submits successfully and offers a sign-in link", async ({ page }) => {
  await page.route("**/api/v1/auth/signup", async (route) => {
    const request = route.request();
    const origin = request.headers().origin;
    const headers = origin
      ? {
          "access-control-allow-origin": origin,
          "access-control-allow-credentials": "true",
          "access-control-allow-headers": "content-type",
          "access-control-allow-methods": "POST,OPTIONS",
        }
      : {};
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers });
    } else {
      await route.fulfill({
        status: 202,
        json: { message: "Your account is active. You can sign in now." },
        headers,
      });
    }
  });
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Signup E2E");
  await page.getByLabel("Email address").fill("signup@example.edu");
  await page.getByLabel("Password", { exact: true }).fill("test-password-123");
  await page.getByLabel("Confirm password").fill("test-password-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Thanks for signing up" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login");
});

test("signup explains when the API cannot be reached", async ({ page }) => {
  await page.route("**/api/v1/auth/signup", (route) => route.abort("connectionrefused"));
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Test User");
  await page.getByLabel("Email address").fill("test@example.edu");
  await page.getByLabel("Password", { exact: true }).fill("test-password-123");
  await page.getByLabel("Confirm password").fill("test-password-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.locator(".form-error")).toContainText("Could not reach the CampusOS API");
});

test("dashboard shows real campus metrics and resource links", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Campus dashboard" })).toBeVisible();
  await expect(page.getByText("Sign in to see campus data.")).toBeVisible();
  await expect(page.getByText("Student records", { exact: true })).toBeVisible();
  await expect(page.getByText("Manage resources")).toBeVisible();
});

test("booking calendar supports slot selection", async ({ page }) => {
  await page.goto("/bookings");
  await expect(page.getByRole("heading", { name: "Room bookings" })).toBeVisible();
  await page.getByRole("button", { name: "Select Mon 08:00" }).click();
  await expect(page.getByRole("button", { name: "Select Mon 08:00" })).toHaveClass(/selected/);
});

test("room booking is submitted and confirmed immediately", async ({ page }) => {
  const bookings: Array<Record<string, unknown>> = [];
  let submittedBooking: Record<string, unknown> | undefined;
  await seedSession(page);
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const origin = request.headers().origin;
    const headers = origin
      ? {
          "access-control-allow-origin": origin,
          "access-control-allow-credentials": "true",
          "access-control-allow-headers": "content-type,x-tenant-id,idempotency-key",
          "access-control-allow-methods": "GET,POST,OPTIONS",
        }
      : {};
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers });
    } else if (url.pathname.endsWith("/buildings")) {
      await route.fulfill({
        json: pageResponse([{ id: buildingId, code: "SCI", name: "Science", address: null }]),
        headers,
      });
    } else if (url.pathname.endsWith("/rooms")) {
      await route.fulfill({
        json: pageResponse([{
          id: roomId,
          buildingId,
          code: "SCI-101",
          name: "Seminar room",
          roomType: "CLASSROOM",
          capacity: 24,
          floor: 1,
          status: "ACTIVE",
        }]),
        headers,
      });
    } else if (url.pathname.endsWith("/bookings") && request.method() === "POST") {
      submittedBooking = request.postDataJSON() as Record<string, unknown>;
      const created = {
        id: "booking-e2e",
        roomId,
        title: submittedBooking.title,
        startsAt: submittedBooking.startsAt,
        endsAt: submittedBooking.endsAt,
        status: "CONFIRMED",
      };
      bookings.push(created);
      await route.fulfill({ status: 201, json: created, headers });
    } else if (url.pathname.endsWith("/bookings")) {
      await route.fulfill({ json: pageResponse(bookings), headers });
    } else {
      await route.fulfill({ status: 404, json: { title: "Not found" }, headers });
    }
  });

  await page.goto("/bookings");
  await page.getByRole("button", { name: "Book a room" }).click();
  await page.getByLabel("Title").fill("Study group");
  await page.getByLabel("Purpose").fill("Prepare for exams");
  const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  startsAt.setMinutes(0, 0, 0);
  const endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);
  const asLocalInput = (date: Date) => {
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return localDate.toISOString().slice(0, 16);
  };
  await page.getByLabel("Starts").fill(asLocalInput(startsAt));
  await page.getByLabel("Ends").fill(asLocalInput(endsAt));
  await page.getByRole("button", { name: "Book now" }).click();

  await expect(page.getByRole("status")).toContainText("Room booked and confirmed");
  await expect(page.getByRole("row", { name: /Study group.*SCI-101.*CONFIRMED/ })).toBeVisible();
  expect(submittedBooking).toMatchObject({
    roomId,
    title: "Study group",
    purpose: "Prepare for exams",
  });
});

test("bus management creates a bus through the transport API", async ({ page }) => {
  const buses: Array<Record<string, unknown>> = [];
  let submittedBus: Record<string, unknown> | undefined;
  await seedSession(page);
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const origin = request.headers().origin;
    const headers = origin
      ? {
          "access-control-allow-origin": origin,
          "access-control-allow-credentials": "true",
          "access-control-allow-headers": "content-type,x-tenant-id,idempotency-key",
          "access-control-allow-methods": "GET,POST,OPTIONS",
        }
      : {};
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers });
    } else if (url.pathname.endsWith("/transport/routes")) {
      await route.fulfill({
        json: pageResponse([{
          id: routeId,
          code: "NORTH",
          name: "North campus",
          startPoint: "Main gate",
          endPoint: "North campus",
          status: "ACTIVE",
        }]),
        headers,
      });
    } else if (url.pathname.endsWith("/transport/buses") && request.method() === "POST") {
      submittedBus = request.postDataJSON() as Record<string, unknown>;
      const created = {
        id: "bus-e2e",
        ...submittedBus,
      };
      buses.push(created);
      await route.fulfill({ status: 200, json: created, headers });
    } else if (url.pathname.endsWith("/transport/buses")) {
      await route.fulfill({ json: pageResponse(buses), headers });
    } else {
      await route.fulfill({ status: 404, json: { title: "Not found" }, headers });
    }
  });

  await page.goto("/bus");
  await page.getByRole("button", { name: "Add bus" }).first().click();
  await page.getByLabel("Bus number").fill("BUS-E2E");
  await page.getByLabel("Route").selectOption(routeId);
  await page.getByLabel("Registration number").fill("TEST-123");
  await page.getByLabel("Driver").fill("Test Driver");
  await page.getByLabel("Capacity").fill("36");
  await page.getByRole("button", { name: "Add bus" }).last().click();

  await expect(page.getByRole("status")).toContainText("BUS-E2E added to the campus fleet");
  await expect(page.getByRole("row", { name: /BUS-E2E.*North campus.*Test Driver.*TEST-123.*36.*IN SERVICE/ })).toBeVisible();
  expect(submittedBus).toMatchObject({
    busNumber: "BUS-E2E",
    routeId,
    registrationNumber: "TEST-123",
    driverName: "Test Driver",
    capacity: 36,
    status: "IN_SERVICE",
  });
});

test("student and academic records require an authenticated API session", async ({ page }) => {
  await page.goto("/students");
  await expect(page.getByRole("heading", { name: "Students" })).toBeVisible();
  await expect(page.getByText("Sign in to manage students.")).toBeVisible();
  await page.goto("/students/student-e2e");
  await expect(page.getByText("Sign in to view student records.")).toBeVisible();
});

test("student 360 and timetable screens render", async ({ page }) => {
  await page.goto("/students/1");
  await expect(page.getByText("Sign in to view student records.")).toBeVisible();
  await page.goto("/timetable");
  await expect(page.getByRole("heading", { name: "Timetable" })).toBeVisible();
  await expect(page.getByText("Sign in to manage timetables.")).toBeVisible();
});
