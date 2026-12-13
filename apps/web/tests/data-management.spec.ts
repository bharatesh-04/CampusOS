import { expect, test, type Page, type Request } from "@playwright/test";

const tenantId = "tenant-data-e2e";
const buildingId = "building-data-e2e";
const roomId = "room-data-e2e";
const departmentId = "department-data-e2e";
const programId = "program-data-e2e";
const termId = "term-data-e2e";
const facultyId = "faculty-data-e2e";
const sectionId = "section-data-e2e";

type MockResponse = {
  status?: number;
  body: unknown;
};

type ApiHandler = (path: string, method: string, request: Request) => MockResponse | undefined;

function pageResponse<T>(items: T[]) {
  return { items, page: 0, size: 100, total: items.length, totalPages: items.length ? 1 : 0 };
}

async function seedSession(page: Page) {
  await page.addInitScript((tenant) => {
    localStorage.setItem("campusos-auth", JSON.stringify({
      state: {
        session: {
          accessToken: "test-token",
          userId: "user-data-e2e",
          tenantId: tenant,
          email: "tester@example.edu",
          permissions: [],
        },
      },
      version: 0,
    }));
  }, tenantId);
}

async function mockApi(page: Page, handler: ApiHandler) {
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const origin = request.headers().origin;
    const headers: Record<string, string> = origin
      ? {
          "access-control-allow-origin": origin,
          "access-control-allow-credentials": "true",
          "access-control-allow-headers": "content-type,x-tenant-id",
          "access-control-allow-methods": "GET,POST,OPTIONS",
        }
      : {};
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers });
      return;
    }
    const response = handler(new URL(request.url()).pathname, request.method(), request);
    if (!response) {
      await route.fulfill({ status: 404, json: { title: "Not found" }, headers });
      return;
    }
    if (response.status === 204) {
      await route.fulfill({ status: 204, headers });
      return;
    }
    await route.fulfill({
      status: response.status ?? 200,
      json: response.body,
      headers,
    });
  });
}

test("student form creates a persistent directory record", async ({ page }) => {
  const students: Array<Record<string, unknown>> = [];
  let submitted: Record<string, unknown> | undefined;
  await seedSession(page);
  await mockApi(page, (path, method, request) => {
    if (path === "/api/v1/programs") {
      return { body: pageResponse([{ id: programId, code: "CS", name: "Computer Science", departmentId, degreeLevel: "BACHELOR", status: "ACTIVE" }]) };
    }
    if (path === "/api/v1/terms") {
      return { body: pageResponse([{ id: termId, code: "FALL", name: "Fall 2026", startsOn: "2026-08-01", endsOn: "2026-12-20" }]) };
    }
    if (path === "/api/v1/students" && method === "POST") {
      submitted = request.postDataJSON() as Record<string, unknown>;
      const student = {
        id: "student-created-e2e",
        userId: "user-created-e2e",
        ...submitted,
        admissionStatus: "ACTIVE",
      };
      students.push(student);
      return { status: 201, body: student };
    }
    if (path === "/api/v1/students") {
      return { body: { ...pageResponse(students), size: 20 } };
    }
    return undefined;
  });

  await page.goto("/students");
  await page.getByRole("button", { name: "Add student" }).click();
  await page.getByLabel("Name").fill("Taylor Student");
  await page.getByLabel("Email").fill("taylor@example.edu");
  await page.getByLabel("Roll number").fill("STU-9001");
  await page.getByLabel("Program").selectOption(programId);
  await page.getByLabel("Admission term").selectOption(termId);
  await page.getByRole("button", { name: "Create student" }).click();

  await expect(page.getByRole("status")).toContainText("Taylor Student added to the student directory");
  await expect(page.getByRole("row", { name: /STU-9001.*Taylor Student.*ACTIVE/ })).toBeVisible();
  expect(submitted).toMatchObject({
    displayName: "Taylor Student",
    email: "taylor@example.edu",
    rollNumber: "STU-9001",
    programId,
    admissionTermId: termId,
  });
});

