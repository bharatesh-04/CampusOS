"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { AppShell } from "../../components/app-shell";
import { ApiError, api } from "../../lib/api";
import type { Building, Equipment, Room } from "../../lib/api";
import { useAuthStore } from "../../lib/auth-store";

type FacilityDialog = "building" | "room" | "equipment" | null;
type EditingFacility =
  | { kind: "building"; record: Building }
  | { kind: "room"; record: Room }
  | { kind: "equipment"; record: Equipment };

function message(error: unknown) {
  return error instanceof ApiError ? error.message : "The facility could not be saved.";
}

export default function FacilitiesPage() {
  const session = useAuthStore((state) => state.session);
  const tenantId = session?.tenantId ?? "";
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<FacilityDialog>(null);
  const [editing, setEditing] = useState<EditingFacility | null>(null);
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
  const updateBuilding = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof api.updateBuilding>[1] }) =>
      api.updateBuilding(id, body),
    onSuccess: async (building) => {
      await invalidateFacilityData();
      setDialog(null);
      setEditing(null);
      setNotice(`${building.name} was updated.`);
    },
    onError: (error) => setFormError(message(error)),
  });
  const updateRoom = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof api.updateRoom>[1] }) =>
      api.updateRoom(id, body),
    onSuccess: async (room) => {
      await invalidateFacilityData();
      setDialog(null);
      setEditing(null);
      setNotice(`Room ${room.code} was updated.`);
    },
    onError: (error) => setFormError(message(error)),
  });
  const updateEquipment = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof api.updateEquipment>[1] }) =>
      api.updateEquipment(id, body),
    onSuccess: async (item) => {
      await invalidateFacilityData();
      setDialog(null);
      setEditing(null);
      setNotice(`${item.name} was updated.`);
    },
    onError: (error) => setFormError(message(error)),
  });
  const deleteBuilding = useMutation({
    mutationFn: api.deleteBuilding,
    onSuccess: async () => { await invalidateFacilityData(); setNotice("Building removed."); },
    onError: (error) => setFormError(message(error)),
  });
  const deleteRoom = useMutation({
    mutationFn: api.deleteRoom,
    onSuccess: async () => { await invalidateFacilityData(); setNotice("Room removed."); },
    onError: (error) => setFormError(message(error)),
  });
  const deleteEquipment = useMutation({
    mutationFn: api.deleteEquipment,
    onSuccess: async () => { await invalidateFacilityData(); setNotice("Equipment removed."); },
    onError: (error) => setFormError(message(error)),
  });

  function openDialog(next: Exclude<FacilityDialog, null>) {
    setFormError("");
    setNotice("");
    setEditing(null);
    setDialog(next);
  }

  function editFacility(record: EditingFacility) {
    setFormError("");
    setNotice("");
    setEditing(record);
    setDialog(record.kind);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (dialog === "building") {
      const body = {
        code: String(form.get("code") ?? "").trim(),
        name: String(form.get("name") ?? "").trim(),
        address: String(form.get("address") ?? "").trim(),
      };
      if (editing?.kind === "building") updateBuilding.mutate({ id: editing.record.id, body });
      else createBuilding.mutate(body);
    } else if (dialog === "room") {
      const body = {
        buildingId: String(form.get("buildingId") ?? ""),
        code: String(form.get("code") ?? "").trim(),
        name: String(form.get("name") ?? "").trim(),
        roomType: String(form.get("roomType") ?? ""),
        capacity: Number(form.get("capacity")),
        floor: form.get("floor") === "" ? null : Number(form.get("floor")),
        status: editing?.kind === "room" ? editing.record.status : "ACTIVE",
      };
      if (editing?.kind === "room") updateRoom.mutate({ id: editing.record.id, body });
      else createRoom.mutate(body);
    } else if (dialog === "equipment") {
      const body = {
        roomId: String(form.get("roomId") ?? "") || null,
        assetTag: String(form.get("assetTag") ?? "").trim(),
        name: String(form.get("name") ?? "").trim(),
        category: String(form.get("category") ?? "").trim(),
        status: editing?.kind === "equipment" ? editing.record.status : "AVAILABLE",
      };
      if (editing?.kind === "equipment") updateEquipment.mutate({ id: editing.record.id, body });
      else createEquipment.mutate(body);
    }
  }

  const dataError = buildingsQuery.error || roomsQuery.error || equipmentQuery.error;
  const saving = createBuilding.isPending || createRoom.isPending || createEquipment.isPending
    || updateBuilding.isPending || updateRoom.isPending || updateEquipment.isPending;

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
      {formError && !dialog && <p className="form-error" role="alert">{formError}</p>}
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
              <div className="directory-row" key={building.id}>
                <span><strong>{building.name}</strong><small>{building.code}{building.address ? ` · ${building.address}` : ""}</small></span>
                <span className="row-actions">
                  <button className="icon-button" type="button" aria-label={`Edit ${building.name}`} onClick={() => editFacility({ kind: "building", record: building })}><Pencil size={15} /></button>
                  <button className="icon-button danger-action" type="button" aria-label={`Delete ${building.name}`} onClick={() => {
                    if (window.confirm(`Remove building ${building.name}?`)) deleteBuilding.mutate(building.id);
                  }}><Trash2 size={15} /></button>
                </span>
              </div>
            ))}
            {!buildingsQuery.isLoading && buildings.length === 0 && <p>No buildings have been added.</p>}
          </div>
        </article>
        <article className="panel">
          <header><div><p className="panel-eyebrow">Spaces</p><h2>Rooms</h2></div></header>
          <div className="admin-list">
            {rooms.map((room) => (
              <div className="directory-row" key={room.id}>
                <span><strong>{room.code} · {room.name}</strong><small>{room.roomType} · Capacity {room.capacity} · {room.status}</small></span>
                <span className="row-actions">
                  <button className="icon-button" type="button" aria-label={`Edit room ${room.code}`} onClick={() => editFacility({ kind: "room", record: room })}><Pencil size={15} /></button>
                  <button className="icon-button danger-action" type="button" aria-label={`Delete room ${room.code}`} onClick={() => {
                    if (window.confirm(`Remove room ${room.code}?`)) deleteRoom.mutate(room.id);
                  }}><Trash2 size={15} /></button>
                </span>
              </div>
            ))}
            {!roomsQuery.isLoading && rooms.length === 0 && <p>No rooms have been added.</p>}
          </div>
        </article>
        <article className="panel">
          <header><div><p className="panel-eyebrow">Asset register</p><h2>Equipment</h2></div></header>
          <div className="admin-list">
            {equipment.map((item) => (
              <div className="directory-row" key={item.id}>
                <span><strong>{item.name}</strong><small>{item.assetTag} · {item.category} · {item.status}</small></span>
                <span className="row-actions">
                  <button className="icon-button" type="button" aria-label={`Edit ${item.name}`} onClick={() => editFacility({ kind: "equipment", record: item })}><Pencil size={15} /></button>
                  <button className="icon-button danger-action" type="button" aria-label={`Delete ${item.name}`} onClick={() => {
                    if (window.confirm(`Remove equipment ${item.name}?`)) deleteEquipment.mutate(item.id);
                  }}><Trash2 size={15} /></button>
                </span>
              </div>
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
            <h2>{editing ? `Edit ${dialog}` : dialog === "building" ? "Add building" : dialog === "room" ? "Add room" : "Add equipment"}</h2>
            {dialog === "building" && <>
              <label>Building code<input name="code" required maxLength={32} defaultValue={editing?.kind === "building" ? editing.record.code : ""} /></label>
              <label>Name<input name="name" required maxLength={160} defaultValue={editing?.kind === "building" ? editing.record.name : ""} /></label>
              <label>Address<input name="address" maxLength={300} defaultValue={editing?.kind === "building" ? editing.record.address ?? "" : ""} /></label>
            </>}
            {dialog === "room" && <>
              <label>Building<select name="buildingId" required defaultValue={editing?.kind === "room" ? editing.record.buildingId : ""}><option value="" disabled>Select a building</option>{buildings.map((building) => <option key={building.id} value={building.id}>{building.name}</option>)}</select></label>
              <label>Room code<input name="code" required maxLength={32} defaultValue={editing?.kind === "room" ? editing.record.code : ""} /></label>
              <label>Name<input name="name" required maxLength={160} defaultValue={editing?.kind === "room" ? editing.record.name : ""} /></label>
              <label>Room type<select name="roomType" required defaultValue={editing?.kind === "room" ? editing.record.roomType : ""}><option value="" disabled>Select a type</option>{["CLASSROOM", "LABORATORY", "MEETING_ROOM", "AUDITORIUM", "OFFICE", "OTHER"].map((type) => <option key={type}>{type}</option>)}</select></label>
              <label>Capacity<input name="capacity" type="number" min="1" defaultValue={editing?.kind === "room" ? editing.record.capacity : 30} required /></label>
              <label>Floor<input name="floor" type="number" defaultValue={editing?.kind === "room" ? editing.record.floor ?? "" : ""} /></label>
            </>}
            {dialog === "equipment" && <>
              <label>Room<select name="roomId" defaultValue={editing?.kind === "equipment" ? editing.record.roomId ?? "" : ""}><option value="">Unassigned</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.code} · {room.name}</option>)}</select></label>
              <label>Asset tag<input name="assetTag" required maxLength={64} defaultValue={editing?.kind === "equipment" ? editing.record.assetTag : ""} /></label>
              <label>Name<input name="name" required maxLength={160} defaultValue={editing?.kind === "equipment" ? editing.record.name : ""} /></label>
              <label>Category<input name="category" required maxLength={80} defaultValue={editing?.kind === "equipment" ? editing.record.category : ""} /></label>
            </>}
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="dialog-actions">
              <button className="button button-secondary" type="button" onClick={() => { setDialog(null); setEditing(null); }} disabled={saving}>Cancel</button>
              <button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Save"}</button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
