import { useAuthStore } from "./auth-store";

export type ApiProblem = {
  type?: string;
  title?: string;
  status?: number;
  code?: string;
  detail?: string;
  fields?: Record<string, string>;
};

export type HealthResponse = {
  status: "ok";
  service: "campusos-api";
  timestamp: string;
};

export type LoginRequest = {
  tenantCode: string;
  email: string;
  password: string;
};

export type SignupRole = "STUDENT" | "FACULTY" | "STAFF" | "GUARDIAN" | "ALUMNI" | "ADMIN";

export type SignupRequest = LoginRequest & {
  displayName: string;
  role: SignupRole;
};

export type SignupRequestResponse = {
  id: string;
  displayName: string;
  email: string;
  requestedRole: string;
  createdAt: string;
};

export type LoginResponse = {
  accessToken: string;
  userId: string;
  tenantId: string;
  email: string;
  permissions: string[];
};

export type MeResponse = {
  id: string;
  tenantId: string;
  email: string;
  authorities: string[];
};

export type CampusRole = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  systemRole: boolean;
};

export type AuditEntry = {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  occurredAt: string;
};

export type PageResponse<T> = {
  items: T[];
  page: number;
  size: number;
  total: number;
  totalPages: number;
};

export type Student = {
  id: string;
  userId: string;
  rollNumber: string;
  admissionStatus: string;
  email: string;
  displayName: string;
  programId: string;
  admissionTermId: string;
};

export type StudentRequest = {
  email: string;
  displayName: string;
  programId: string;
  admissionTermId: string;
  rollNumber: string;
};

export type StudentImportResponse = {
  accepted: number;
  rejected: number;
  errors: Array<{
    row: number;
    field: string;
    message: string;
    value: string;
  }>;
};

export type Program = {
  id: string;
  departmentId: string;
  code: string;
  name: string;
  degreeLevel: string;
  status: string;
};

export type Department = {
  id: string;
  code: string;
  name: string;
};

export type Term = {
  id: string;
  code: string;
  name: string;
  startsOn: string;
  endsOn: string;
};

export type Section = {
  id: string;
  courseOfferingId: string;
  code: string;
  capacity: number;
  facultyId: string | null;
};

export type Faculty = {
  id: string;
  userId: string;
  departmentId: string;
  employeeNumber: string;
  designation: string | null;
  workloadLimit: number;
  email: string;
  displayName: string;
};

export type FacultyRequest = {
  email: string;
  displayName: string;
  departmentId: string;
  employeeNumber: string;
  designation?: string;
  workloadLimit?: number;
};

export type Staff = {
  id: string;
  userId: string;
  departmentId: string | null;
  employeeNumber: string;
  roleTitle: string | null;
  email: string;
  displayName: string;
};

export type StaffRequest = {
  email: string;
  displayName: string;
  departmentId?: string;
  employeeNumber: string;
  roleTitle?: string;
};

export type Equipment = {
  id: string;
  roomId: string | null;
  assetTag: string;
  name: string;
  category: string;
  status: string;
};

export type EquipmentRequest = Omit<Equipment, "id">;

export type LibraryBook = {
  id: string;
  accessionNumber: string;
  title: string;
  author: string;
  isbn: string | null;
  category: string | null;
  shelfLocation: string | null;
  totalCopies: number;
  availableCopies: number;
  status: string;
};

export type LibraryBookRequest = Omit<LibraryBook, "id">;

export type Booking = {
  id: string;
  roomId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  status: "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";
};

export type BookingRequest = {
  roomId: string;
  title: string;
  purpose?: string;
  startsAt: string;
  endsAt: string;
};

export type Building = {
  id: string;
  code: string;
  name: string;
  address: string | null;
};

export type BuildingRequest = {
  code: string;
  name: string;
  address?: string;
};

export type Room = {
  id: string;
  buildingId: string;
  code: string;
  name: string;
  roomType: string;
  capacity: number;
  floor: number | null;
  status: string;
};

export type RoomRequest = Omit<Room, "id"> & {
  features?: Record<string, unknown>;
};

export type TransportRoute = {
  id: string;
  code: string;
  name: string;
  startPoint: string | null;
  endPoint: string | null;
  status: string;
};

export type TransportRouteRequest = Omit<TransportRoute, "id">;

export type BusStatus = "IN_SERVICE" | "MAINTENANCE" | "OUT_OF_SERVICE";