test("facilities can add a building and then persist a room", async ({ page }) => {
  const buildings: Array<Record<string, unknown>> = [];
  const rooms: Array<Record<string, unknown>> = [];
  let roomPayload: Record<string, unknown> | undefined;
  await seedSession(page);
  await mockApi(page, (path, method, request) => {
    if (path === "/api/v1/buildings" && method === "POST") {
      const building = { id: buildingId, ...request.postDataJSON() as Record<string, unknown>, address: null };
      buildings.push(building);
      return { status: 201, body: building };
    }
    if (path === "/api/v1/buildings") return { body: pageResponse(buildings) };
    if (path === "/api/v1/rooms" && method === "POST") {
      roomPayload = request.postDataJSON() as Record<string, unknown>;
      const room = { id: roomId, ...roomPayload, status: "ACTIVE" };
      rooms.push(room);
      return { status: 201, body: room };
    }
    if (path === "/api/v1/rooms") return { body: pageResponse(rooms) };
    if (path === "/api/v1/equipment") return { body: pageResponse([]) };
    return undefined;
  });

  await page.goto("/facilities");
  await page.getByRole("button", { name: "Add building" }).click();
  await page.getByLabel("Building code").fill("SCI");
  await page.getByLabel("Name").fill("Science Hall");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Science Hall was added.")).toBeVisible();

  await page.getByRole("button", { name: "Add room" }).click();
  await page.getByLabel("Building").selectOption(buildingId);
  await page.getByLabel("Room code").fill("SCI-101");
  await page.getByLabel("Name").fill("Seminar Room");
  await page.getByLabel("Room type").selectOption("CLASSROOM");
  await page.getByLabel("Capacity").fill("30");
  await page.getByLabel("Floor").fill("1");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByText("Room SCI-101 was added.")).toBeVisible();
  await expect(page.getByText("SCI-101 · Seminar Room")).toBeVisible();
  expect(roomPayload).toMatchObject({
    buildingId,
    code: "SCI-101",
    name: "Seminar Room",
    roomType: "CLASSROOM",
    capacity: 30,
    floor: 1,
  });
});

test("people form creates and reloads a faculty record", async ({ page }) => {
  const faculty: Array<Record<string, unknown>> = [];
  let submitted: Record<string, unknown> | undefined;
  await seedSession(page);
  await mockApi(page, (path, method, request) => {
    if (path === "/api/v1/departments") {
      return { body: pageResponse([{ id: departmentId, code: "CS", name: "Computer Science" }]) };
    }
    if (path === "/api/v1/faculty" && method === "POST") {
      submitted = request.postDataJSON() as Record<string, unknown>;
      const person = {
        id: facultyId,
        userId: "faculty-user-e2e",
        ...submitted,
        workloadLimit: 18,
      };
      faculty.push(person);
      return { status: 201, body: person };
    }
    if (path === "/api/v1/faculty") return { body: pageResponse(faculty) };
    if (path === "/api/v1/staff") return { body: pageResponse([]) };
    return undefined;
  });

  await page.goto("/people");
  await page.getByRole("button", { name: "Add person" }).click();
  await page.getByLabel("Name").fill("Jordan Faculty");
  await page.getByLabel("Email").fill("jordan@example.edu");
  await page.getByLabel("Employee number").fill("FAC-9001");
  await page.locator(".action-dialog").getByLabel("Department").selectOption(departmentId);
  await page.getByLabel("Designation").fill("Lecturer");
  await page.getByRole("button", { name: "Create person" }).click();

  await expect(page.getByText("Jordan Faculty was added to faculty.")).toBeVisible();
  await expect(page.getByText(/Lecturer · Computer Science · jordan@example.edu/)).toBeVisible();
  expect(submitted).toMatchObject({
    displayName: "Jordan Faculty",
    email: "jordan@example.edu",
    employeeNumber: "FAC-9001",
    departmentId,
    designation: "Lecturer",
  });
});

