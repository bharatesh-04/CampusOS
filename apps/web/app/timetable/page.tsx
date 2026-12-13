"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { AppShell } from "../../components/app-shell";
import { ApiError, api, type TimetableSlot } from "../../lib/api";
import { useAuthStore } from "../../lib/auth-store";

const EMPTY_SECTIONS: Awaited<ReturnType<typeof api.sections>>["items"] = [];
const EMPTY_ROOMS: Awaited<ReturnType<typeof api.rooms>>["items"] = [];
const EMPTY_FACULTY: Awaited<ReturnType<typeof api.faculty>>["items"] = [];
const EMPTY_SLOTS: TimetableSlot[] = [];
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const FIRST_HOUR = 8;
const HOURS_VISIBLE = 9;
const HOUR_HEIGHT = 64;

function message(error: unknown) {
  return error instanceof ApiError ? error.message : "The timetable operation failed.";
}

function localDateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function dateTimeInput(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

export default function TimetablePage() {
  const session = useAuthStore((state) => state.session);
  const tenantId = session?.tenantId ?? "";
  const queryClient = useQueryClient();
  const [termId, setTermId] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<TimetableSlot | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [generationConflicts, setGenerationConflicts] = useState<TimetableSlot[]>([]);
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
  const slots = timetableQuery.data?.items ?? EMPTY_SLOTS;
  const sections = sectionsQuery.data?.items ?? EMPTY_SECTIONS;
  const rooms = roomsQuery.data?.items ?? EMPTY_ROOMS;
  const faculty = facultyQuery.data?.items ?? EMPTY_FACULTY;
  const sectionById = useMemo(() => new Map(sections.map((item) => [item.id, item.code])), [sections]);
  const roomById = useMemo(() => new Map(rooms.map((item) => [item.id, `${item.code} · ${item.name}`])), [rooms]);
  const facultyById = useMemo(() => new Map(faculty.map((item) => [item.id, item.displayName])), [faculty]);
  const weekDays = useMemo(() => {
    const monday = new Date();
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) + weekOffset * 7);
    return DAY_NAMES.map((_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      return date;
    });
  }, [weekOffset]);
  const eventsByDay = useMemo(() => {
    const events: Array<Array<{ slot: TimetableSlot; top: number; height: number }>> =
      weekDays.map(() => []);
    for (const slot of slots) {
      const start = new Date(slot.startsAt);
      const dayIndex = (start.getDay() + 6) % 7;
      const day = weekDays[dayIndex];
      if (!day
        || start.getFullYear() !== day.getFullYear()
        || start.getMonth() !== day.getMonth()
        || start.getDate() !== day.getDate()) continue;

      const startMinutes = start.getHours() * 60 + start.getMinutes();
      const end = new Date(slot.endsAt);
      const endMinutes = startMinutes + (end.getTime() - start.getTime()) / 60_000;
      const visibleStart = Math.max(startMinutes, FIRST_HOUR * 60);
      const visibleEnd = Math.min(endMinutes, (FIRST_HOUR + HOURS_VISIBLE) * 60);
      if (visibleEnd <= visibleStart) continue;

      events[dayIndex].push({
        slot,
        top: ((visibleStart - FIRST_HOUR * 60) / 60) * HOUR_HEIGHT,
        height: Math.max(28, ((visibleEnd - visibleStart) / 60) * HOUR_HEIGHT - 4),
      });
    }
    return events;
  }, [slots, weekDays]);
  const invalidateSlots = () => queryClient.invalidateQueries({ queryKey: ["timetable", tenantId] });
  const finishSlotSave = async (slot: TimetableSlot, action: "published" | "updated") => {
    await invalidateSlots();
    setDialogOpen(false);
    setEditingSlot(null);
    setNotice(`Slot for ${sectionById.get(slot.sectionId) ?? "section"} was ${action}.`);
  };
  const createSlot = useMutation({
    mutationFn: api.createTimetableSlot,
    onSuccess: (slot) => finishSlotSave(slot, "published"),
    onError: (error) => setFormError(message(error)),
  });
  const updateSlot = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof api.updateTimetableSlot>[1] }) =>
      api.updateTimetableSlot(id, body),
    onSuccess: (slot) => finishSlotSave(slot, "updated"),
    onError: (error) => setFormError(message(error)),
  });
  const generate = useMutation({
    mutationFn: api.generateTimetable,
    onSuccess: async (results) => {
      await invalidateSlots();
      const conflicts = results.filter((slot) => slot.conflictExplanation).length;
      setGenerationConflicts(results.filter((slot) => slot.conflictExplanation));
      const created = results.length - conflicts;
      setNotice(`Generated ${created} timetable slot${created === 1 ? "" : "s"}${conflicts ? `; ${conflicts} conflict${conflicts === 1 ? "" : "s"} need attention` : ""}.`);
    },
    onError: (error) => setNotice(message(error)),
  });

  function submitSlot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const start = new Date(String(form.get("startsAt")));
    const end = new Date(String(form.get("endsAt")));
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      setFormError("Choose a valid start and end time; the end must be later.");
      return;
    }
    const body = {
      termId: activeTermId,
      sectionId: String(form.get("sectionId") ?? ""),
      roomId: String(form.get("roomId") ?? ""),
      facultyId: String(form.get("facultyId") ?? ""),
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
    };
    if (editingSlot?.id) updateSlot.mutate({ id: editingSlot.id, body });
    else createSlot.mutate(body);
  }

  const loadError = termsQuery.error || timetableQuery.error || sectionsQuery.error || roomsQuery.error || facultyQuery.error;
  const saving = createSlot.isPending || updateSlot.isPending;
  const weekLabel = `${weekDays[0].toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${weekDays[4].toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;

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
              setGenerationConflicts([]);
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
          <select value={activeTermId} onChange={(event) => {
            setGenerationConflicts([]);
            setTermId(event.target.value);
          }}>
            <option value="" disabled>Select a term</option>
            {terms.map((term) => <option key={term.id} value={term.id}>{term.name}</option>)}
          </select>
        </label>
      </section>
      {terms.length === 0 && !termsQuery.isLoading && !loadError && (
        <p className="form-error" role="status">Create an academic term before managing timetable slots.</p>
      )}
      <section className="feature-toolbar timetable-toolbar">
        <div className="timetable-week-controls">
          <button className="button button-secondary" type="button" aria-label="Previous week" onClick={() => setWeekOffset((offset) => offset - 1)}>‹</button>
          <strong>{weekLabel}</strong>
          <button className="button button-secondary" type="button" aria-label="Next week" onClick={() => setWeekOffset((offset) => offset + 1)}>›</button>
          <button className="button button-secondary" type="button" onClick={() => setWeekOffset(0)}>Today</button>
        </div>
      </section>
      <div className="timetable-calendar-scroll">
        <section className="calendar timetable" aria-label="Weekly timetable">
          <div className="calendar-head">
            <div aria-hidden="true" />
            {weekDays.map((day, index) => (
              <div key={day.toISOString()}>
                {DAY_NAMES[index]} <strong>{day.getDate()}</strong>
              </div>
            ))}
          </div>
          <div className="calendar-body">
            <div className="time-column">
              {Array.from({ length: HOURS_VISIBLE }, (_, index) => (
                <span key={index}>{`${FIRST_HOUR + index}:00`}</span>
              ))}
            </div>
            {weekDays.map((day, dayIndex) => (
              <div className="day-column" key={day.toISOString()}>
                {Array.from({ length: HOURS_VISIBLE }, (_, index) => (
                  <div className="timetable-grid-slot" key={index} aria-hidden="true" />
                ))}
                {eventsByDay[dayIndex].map(({ slot, top, height }) => (
                  <button
                    className={`timetable-event${slot.conflictExplanation ? " conflict" : ""}`}
                    key={slot.id ?? `${slot.sectionId}-${slot.startsAt}`}
                    type="button"
                    style={{ top, height }}
                    onClick={() => {
                      if (slot.id) {
                        setEditingSlot(slot);
                        setFormError("");
                        setDialogOpen(true);
                      }
                    }}
                    disabled={!slot.id}
                    title={slot.conflictExplanation ?? "Select to edit this slot"}
                  >
                    <strong>{sectionById.get(slot.sectionId) ?? "Section"}</strong>
                    <span>{new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(new Date(slot.startsAt))} · {roomById.get(slot.roomId) ?? "Room"}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </section>
      </div>
      {generationConflicts.length > 0 && (
        <section className="timetable-conflicts" aria-label="Auto-generation conflicts">
          <h2>Conflicts to resolve</h2>
          {generationConflicts.map((slot, index) => (
            <p key={`${slot.sectionId}-${slot.startsAt}-${index}`}>
              {sectionById.get(slot.sectionId) ?? "Section"} · {localDateTime(slot.startsAt)} — {slot.conflictExplanation}
            </p>
          ))}
        </section>
      )}
      <section className="data-panel">
        <div className="table-scroll">
          <table>
            <thead><tr><th>Section</th><th>Date and time</th><th>Room</th><th>Faculty</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {slots.map((slot) => (
                <tr key={slot.id ?? `${slot.sectionId}-${slot.startsAt}`}>
                  <td><strong>{sectionById.get(slot.sectionId) ?? slot.sectionId}</strong></td>
                  <td>{localDateTime(slot.startsAt)} – {new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(new Date(slot.endsAt))}</td>
                  <td>{roomById.get(slot.roomId) ?? slot.roomId}</td>
                  <td>{facultyById.get(slot.facultyId) ?? slot.facultyId}</td>
                  <td><span className={`status-badge ${slot.status.toLowerCase()}`}>{slot.status}</span>{slot.conflictExplanation && <small className="form-error">{slot.conflictExplanation}</small>}</td>
                  <td>{slot.id && <button className="button button-secondary" type="button" onClick={() => {
                    setEditingSlot(slot);
                    setFormError("");
                    setDialogOpen(true);
                  }}>Edit</button>}</td>
                </tr>
              ))}
              {!timetableQuery.isLoading && slots.length === 0 && <tr><td colSpan={6}>No timetable slots exist for this term.</td></tr>}
            </tbody>
          </table>
        </div>
        <footer className="table-footer">
          <span>{timetableQuery.isLoading ? "Loading timetable…" : `${slots.length} slots shown`}</span>
        </footer>
      </section>
      {dialogOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !saving) {
            setDialogOpen(false);
            setEditingSlot(null);
          }
        }}>
          <form className="action-dialog" onSubmit={submitSlot}>
            <h2>{editingSlot ? "Edit timetable slot" : "Add timetable slot"}</h2>
            <label>Section<select name="sectionId" required defaultValue={editingSlot?.sectionId ?? ""}><option value="" disabled>Select a section</option>{sections.map((section) => <option key={section.id} value={section.id}>{section.code}</option>)}</select></label>
            <label>Room<select name="roomId" required defaultValue={editingSlot?.roomId ?? ""}><option value="" disabled>Select a room</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.code} · {room.name}</option>)}</select></label>
            <label>Faculty<select name="facultyId" required defaultValue={editingSlot?.facultyId ?? ""}><option value="" disabled>Select faculty</option>{faculty.map((person) => <option key={person.id} value={person.id}>{person.displayName}</option>)}</select></label>
            <label>Starts<input name="startsAt" type="datetime-local" required defaultValue={editingSlot ? dateTimeInput(editingSlot.startsAt) : ""} /></label>
            <label>Ends<input name="endsAt" type="datetime-local" required defaultValue={editingSlot ? dateTimeInput(editingSlot.endsAt) : ""} /></label>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="dialog-actions">
              <button className="button button-secondary" type="button" onClick={() => {
                setDialogOpen(false);
                setEditingSlot(null);
              }} disabled={saving}>Cancel</button>
              <button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : editingSlot ? "Save changes" : "Create slot"}</button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