export type Bus = {
  id: string;
  busNumber: string;
  routeId: string | null;
  registrationNumber: string | null;
  driverName: string | null;
  capacity: number;
  status: BusStatus;
};

export type BusRequest = Omit<Bus, "id">;

export type TimetableSlot = {
  id: string | null;
  termId: string;
  sectionId: string;
  roomId: string;
  facultyId: string;
  startsAt: string;
  endsAt: string;
  status: "DRAFT" | "PUBLISHED" | "CANCELLED" | "CONFLICT";
  conflictExplanation?: string;
};

export type TimetableRequest = Omit<TimetableSlot, "id" | "status" | "conflictExplanation">;

export type TimetableGenerateRequest = {
  termId: string;
  timezone: string;
};

export type AcademicSummary = {
  studentId: string;
  weightedScore: number;
  gpa: number;
  presentCount: number;
  totalSessions: number;
  grades: Array<{
    id: string;
    assessmentId: string;
    studentId: string;
    marks: number | null;
    letterGrade: string | null;
    gradePoints: number | null;
    status: string;
  }>;
};

export class ApiError extends Error {
  status: number;
  problem: ApiProblem;

  constructor(status: number, problem: ApiProblem) {
    super(problem.detail || problem.title || `Request failed (HTTP ${status})`);
    this.name = "ApiError";
    this.status = status;
    this.problem = problem;
  }
}

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ??
  (process.env.NODE_ENV === "development" ? "http://localhost:8080" : "");

const publicRequestPaths = new Set([
  "/api/v1/health",
  "/api/v1/auth/login",
  "/api/v1/auth/signup",
  "/api/v1/auth/refresh",
  "/api/v1/auth/password/reset/request",
  "/api/v1/auth/password/reset",
  "/api/v1/auth/email/verify",
]);

let refreshInFlight: Promise<boolean> | null = null;

async function readProblem(response: Response): Promise<ApiProblem> {
  try {
    return await response.json() as ApiProblem;
  } catch {
    return {
      title: `Request failed (HTTP ${response.status})`,
      status: response.status,
    };
  }
}