test("library form adds a book and exports current search results", async ({ page }) => {
  const books: Array<Record<string, unknown>> = [];
  let submitted: Record<string, unknown> | undefined;
  await seedSession(page);
  await mockApi(page, (path, method, request) => {
    if (path === "/api/v1/library/books" && method === "POST") {
      submitted = request.postDataJSON() as Record<string, unknown>;
      const book = { id: "book-created-e2e", ...submitted };
      books.push(book);
      return { status: 201, body: book };
    }
    if (path === `/api/v1/library/books/${books[0]?.id}` && method === "PUT") {
      submitted = request.postDataJSON() as Record<string, unknown>;
      Object.assign(books[0], submitted);
      return { body: books[0] };
    }
    if (path === `/api/v1/library/books/${books[0]?.id}` && method === "DELETE") {
      books.splice(0, 1);
      return { status: 204, body: {} };
    }
    if (path === "/api/v1/library/books") return { body: pageResponse(books) };
    return undefined;
  });

  await page.goto("/library");
  await page.getByRole("button", { name: "Add book" }).click();
  await page.getByLabel("Title").fill("Reliable Systems");
  await page.getByLabel("Author").fill("A. Author");
  await page.getByLabel("Accession number").fill("LIB-9001");
  await page.getByLabel("Category").fill("Computer Science");
  await page.getByLabel("Total copies").fill("4");
  await page.getByLabel("Available copies").fill("4");
  await page.getByRole("button", { name: "Create book" }).click();

  await expect(page.getByText("Reliable Systems was added to the library inventory.")).toBeVisible();
  await expect(page.getByRole("row", { name: /LIB-9001.*Reliable Systems.*A\. Author.*Computer Science.*4.*4.*AVAILABLE/ })).toBeVisible();
  expect(submitted).toMatchObject({
    accessionNumber: "LIB-9001",
    title: "Reliable Systems",
    author: "A. Author",
    totalCopies: 4,
    availableCopies: 4,
    status: "AVAILABLE",
  });

  await page.getByRole("button", { name: "Edit Reliable Systems" }).click();
  await page.getByLabel("Title").fill("Reliable Systems, Second Edition");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Reliable Systems, Second Edition was updated.")).toBeVisible();
  await expect(page.getByRole("row", { name: /Reliable Systems, Second Edition/ })).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete Reliable Systems, Second Edition" }).click();
  await expect(page.getByRole("status")).toContainText("Book removed from the library inventory");
  await expect(page.getByText("No books match this search.")).toBeVisible();
});

