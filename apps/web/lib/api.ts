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
  rollNumber: string;
  admissionStatus: string;
  email: string;
  displayName: string;
  programId: string;
};

export type Booking = {
  id: string;
  roomId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  status: "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";
};

export type TimetableSlot = {
  id: string;
  termId: string;
  sectionId: string;
  roomId: string;
  facultyId: string;
  startsAt: string;
  endsAt: string;
  status: "DRAFT" | "PUBLISHED" | "CANCELLED";
  conflictExplanation?: string;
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
  student: (tenantId: string, id: string) =>
    apiFetch<Student>(`/api/v1/students/${id}`, {
      headers: { "X-Tenant-ID": tenantId },
    }),
  bookings: (tenantId: string, page = 0, size = 50) =>
    apiFetch<PageResponse<Booking>>(
      `/api/v1/bookings?page=${page}&size=${size}`,
      { headers: { "X-Tenant-ID": tenantId } }
    ),
  timetable: (tenantId: string) =>
    apiFetch<PageResponse<TimetableSlot>>("/api/v1/timetable?page=0&size=100", {
      headers: { "X-Tenant-ID": tenantId },
    }),
};
