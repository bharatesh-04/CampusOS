"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "../../components/app-shell";
import { ApiError, api } from "../../lib/api";
import { useAuthStore } from "../../lib/auth-store";

function message(error: unknown) {
  return error instanceof ApiError ? error.message : "Unable to load campus overview.";
}

export default function DashboardPage() {
  const router = useRouter();
  const session = useAuthStore((state) => state.session);
  const tenantId = session?.tenantId ?? "";
  const studentsQuery = useQuery({
    queryKey: ["students", tenantId, "dashboard"],
    queryFn: () => api.students(tenantId, 0, 1),
    enabled: Boolean(tenantId),
  });
  const roomsQuery = useQuery({
    queryKey: ["rooms", tenantId, "dashboard"],
    queryFn: () => api.rooms(tenantId, 0, 1),
    enabled: Boolean(tenantId),
  });
  const bookingsQuery = useQuery({
    queryKey: ["bookings", tenantId, "dashboard"],
    queryFn: () => api.bookings(tenantId, 0, 100),
    enabled: Boolean(tenantId),
  });
  const busesQuery = useQuery({
    queryKey: ["buses", tenantId, "dashboard"],
    queryFn: () => api.buses(tenantId, 0, 1),
    enabled: Boolean(tenantId),
  });
  const error = studentsQuery.error || roomsQuery.error || bookingsQuery.error || busesQuery.error;
  const latestConfirmedBookings = (bookingsQuery.data?.items ?? [])
    .filter((booking) => booking.status === "CONFIRMED").length;

  return (
    <AppShell>
      <div className="page-heading">
        <div><p className="eyebrow">Campus overview</p><h1>Campus dashboard</h1></div>
        <button className="button button-primary" type="button" onClick={() => router.push("/bookings")}>Create booking</button>
      </div>
      {!tenantId && <p className="form-error" role="status">Sign in to see campus data.</p>}
      {error && <p className="form-error" role="alert">{message(error)}</p>}
      <section className="kpi-grid" aria-label="Campus metrics">
        <article className="kpi-card">
          <span>Student records</span>
          <strong>{studentsQuery.data?.total ?? "—"}</strong>
          <small>Across all programs</small>
        </article>
        <article className="kpi-card">
          <span>Rooms</span>
          <strong>{roomsQuery.data?.total ?? "—"}</strong>
          <small>Registered facilities</small>
        </article>
        <article className="kpi-card">
          <span>Confirmed bookings</span>
          <strong>{bookingsQuery.isLoading ? "—" : latestConfirmedBookings}</strong>
          <small>Among the latest {bookingsQuery.data?.items.length ?? 0} bookings</small>
        </article>
        <article className="kpi-card">
          <span>Bus records</span>
          <strong>{busesQuery.data?.total ?? "—"}</strong>
          <small>Registered transport vehicles</small>
        </article>
      </section>
      <section className="dashboard-grid">
        <article className="panel">
          <header><div><p className="panel-eyebrow">Campus tools</p><h2>Manage resources</h2></div></header>
          <div className="attention-list">
            <a href="/bookings"><span className="dot teal" /><div><strong>Room bookings</strong><small>Check availability and reserve a space</small></div></a>
            <a href="/bus"><span className="dot teal" /><div><strong>Transport</strong><small>Manage buses and routes</small></div></a>
            <a href="/facilities"><span className="dot teal" /><div><strong>Facilities</strong><small>Manage buildings, rooms, and equipment</small></div></a>
          </div>
        </article>
        <article className="panel">
          <header><div><p className="panel-eyebrow">Directories</p><h2>Campus community</h2></div></header>
          <div className="attention-list">
            <a href="/students"><span className="dot amber" /><div><strong>Students</strong><small>Browse and add student records</small></div></a>
            <a href="/people"><span className="dot amber" /><div><strong>Faculty and staff</strong><small>Open the people directory</small></div></a>
            <a href="/library"><span className="dot amber" /><div><strong>Library inventory</strong><small>Search and register books</small></div></a>
          </div>
        </article>
      </section>
    </AppShell>
  );
}
