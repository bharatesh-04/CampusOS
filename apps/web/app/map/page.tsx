"use client";

import { useQuery } from "@tanstack/react-query";
import { AppShell } from "../../components/app-shell";
import { CampusMap } from "../../components/campus-map";
import { ApiError, api } from "../../lib/api";
import { useAuthStore } from "../../lib/auth-store";

function message(error: unknown) {
  return error instanceof ApiError ? error.message : "Unable to load the campus map.";
}

export default function CampusMapPage() {
  const session = useAuthStore((state) => state.session);
  const tenantId = session?.tenantId ?? "";
  const buildingsQuery = useQuery({
    queryKey: ["buildings", tenantId],
    queryFn: () => api.buildings(tenantId),
    enabled: Boolean(tenantId),
  });
  const busesQuery = useQuery({
    queryKey: ["buses", tenantId],
    queryFn: () => api.buses(tenantId),
    enabled: Boolean(tenantId),
  });
  const buildings = buildingsQuery.data?.items ?? [];
  const buses = busesQuery.data?.items ?? [];
  const error = buildingsQuery.error || busesQuery.error;

  return (
    <AppShell>
      <div className="page-heading">
        <div><p className="eyebrow">Campus operations</p><h1>Campus map</h1></div>
      </div>
      {!tenantId && <p className="form-error" role="status">Sign in to view your campus map.</p>}
      {error && <p className="form-error" role="alert">{message(error)}</p>}
      <p className="map-disclaimer">
        This offline 3D-style schematic arranges your saved campus buildings for orientation. It is not a surveyed map;
        bus markers move on simulated routes and do not represent live GPS.
      </p>
      <CampusMap buildings={buildings} buses={buses} showAllBuses />
    </AppShell>
  );
}
