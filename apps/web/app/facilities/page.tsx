"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "../../components/app-shell";
import { ApiError, api } from "../../lib/api";
import { useAuthStore } from "../../lib/auth-store";

type FacilityDialog = "building" | "room" | "equipment" | null;

function message(error: unknown) {
  return error instanceof ApiError ? error.message : "The facility could not be saved.";
}

export default function FacilitiesPage() {
  const session = useAuthStore((state) => state.session);
  const tenantId = session?.tenantId ?? "";
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<FacilityDialog>(null);
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const buildingsQuery = useQuery({
    queryKey: ["buildings", tenantId],
    queryFn: () => api.buildings(tenantId),
    enabled: Boolean(tenantId),
  });
  const roomsQuery = useQuery({
    queryKey: ["rooms", tenantId],
    queryFn: () => api.rooms(tenantId),
    enabled: Boolean(tenantId),
  });
  const equipmentQuery = useQuery({
    queryKey: ["equipment", tenantId],
    queryFn: () => api.equipment(tenantId),
    enabled: Boolean(tenantId),
  });
  const buildings = buildingsQuery.data?.items ?? [];
  const rooms = roomsQuery.data?.items ?? [];
  const equipment = equipmentQuery.data?.items ?? [];
  const invalidateFacilityData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["buildings", tenantId] }),
      queryClient.invalidateQueries({ queryKey: ["rooms", tenantId] }),
      queryClient.invalidateQueries({ queryKey: ["equipment", tenantId] }),
    ]);
  };
  const createBuilding = useMutation({
    mutationFn: api.createBuilding,
    onSuccess: async (building) => {
      await invalidateFacilityData();
      setDialog(null);
      setNotice(`${building.name} was added.`);
    },
    onError: (error) => setFormError(message(error)),
  });
  const createRoom = useMutation({
    mutationFn: api.createRoom,
    onSuccess: async (room) => {
      await invalidateFacilityData();
      setDialog(null);
      setNotice(`Room ${room.code} was added.`);
    },
    onError: (error) => setFormError(message(error)),
  });
  const createEquipment = useMutation({
    mutationFn: api.createEquipment,
    onSuccess: async (item) => {
      await invalidateFacilityData();
      setDialog(null);
      setNotice(`${item.name} was added to the equipment register.`);
    },
    onError: (error) => setFormError(message(error)),
  });

  function openDialog(next: Exclude<FacilityDialog, null>) {
    setFormError("");
    setNotice("");
    setDialog(next);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (dialog === "building") {
      createBuilding.mutate({
        code: String(form.get("code") ?? "").trim(),
        name: String(form.get("name") ?? "").trim(),
        address: String(form.get("address") ?? "").trim(),
      });
    } else if (dialog === "room") {
      createRoom.mutate({
        buildingId: String(form.get("buildingId") ?? ""),
        code: String(form.get("code") ?? "").trim(),
        name: String(form.get("name") ?? "").trim(),
        roomType: String(form.get("roomType") ?? ""),
        capacity: Number(form.get("capacity")),
        floor: form.get("floor") === "" ? null : Number(form.get("floor")),
        status: "ACTIVE",
      });
    } else if (dialog === "equipment") {
      createEquipment.mutate({
        roomId: String(form.get("roomId") ?? "") || null,
        assetTag: String(form.get("assetTag") ?? "").trim(),
        name: String(form.get("name") ?? "").trim(),
        category: String(form.get("category") ?? "").trim(),
        status: "AVAILABLE",
      });
    }
  }

  const dataError = buildingsQuery.error || roomsQuery.error || equipmentQuery.error;
  const saving = createBuilding.isPending || createRoom.isPending || createEquipment.isPending;

  return (
    <AppShell>
      <div className="page-heading">
        <div><p className="eyebrow">Campus operations</p><h1>Facilities</h1></div>
        <div className="button-row">
          <button className="button button-secondary" type="button" onClick={() => openDialog("building")}>Add building</button>
          <button className="button button-primary" type="button" onClick={() => openDialog("room")} disabled={!tenantId || buildings.length === 0}>Add room</button>
          <button className="button button-secondary" type="button" onClick={() => openDialog("equipment")} disabled={!tenantId}>Add equipment</button>
        </div>
      </div>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      {!tenantId && <p className="form-error" role="status">Sign in to manage campus facilities.</p>}
      {tenantId && dataError && <p className="form-error" role="alert">{message(dataError)}</p>}
      {tenantId && buildings.length === 0 && !buildingsQuery.isLoading && !dataError && (
        <p className="form-error" role="status">Add a building before creating rooms.</p>
      )}
      <section className="kpi-grid">
        <article className="kpi-card"><span>Buildings</span><strong>{buildingsQuery.data?.total ?? "—"}</strong><small>In this campus</small></article>
        <article className="kpi-card"><span>Rooms</span><strong>{roomsQuery.data?.total ?? "—"}</strong><small>{rooms.filter((room) => room.status === "ACTIVE").length} active on this page</small></article>
        <article className="kpi-card"><span>Equipment</span><strong>{equipmentQuery.data?.total ?? "—"}</strong><small>{equipment.filter((item) => item.status !== "AVAILABLE").length} unavailable on this page</small></article>
      </section>
      <section className="admin-grid" style={{ marginTop: 16 }}>
        <article className="panel">
          <header><div><p className="panel-eyebrow">Campus locations</p><h2>Buildings</h2></div></header>
          <div className="admin-list">
            {buildings.map((building) => (
              <div key={building.id}><strong>{building.name}</strong><span>{building.code}{building.address ? ` · ${building.address}` : ""}</span></div>
            ))}
            {!buildingsQuery.isLoading && buildings.length === 0 && <p>No buildings have been added.</p>}
          </div>
        </article>
        <article className="panel">
          <header><div><p className="panel-eyebrow">Spaces</p><h2>Rooms</h2></div></header>
          <div className="admin-list">
            {rooms.map((room) => (
              <div key={room.id}><strong>{room.code} · {room.name}</strong><span>{room.roomType} · Capacity {room.capacity} · {room.status}</span></div>
            ))}
            {!roomsQuery.isLoading && rooms.length === 0 && <p>No rooms have been added.</p>}
          </div>
        </article>
        <article className="panel">
          <header><div><p className="panel-eyebrow">Asset register</p><h2>Equipment</h2></div></header>
          <div className="admin-list">
            {equipment.map((item) => (
              <div key={item.id}><strong>{item.name}</strong><span>{item.assetTag} · {item.category} · {item.status}</span></div>
            ))}
            {!equipmentQuery.isLoading && equipment.length === 0 && <p>No equipment has been registered.</p>}
          </div>
        </article>
      </section>
      {dialog && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !saving) setDialog(null);
        }}>
          <form className="action-dialog" onSubmit={submit}>
            <h2>{dialog === "building" ? "Add building" : dialog === "room" ? "Add room" : "Add equipment"}</h2>
            {dialog === "building" && <>
              <label>Building code<input name="code" required maxLength={32} /></label>
              <label>Name<input name="name" required maxLength={160} /></label>
              <label>Address<input name="address" maxLength={300} /></label>
            </>}
            {dialog === "room" && <>
              <label>Building<select name="buildingId" required defaultValue=""><option value="" disabled>Select a building</option>{buildings.map((building) => <option key={building.id} value={building.id}>{building.name}</option>)}</select></label>
              <label>Room code<input name="code" required maxLength={32} /></label>
              <label>Name<input name="name" required maxLength={160} /></label>
              <label>Room type<select name="roomType" required defaultValue=""><option value="" disabled>Select a type</option>{["CLASSROOM", "LABORATORY", "MEETING_ROOM", "AUDITORIUM", "OFFICE", "OTHER"].map((type) => <option key={type}>{type}</option>)}</select></label>
              <label>Capacity<input name="capacity" type="number" min="1" defaultValue="30" required /></label>
              <label>Floor<input name="floor" type="number" /></label>
            </>}
            {dialog === "equipment" && <>
              <label>Room<select name="roomId" defaultValue=""><option value="">Unassigned</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.code} · {room.name}</option>)}</select></label>
              <label>Asset tag<input name="assetTag" required maxLength={64} /></label>
              <label>Name<input name="name" required maxLength={160} /></label>
              <label>Category<input name="category" required maxLength={80} /></label>
            </>}
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="dialog-actions">
              <button className="button button-secondary" type="button" onClick={() => setDialog(null)} disabled={saving}>Cancel</button>
              <button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
