"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, MapPin, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { AppShell } from "../../components/app-shell";
import { CampusMap } from "../../components/campus-map";
import { ApiError, api, type BusStatus } from "../../lib/api";
import type { Bus, TransportRoute } from "../../lib/api";
import { useAuthStore } from "../../lib/auth-store";

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

function busStatus(value: string): BusStatus {
  if (value === "MAINTENANCE" || value === "OUT_OF_SERVICE") {
    return value;
  }
  return "IN_SERVICE";
}

function csvCell(value: string | number) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

export default function BusPage() {
  const session = useAuthStore((state) => state.session);
  const tenantId = session?.tenantId ?? "";
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [routeDialogOpen, setRouteDialogOpen] = useState(false);
  const [editingBus, setEditingBus] = useState<Bus | null>(null);
  const [selectedBusId, setSelectedBusId] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const busesQuery = useQuery({
    queryKey: ["buses", tenantId],
    queryFn: () => api.buses(tenantId),
    enabled: Boolean(tenantId),
  });
  const buildingsQuery = useQuery({
    queryKey: ["buildings", tenantId],
    queryFn: () => api.buildings(tenantId),
    enabled: Boolean(tenantId),
  });
  const routesQuery = useQuery({
    queryKey: ["transport-routes", tenantId],
    queryFn: () => api.transportRoutes(tenantId),
    enabled: Boolean(tenantId),
  });
  const buses = useMemo(() => busesQuery.data?.items ?? [], [busesQuery.data]);
  const routes = useMemo(() => routesQuery.data?.items ?? [], [routesQuery.data]);
  const routeById = useMemo(
    () => new Map(routes.map((route) => [route.id, route])),
    [routes]
  );
  const visibleBuses = useMemo(
    () =>
      buses.filter((bus) =>
        `${bus.busNumber} ${bus.registrationNumber ?? ""} ${bus.routeId ? routeById.get(bus.routeId)?.name ?? "" : ""} ${bus.driverName ?? ""}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ),
    [buses, routeById, search]
  );
  const inServiceCount = buses.filter((bus) => bus.status === "IN_SERVICE").length;
  const maintenanceCount = buses.filter((bus) => bus.status === "MAINTENANCE").length;

  const createBus = useMutation({
    mutationFn: api.createBus,
    onSuccess: async (bus) => {
      await queryClient.invalidateQueries({ queryKey: ["buses", tenantId] });
      setDialogOpen(false);
      setFormError("");
      setNotice(`${bus.busNumber} added to the campus fleet.`);
    },
    onError: (reason) => {
      setFormError(errorMessage(reason, "Unable to add this bus."));
    },
  });
  const updateBus = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof api.updateBus>[1] }) =>
      api.updateBus(id, body),
    onSuccess: async (bus) => {
      await queryClient.invalidateQueries({ queryKey: ["buses", tenantId] });
      setDialogOpen(false);
      setEditingBus(null);
      setNotice(`${bus.busNumber} was updated.`);
    },
    onError: (reason) => setFormError(errorMessage(reason, "Unable to update this bus.")),
  });
  const deleteBus = useMutation({
    mutationFn: api.deleteBus,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["buses", tenantId] });
      setNotice("Bus removed from the campus fleet.");
    },
    onError: (reason) => setFormError(errorMessage(reason, "Unable to remove this bus.")),
  });
  const createRoute = useMutation({
    mutationFn: api.createTransportRoute,
    onSuccess: async (route: TransportRoute) => {
      await queryClient.invalidateQueries({ queryKey: ["transport-routes", tenantId] });
      setRouteDialogOpen(false);
      setNotice(`Route ${route.name} was added.`);
    },
    onError: (reason) => setFormError(errorMessage(reason, "Unable to add this route.")),
  });

  function submitBus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const busNumber = String(form.get("busNumber") ?? "").trim();
    const capacity = Number(form.get("capacity"));
    if (!busNumber || !Number.isInteger(capacity) || capacity < 1) {
      setFormError("Enter a bus number and a capacity of at least one.");
      return;
    }

    const body = {
      busNumber,
      routeId: String(form.get("routeId") ?? "") || null,
      registrationNumber: String(form.get("registrationNumber") ?? "").trim() || null,
      driverName: String(form.get("driverName") ?? "").trim() || null,
      capacity,
      status: busStatus(String(form.get("status") ?? "")),
    };
    if (editingBus) {
      updateBus.mutate({ id: editingBus.id, body });
    } else {
      createBus.mutate(body);
    }
  }

  function submitRoute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    createRoute.mutate({
      code: String(form.get("code") ?? "").trim(),
      name: String(form.get("name") ?? "").trim(),
      startPoint: String(form.get("startPoint") ?? "").trim() || null,
      endPoint: String(form.get("endPoint") ?? "").trim() || null,
      status: "ACTIVE",
    });
  }

  function exportBuses() {
    const rows = [
      ["bus_number", "route", "registration_number", "driver", "capacity", "status"],
      ...visibleBuses.map((bus) => [
        bus.busNumber,
        bus.routeId ? routeById.get(bus.routeId)?.name ?? "" : "",
        bus.registrationNumber ?? "",
        bus.driverName ?? "",
        bus.capacity,
        bus.status,
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "campus-buses.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  const loadError = busesQuery.error || routesQuery.error || buildingsQuery.error;

  return (
    <AppShell>
      <div className="page-heading">
        <div><p className="eyebrow">Campus transport</p><h1>Bus management</h1></div>
        <button
          className="button button-primary"
          type="button"
          onClick={() => {
            setNotice("");
            setFormError("");
            setDialogOpen(true);
          }}
          disabled={!tenantId}
        >
          Add bus
        </button>
      </div>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      {!tenantId && <p className="form-error" role="status">Sign in to manage campus buses.</p>}
      {tenantId && loadError && (
        <p className="form-error" role="alert">
          {errorMessage(loadError, "Unable to load transport data.")}
        </p>
      )}
      {formError && !dialogOpen && !routeDialogOpen && <p className="form-error" role="alert">{formError}</p>}
      <section className="kpi-grid">
        <article className="kpi-card"><span>Total buses</span><strong>{busesQuery.data?.total ?? 0}</strong><small>Campus fleet</small></article>
        <article className="kpi-card"><span>In service</span><strong>{inServiceCount}</strong><small>Available for routes</small></article>
        <article className="kpi-card"><span>Maintenance</span><strong>{maintenanceCount}</strong><small>Not currently operating</small></article>
        <article className="kpi-card"><span>Active routes</span><strong>{routes.filter((route) => route.status === "ACTIVE").length}</strong><small>Configured routes</small></article>
      </section>
      <section className="panel bus-tracking-panel">
        <header className="bus-tracking-heading">
          <div><p className="panel-eyebrow">Transport operations</p><h2><MapPin size={18} /> Bus tracking</h2></div>
          <label>
            Bus
            <select
              value={selectedBusId || buses.find((bus) => bus.status === "IN_SERVICE")?.id || ""}
              onChange={(event) => setSelectedBusId(event.target.value)}
            >
              {buses.filter((bus) => bus.status === "IN_SERVICE").map((bus) => (
                <option key={bus.id} value={bus.id}>{bus.busNumber}</option>
              ))}
            </select>
          </label>
        </header>
        <p className="map-disclaimer">
          Simulated route playback for demonstration only. This is not live GPS or an ETA; no vehicle location is being transmitted.
        </p>
        <CampusMap
          buildings={buildingsQuery.data?.items ?? []}
          buses={buses}
          selectedBusId={selectedBusId || buses.find((bus) => bus.status === "IN_SERVICE")?.id}
        />
      </section>
      <section className="data-panel" style={{ marginTop: 16 }}>
        <div className="table-toolbar">
          <label className="table-search">
            <Search size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search buses or routes…"
            />
          </label>
          <button className="button button-secondary" type="button" onClick={() => { setFormError(""); setRouteDialogOpen(true); }} disabled={!tenantId}>
            <Plus size={16} /> Add route
          </button>
          <button className="button button-secondary" type="button" onClick={exportBuses} disabled={visibleBuses.length === 0}>
            <Download size={16} /> Export
          </button>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Bus number</th><th>Route</th><th>Driver</th><th>Registration</th><th>Capacity</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {visibleBuses.map((bus) => (
                <tr key={bus.id}>
                  <td><strong>{bus.busNumber}</strong></td>
                  <td>{bus.routeId ? routeById.get(bus.routeId)?.name ?? "Unknown route" : "Unassigned"}</td>
                  <td>{bus.driverName || "Unassigned"}</td>
                  <td>{bus.registrationNumber || "—"}</td>
                  <td>{bus.capacity}</td>
                  <td>
                    <span className={`status-badge ${bus.status === "IN_SERVICE" ? "" : "leave"}`}>
                      {bus.status.replaceAll("_", " ")}
                    </span>
                  </td>
                  <td className="row-actions">
                    <button className="icon-button" type="button" aria-label={`Edit ${bus.busNumber}`} onClick={() => {
                      setEditingBus(bus);
                      setFormError("");
                      setDialogOpen(true);
                    }}><Pencil size={15} /></button>
                    <button className="icon-button danger-action" type="button" aria-label={`Delete ${bus.busNumber}`} disabled={deleteBus.isPending} onClick={() => {
                      if (window.confirm(`Remove bus ${bus.busNumber} from this campus?`)) deleteBus.mutate(bus.id);
                    }}><Trash2 size={15} /></button>
                  </td>
                </tr>
              ))}
              {!busesQuery.isLoading && visibleBuses.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    {buses.length === 0 ? "No buses configured yet. Add a bus to get started." : "No buses match your search."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="table-footer"><span>{visibleBuses.length} buses shown</span></footer>
      </section>
      {dialogOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDialogOpen(false);
        }}>
          <form className="action-dialog" onSubmit={submitBus}>
            <h2>{editingBus ? "Edit bus" : "Add bus"}</h2>
            <label>Bus number<input name="busNumber" required maxLength={40} defaultValue={editingBus?.busNumber ?? ""} placeholder="BUS-13" /></label>
            <label>
              Route
              <select name="routeId" defaultValue={editingBus?.routeId ?? ""}>
                <option value="">Unassigned</option>
                {routes.filter((route) => route.status === "ACTIVE").map((route) => (
                  <option value={route.id} key={route.id}>{route.name}</option>
                ))}
              </select>
            </label>
            <label>Registration number<input name="registrationNumber" maxLength={40} defaultValue={editingBus?.registrationNumber ?? ""} placeholder="Optional" /></label>
            <label>Driver<input name="driverName" maxLength={160} defaultValue={editingBus?.driverName ?? ""} placeholder="Optional" /></label>
            <label>Capacity<input name="capacity" type="number" min="1" defaultValue={editingBus?.capacity ?? 48} required /></label>
            <label>
              Status
              <select name="status" defaultValue={editingBus?.status ?? "IN_SERVICE"}>
                <option value="IN_SERVICE">In service</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="OUT_OF_SERVICE">Out of service</option>
              </select>
            </label>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="dialog-actions">
              <button className="button button-secondary" type="button" onClick={() => { setDialogOpen(false); setEditingBus(null); }}>Cancel</button>
              <button className="button button-primary" type="submit" disabled={createBus.isPending || updateBus.isPending}>
                {createBus.isPending || updateBus.isPending ? "Saving…" : editingBus ? "Save changes" : "Add bus"}
              </button>
            </div>
          </form>
        </div>
      )}
      {routeDialogOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !createRoute.isPending) setRouteDialogOpen(false);
        }}>
          <form className="action-dialog" onSubmit={submitRoute}>
            <h2>Add transport route</h2>
            <label>Route code<input name="code" required maxLength={40} /></label>
            <label>Name<input name="name" required maxLength={160} /></label>
            <label>Start point<input name="startPoint" maxLength={200} /></label>
            <label>End point<input name="endPoint" maxLength={200} /></label>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="dialog-actions">
              <button className="button button-secondary" type="button" onClick={() => setRouteDialogOpen(false)}>Cancel</button>
              <button className="button button-primary" type="submit" disabled={createRoute.isPending}>{createRoute.isPending ? "Saving…" : "Create route"}</button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