test("timetable creates, displays, and edits a saved slot", async ({ page }) => {
  const slots: Array<Record<string, unknown>> = [];
  let submitted: Record<string, unknown> | undefined;
  let updateRequests = 0;
  await seedSession(page);
  await mockApi(page, (path, method, request) => {
    if (path === "/api/v1/terms") {
      return { body: pageResponse([{ id: termId, code: "FALL", name: "Fall 2026", startsOn: "2026-08-01", endsOn: "2026-12-20" }]) };
    }
    if (path === "/api/v1/sections") {
      return { body: pageResponse([{ id: sectionId, courseOfferingId: "offering-e2e", code: "CS-101-A", capacity: 30, facultyId }]) };
    }
    if (path === "/api/v1/rooms") {
      return { body: pageResponse([{ id: roomId, buildingId, code: "SCI-101", name: "Seminar Room", roomType: "CLASSROOM", capacity: 30, floor: 1, status: "ACTIVE" }]) };
    }
    if (path === "/api/v1/faculty") {
      return { body: pageResponse([{ id: facultyId, userId: "faculty-user-e2e", departmentId, employeeNumber: "FAC-1", designation: "Lecturer", workloadLimit: 18, email: "faculty@example.edu", displayName: "Jordan Faculty" }]) };
    }
    if (path === "/api/v1/timetable/manual" && method === "POST") {
      submitted = request.postDataJSON() as Record<string, unknown>;
      const slot = {
        id: "slot-created-e2e",
        ...submitted,
        status: "PUBLISHED",
        conflictExplanation: null,
      };
      slots.push(slot);
      return { status: 201, body: slot };
    }
    if (path === "/api/v1/timetable/slot-created-e2e" && method === "PUT") {
      submitted = request.postDataJSON() as Record<string, unknown>;
      updateRequests++;
      if (updateRequests > 1) {
        return {
          status: 409,
          body: {
            title: "Conflict",
            detail: "Room, faculty or section already has a slot at this time",
            status: 409,
          },
        };
      }
      const slot = { ...slots[0], ...submitted, status: "PUBLISHED", conflictExplanation: null };
      slots[0] = slot;
      return { body: slot };
    }
    if (path === "/api/v1/timetable") return { body: pageResponse(slots) };
    return undefined;
  });

  await page.goto("/timetable");
  const expectedTimes = await page.evaluate(() => {
    const start = new Date();
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    start.setHours(9, 0, 0, 0);
    const end = new Date(start);
    end.setHours(10);
    const localInput = (date: Date) =>
      new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    return { startInput: localInput(start), endInput: localInput(end), start: start.toISOString(), end: end.toISOString() };
  });
  await page.getByRole("button", { name: "Add slot" }).click();
  await page.getByLabel("Section").selectOption(sectionId);
  await page.getByLabel("Room").selectOption(roomId);
  await page.getByLabel("Faculty").selectOption(facultyId);
  await page.getByLabel("Starts").fill(expectedTimes.startInput);
  await page.getByLabel("Ends").fill(expectedTimes.endInput);
  await page.getByRole("button", { name: "Create slot" }).click();

  await expect(page.getByRole("status")).toContainText("Slot for CS-101-A was published");
  await expect(page.getByRole("row", { name: /CS-101-A.*SCI-101.*Jordan Faculty.*PUBLISHED/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /CS-101-A/ })).toBeVisible();
  expect(submitted).toMatchObject({
    termId,
    sectionId,
    roomId,
    facultyId,
    startsAt: expectedTimes.start,
    endsAt: expectedTimes.end,
  });

  await page.getByRole("button", { name: /CS-101-A/ }).click();
  await expect(page.getByRole("heading", { name: "Edit timetable slot" })).toBeVisible();
  const updatedTimes = await page.evaluate((startInput) => {
    const start = new Date(startInput);
    start.setHours(start.getHours() + 1);
    const end = new Date(start);
    end.setHours(end.getHours() + 1);
    const localInput = (date: Date) =>
      new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    return { startInput: localInput(start), endInput: localInput(end), start: start.toISOString(), end: end.toISOString() };
  }, expectedTimes.startInput);
  await page.getByLabel("Starts").fill(updatedTimes.startInput);
  await page.getByLabel("Ends").fill(updatedTimes.endInput);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toContainText("Slot for CS-101-A was updated");
  expect(submitted).toMatchObject({
    startsAt: updatedTimes.start,
    endsAt: updatedTimes.end,
  });

  await page.getByRole("button", { name: /CS-101-A/ }).click();
  const conflictTimes = await page.evaluate((startInput) => {
    const start = new Date(startInput);
    start.setHours(start.getHours() + 1);
    const end = new Date(start);
    end.setHours(end.getHours() + 1);
    const localInput = (date: Date) =>
      new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    return { startInput: localInput(start), endInput: localInput(end) };
  }, updatedTimes.startInput);
  await page.getByLabel("Starts").fill(conflictTimes.startInput);
  await page.getByLabel("Ends").fill(conflictTimes.endInput);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator(".action-dialog p[role='alert']")).toContainText(
    "Room, faculty or section already has a slot at this time"
  );
});

test("campus map shows saved buildings and marks bus movement as simulated", async ({ page }) => {
  await seedSession(page);
  await mockApi(page, (path) => {
    if (path === "/api/v1/buildings") {
      return { body: pageResponse([{ id: buildingId, code: "SCI", name: "Science Hall", address: null }]) };
    }
    if (path === "/api/v1/transport/buses") {
      return { body: pageResponse([{
        id: "bus-map-e2e",
        busNumber: "BUS-01",
        routeId: "route-map-e2e",
        registrationNumber: "MAP-01",
        driverName: "Driver",
        capacity: 30,
        status: "IN_SERVICE",
      }]) };
    }
    return undefined;
  });

  await page.goto("/map");
  await expect(page.getByText("Science Hall")).toBeVisible();
  await expect(page.getByText("not geographically accurate")).toBeVisible();
  await expect(page.getByLabel("Simulated position of bus BUS-01")).toBeVisible();
  await expect(page.getByText(/simulated bus moving/)).toBeVisible();
});

