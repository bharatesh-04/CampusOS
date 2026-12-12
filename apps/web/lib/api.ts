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
    super(problem.detail || problem.title || "Request failed");
    this.name = "ApiError";
    this.status = status;
    this.problem = problem;
  }
}

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ??
  (process.env.NODE_ENV === "development" ? "http://localhost:8080" : "");

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init.headers,
    },
  });

  if (!response.ok) {
    let problem: ApiProblem = {};
    try {
      problem = await response.json();
    } catch {
      problem = {
        title: "Request failed",
        status: response.status,
      };
    }
    throw new ApiError(response.status, problem);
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
  staff: (tenantId: string, page = 0, size = 100) =>
    apiFetch<PageResponse<Staff>>(`/api/v1/staff?page=${page}&size=${size}`, {
      headers: { "X-Tenant-ID": tenantId },
    }),
  createStaff: (body: StaffRequest) =>
    apiFetch<Staff>("/api/v1/staff", {
      method: "POST",
      body: JSON.stringify(body),
    }),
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
  transportRoutes: (tenantId: string, page = 0, size = 100) =>
    apiFetch<PageResponse<TransportRoute>>(
      `/api/v1/transport/routes?page=${page}&size=${size}`,
      { headers: { "X-Tenant-ID": tenantId } }
    ),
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