function refreshSession(tenantId: string): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: { "X-Tenant-ID": tenantId },
    })
      .then(async (response) => {
        if (response.ok) {
          return true;
        }
        if (response.status === 401 || response.status === 403) {
          return false;
        }
        throw new ApiError(response.status, await readProblem(response));
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const request = () => {
    const headers = new Headers(init.headers);
    if (!(typeof FormData !== "undefined" && init.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }
    return fetch(`${baseUrl}${path}`, {
      ...init,
      credentials: "include",
      headers,
    });
  };
  let response = await request();

  if (response.status === 401 && !publicRequestPaths.has(path)) {
    const tenantId = useAuthStore.getState().session?.tenantId;
    if (tenantId) {
      if (await refreshSession(tenantId)) {
        response = await request();
      } else {
        useAuthStore.getState().setSession(null);
        throw new ApiError(401, {
          title: "Session expired",
          detail: "Your session expired. Please sign in again.",
        });
      }
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, await readProblem(response));
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export const api = {
  health: () => apiFetch<HealthResponse>("/api/v1/health"),
  login: (body: LoginRequest) =>
    apiFetch<LoginResponse>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  signup: (body: SignupRequest) =>
    apiFetch<{ message: string }>("/api/v1/auth/signup", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  pendingSignupRequests: (tenantId: string) =>
    apiFetch<SignupRequestResponse[]>("/api/v1/auth/signup-requests", {
      headers: { "X-Tenant-ID": tenantId },
    }),
  approveSignup: (requestId: string) =>
    apiFetch<{ approved: boolean }>(`/api/v1/auth/signup-requests/${requestId}/approve`, {
      method: "POST",
    }),
  rejectSignup: (requestId: string) =>
    apiFetch<{ rejected: boolean }>(`/api/v1/auth/signup-requests/${requestId}/reject`, {
      method: "POST",
    }),
  me: (tenantId: string) =>
    apiFetch<MeResponse>("/api/v1/auth/me", {
      headers: { "X-Tenant-ID": tenantId },
    }),
  roles: (tenantId: string) =>
    apiFetch<CampusRole[]>("/api/v1/roles", {
      headers: { "X-Tenant-ID": tenantId },
    }),
  createRole: (body: { code: string; name: string; description?: string }) =>
    apiFetch<CampusRole>("/api/v1/roles", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  auditEntries: (tenantId: string, limit = 50) =>
    apiFetch<AuditEntry[]>(`/api/v1/audit?limit=${limit}`, {
      headers: { "X-Tenant-ID": tenantId },
    }),
  students: (tenantId: string, page = 0, size = 20, search = "") =>
    apiFetch<PageResponse<Student>>(
      `/api/v1/students?page=${page}&size=${size}&search=${encodeURIComponent(search)}`,
      { headers: { "X-Tenant-ID": tenantId } }
    ),
  createStudent: (body: StudentRequest) =>
    apiFetch<Student>("/api/v1/students", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  importStudents: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return apiFetch<StudentImportResponse>("/api/v1/students/import", {
      method: "POST",
      body,
    });
  },
  updateStudent: (id: string, body: StudentRequest) =>
    apiFetch<Student>(`/api/v1/students/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteStudent: (id: string) =>
    apiFetch<void>(`/api/v1/students/${id}`, { method: "DELETE" }),
  student: (tenantId: string, id: string) =>
    apiFetch<Student>(`/api/v1/students/${id}`, {
      headers: { "X-Tenant-ID": tenantId },
    }),
  studentAcademicSummary: (tenantId: string, id: string) =>
    apiFetch<AcademicSummary>(`/api/v1/students/${id}/academic-summary`, {
      headers: { "X-Tenant-ID": tenantId },
    }),
  programs: (tenantId: string, page = 0, size = 100) =>
    apiFetch<PageResponse<Program>>(`/api/v1/programs?page=${page}&size=${size}`, {
      headers: { "X-Tenant-ID": tenantId },
    }),
  departments: (tenantId: string, page = 0, size = 100) =>
    apiFetch<PageResponse<Department>>(`/api/v1/departments?page=${page}&size=${size}`, {
      headers: { "X-Tenant-ID": tenantId },
    }),
  terms: (tenantId: string, page = 0, size = 100) =>
    apiFetch<PageResponse<Term>>(`/api/v1/terms?page=${page}&size=${size}`, {
      headers: { "X-Tenant-ID": tenantId },
    }),
  sections: (tenantId: string, page = 0, size = 100) =>
    apiFetch<PageResponse<Section>>(`/api/v1/sections?page=${page}&size=${size}`, {
      headers: { "X-Tenant-ID": tenantId },
    }),
  faculty: (tenantId: string, page = 0, size = 100, search = "") =>
    apiFetch<PageResponse<Faculty>>(
      `/api/v1/faculty?page=${page}&size=${size}&search=${encodeURIComponent(search)}`,
      { headers: { "X-Tenant-ID": tenantId } }
    ),
  createFaculty: (body: FacultyRequest) =>
    apiFetch<Faculty>("/api/v1/faculty", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateFaculty: (id: string, body: FacultyRequest) =>
    apiFetch<Faculty>(`/api/v1/faculty/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteFaculty: (id: string) =>
    apiFetch<void>(`/api/v1/faculty/${id}`, { method: "DELETE" }),
  staff: (tenantId: string, page = 0, size = 100, search = "") =>
    apiFetch<PageResponse<Staff>>(
      `/api/v1/staff?page=${page}&size=${size}&search=${encodeURIComponent(search)}`,
      {
        headers: { "X-Tenant-ID": tenantId },
      }
    ),
  createStaff: (body: StaffRequest) =>
    apiFetch<Staff>("/api/v1/staff", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateStaff: (id: string, body: StaffRequest) =>
    apiFetch<Staff>(`/api/v1/staff/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteStaff: (id: string) =>
    apiFetch<void>(`/api/v1/staff/${id}`, { method: "DELETE" }),
  bookings: (tenantId: string, page = 0, size = 50) =>
    apiFetch<PageResponse<Booking>>(
      `/api/v1/bookings?page=${page}&size=${size}`,
      { headers: { "X-Tenant-ID": tenantId } }
    ),
  createBooking: (body: BookingRequest) =>
    apiFetch<Booking>("/api/v1/bookings", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  deleteBooking: (id: string) =>
    apiFetch<void>(`/api/v1/bookings/${id}`, { method: "DELETE" }),
  buildings: (tenantId: string, page = 0, size = 100) =>
    apiFetch<PageResponse<Building>>(
      `/api/v1/buildings?page=${page}&size=${size}`,
      { headers: { "X-Tenant-ID": tenantId } }
    ),
  createBuilding: (body: BuildingRequest) =>
    apiFetch<Building>("/api/v1/buildings", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateBuilding: (id: string, body: BuildingRequest) =>
    apiFetch<Building>(`/api/v1/buildings/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteBuilding: (id: string) =>
    apiFetch<void>(`/api/v1/buildings/${id}`, { method: "DELETE" }),
  rooms: (tenantId: string, page = 0, size = 100) =>
    apiFetch<PageResponse<Room>>(
      `/api/v1/rooms?page=${page}&size=${size}`,
      { headers: { "X-Tenant-ID": tenantId } }
    ),
  createRoom: (body: RoomRequest) =>
    apiFetch<Room>("/api/v1/rooms", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateRoom: (id: string, body: RoomRequest) =>
    apiFetch<Room>(`/api/v1/rooms/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteRoom: (id: string) =>
    apiFetch<void>(`/api/v1/rooms/${id}`, { method: "DELETE" }),
  equipment: (tenantId: string, page = 0, size = 100) =>
    apiFetch<PageResponse<Equipment>>(
      `/api/v1/equipment?page=${page}&size=${size}`,
      { headers: { "X-Tenant-ID": tenantId } }
    ),
  createEquipment: (body: EquipmentRequest) =>
    apiFetch<Equipment>("/api/v1/equipment", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateEquipment: (id: string, body: EquipmentRequest) =>
    apiFetch<Equipment>(`/api/v1/equipment/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteEquipment: (id: string) =>
    apiFetch<void>(`/api/v1/equipment/${id}`, { method: "DELETE" }),
  libraryBooks: (tenantId: string, page = 0, size = 100, search = "") =>
    apiFetch<PageResponse<LibraryBook>>(
      `/api/v1/library/books?page=${page}&size=${size}&search=${encodeURIComponent(search)}`,
      { headers: { "X-Tenant-ID": tenantId } }
    ),
  createLibraryBook: (body: LibraryBookRequest) =>
    apiFetch<LibraryBook>("/api/v1/library/books", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateLibraryBook: (id: string, body: LibraryBookRequest) =>
    apiFetch<LibraryBook>(`/api/v1/library/books/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteLibraryBook: (id: string) =>
    apiFetch<void>(`/api/v1/library/books/${id}`, { method: "DELETE" }),
  transportRoutes: (tenantId: string, page = 0, size = 100) =>
    apiFetch<PageResponse<TransportRoute>>(
      `/api/v1/transport/routes?page=${page}&size=${size}`,
      { headers: { "X-Tenant-ID": tenantId } }
    ),
  createTransportRoute: (body: TransportRouteRequest) =>
    apiFetch<TransportRoute>("/api/v1/transport/routes", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  buses: (tenantId: string, page = 0, size = 100, search = "") =>
    apiFetch<PageResponse<Bus>>(
      `/api/v1/transport/buses?page=${page}&size=${size}&search=${encodeURIComponent(search)}`,
      { headers: { "X-Tenant-ID": tenantId } }
    ),
  createBus: (body: BusRequest) =>
    apiFetch<Bus>("/api/v1/transport/buses", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateBus: (id: string, body: BusRequest) =>
    apiFetch<Bus>(`/api/v1/transport/buses/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteBus: (id: string) =>
    apiFetch<void>(`/api/v1/transport/buses/${id}`, { method: "DELETE" }),
  timetable: (tenantId: string, termId = "") =>
    apiFetch<PageResponse<TimetableSlot>>(
      `/api/v1/timetable?page=0&size=100${termId ? `&termId=${encodeURIComponent(termId)}` : ""}`,
      { headers: { "X-Tenant-ID": tenantId } }
    ),
  createTimetableSlot: (body: TimetableRequest) =>
    apiFetch<TimetableSlot>("/api/v1/timetable/manual", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateTimetableSlot: (id: string, body: TimetableRequest) =>
    apiFetch<TimetableSlot>(`/api/v1/timetable/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  generateTimetable: (body: TimetableGenerateRequest) =>
    apiFetch<TimetableSlot[]>("/api/v1/timetable", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  publishTimetableSlot: (id: string) =>
    apiFetch<void>(`/api/v1/timetable/${id}/publish`, {
      method: "POST",
    }),
};
