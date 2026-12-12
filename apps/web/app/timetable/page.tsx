"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { AppShell } from "../../components/app-shell";
import { ApiError, api } from "../../lib/api";
import { useAuthStore } from "../../lib/auth-store";

const EMPTY_SECTIONS: Awaited<ReturnType<typeof api.sections>>["items"] = [];
const EMPTY_ROOMS: Awaited<ReturnType<typeof api.rooms>>["items"] = [];
const EMPTY_FACULTY: Awaited<ReturnType<typeof api.faculty>>["items"] = [];

function message(error: unknown) {
  return error instanceof ApiError ? error.message : "The timetable operation failed.";
}

function localDateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function TimetablePage() {
  const session = useAuthStore((state) => state.session);
  const tenantId = session?.tenantId ?? "";
  const queryClient = useQueryClient();
  const [termId, setTermId] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const termsQuery = useQuery({
    queryKey: ["terms", tenantId],
    queryFn: () => api.terms(tenantId),
    enabled: Boolean(tenantId),
  });
  const terms = termsQuery.data?.items ?? [];
  const activeTermId = termId || terms[0]?.id || "";
  const timetableQuery = useQuery({
    queryKey: ["timetable", tenantId, activeTermId],
    queryFn: () => api.timetable(tenantId, activeTermId),
    enabled: Boolean(tenantId),
  });
  const sectionsQuery = useQuery({
    queryKey: ["sections", tenantId],
    queryFn: () => api.sections(tenantId),
    enabled: Boolean(tenantId),
  });
  const roomsQuery = useQuery({
    queryKey: ["rooms", tenantId],
    queryFn: () => api.rooms(tenantId),
    enabled: Boolean(tenantId),
  });
  const facultyQuery = useQuery({
    queryKey: ["faculty", tenantId, "timetable"],
    queryFn: () => api.faculty(tenantId),
    enabled: Boolean(tenantId),
  });
  const slots = timetableQuery.data?.items ?? [];
  const sections = sectionsQuery.data?.items ?? EMPTY_SECTIONS;
  const rooms = roomsQuery.data?.items ?? EMPTY_ROOMS;
  const faculty = facultyQuery.data?.items ?? EMPTY_FACULTY;
  const sectionById = useMemo(() => new Map(sections.map((item) => [item.id, item.code])), [sections]);
  const roomById = useMemo(() => new Map(rooms.map((item) => [item.id, `${item.code} · ${item.name}`])), [rooms]);
  const facultyById = useMemo(() => new Map(faculty.map((item) => [item.id, item.displayName])), [faculty]);
  const invalidateSlots = () => queryClient.invalidateQueries({ queryKey: ["timetable", tenantId] });
  const createSlot = useMutation({
    mutationFn: api.createTimetableSlot,
    onSuccess: async (slot) => {
      await invalidateSlots();
      setDialogOpen(false);
      setNotice(`Slot for ${sectionById.get(slot.sectionId) ?? "section"} was published.`);
    },
    onError: (error) => setFormError(message(error)),
  });
  const generate = useMutation({
    mutationFn: api.generateTimetable,
    onSuccess: async (results) => {
      await invalidateSlots();
      const conflicts = results.filter((slot) => slot.conflictExplanation).length;
      const created = results.length - conflicts;
      setNotice(`Generated ${created} timetable slot${created === 1 ? "" : "s"}${conflicts ? `; ${conflicts} conflict${conflicts === 1 ? "" : "s"} need attention` : ""}.`);
    },
    onError: (error) => setNotice(message(error)),
  });

  function submitSlot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    createSlot.mutate({
      termId: activeTermId,
      sectionId: String(form.get("sectionId") ?? ""),
      roomId: String(form.get("roomId") ?? ""),
      facultyId: String(form.get("facultyId") ?? ""),
      startsAt: new Date(String(form.get("startsAt"))).toISOString(),
      endsAt: new Date(String(form.get("endsAt"))).toISOString(),
    });
  }

  const loadError = termsQuery.error || timetableQuery.error || sectionsQuery.error || roomsQuery.error || facultyQuery.error;
  const saving = createSlot.isPending;

  return (
    <AppShell>
      <div className="page-heading">
        <div><p className="eyebrow">Academics</p><h1>Timetable</h1></div>
        <div className="button-row">
          <button
            className="button button-secondary"
            type="button"
            onClick={() => {
              setNotice("");
              generate.mutate({
                termId: activeTermId,
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
              });
            }}
            disabled={!activeTermId || generate.isPending}
          >
            {generate.isPending ? "Generating…" : "Auto-generate"}
          </button>
          <button className="button button-primary" type="button" onClick={() => {
            setFormError("");
            setDialogOpen(true);
          }} disabled={!activeTermId || sections.length === 0 || rooms.length === 0 || faculty.length === 0}>
            <Plus size={16} /> Add slot
          </button>
        </div>
      </div>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      {!tenantId && <p className="form-error" role="status">Sign in to manage timetables.</p>}
      {tenantId && loadError && <p className="form-error" role="alert">{message(loadError)}</p>}
      <section className="feature-toolbar">
        <label>Term
          <select value={activeTermId} onChange={(event) => setTermId(event.target.value)}>
            <option value="" disabled>Select a term</option>
            {terms.map((term) => <option key={term.id} value={term.id}>{term.name}</option>)}
          </select>
        </label>
      </section>
      {terms.length === 0 && !termsQuery.isLoading && !loadError && (
        <p className="form-error" role="status">Create an academic term before managing timetable slots.</p>
      )}
      <section className="data-panel">
        <div className="table-scroll">
          <table>
            <thead><tr><th>Section</th><th>Date and time</th><th>Room</th><th>Faculty</th><th>Status</th></tr></thead>
            <tbody>
              {slots.map((slot) => (
                <tr key={slot.id ?? `${slot.sectionId}-${slot.startsAt}`}>
                  <td><strong>{sectionById.get(slot.sectionId) ?? slot.sectionId}</strong></td>
                  <td>{localDateTime(slot.startsAt)} – {new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(new Date(slot.endsAt))}</td>
                  <td>{roomById.get(slot.roomId) ?? slot.roomId}</td>
                  <td>{facultyById.get(slot.facultyId) ?? slot.facultyId}</td>
                  <td><span className={`status-badge ${slot.status.toLowerCase()}`}>{slot.status}</span>{slot.conflictExplanation && <small className="form-error">{slot.conflictExplanation}</small>}</td>
                </tr>
              ))}
              {!timetableQuery.isLoading && slots.length === 0 && <tr><td colSpan={5}>No timetable slots exist for this term.</td></tr>}
            </tbody>
          </table>
        </div>
        <footer className="table-footer">
          <span>{timetableQuery.isLoading ? "Loading timetable…" : `${slots.length} slots shown`}</span>
        </footer>
      </section>
      {dialogOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !saving) setDialogOpen(false);
        }}>
          <form className="action-dialog" onSubmit={submitSlot}>
            <h2>Add timetable slot</h2>
            <label>Section<select name="sectionId" required defaultValue=""><option value="" disabled>Select a section</option>{sections.map((section) => <option key={section.id} value={section.id}>{section.code}</option>)}</select></label>
            <label>Room<select name="roomId" required defaultValue=""><option value="" disabled>Select a room</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.code} · {room.name}</option>)}</select></label>
            <label>Faculty<select name="facultyId" required defaultValue=""><option value="" disabled>Select faculty</option>{faculty.map((person) => <option key={person.id} value={person.id}>{person.displayName}</option>)}</select></label>
            <label>Starts<input name="startsAt" type="datetime-local" required /></label>
            <label>Ends<input name="endsAt" type="datetime-local" required /></label>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="dialog-actions">
              <button className="button button-secondary" type="button" onClick={() => setDialogOpen(false)} disabled={saving}>Cancel</button>
              <button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : "Create slot"}</button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
