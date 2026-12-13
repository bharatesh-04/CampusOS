"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { AppShell } from "../../components/app-shell";
import { ApiError, api } from "../../lib/api";
import { useAuthStore } from "../../lib/auth-store";

const hours = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00"];
const hourHeight = 64;

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function localDateTimeValue(date: Date) {
  return `${localDateKey(date)}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function weekStartDate(offset: number) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7) + offset * 7);
  return date;
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

export default function BookingsPage() {
  const session = useAuthStore((state) => state.session);
  const tenantId = session?.tenantId ?? "";
  const queryClient = useQueryClient();
  const [selectedSlot, setSelectedSlot] = useState<Date | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [buildingFilter, setBuildingFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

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
  const bookingsQuery = useQuery({
    queryKey: ["bookings", tenantId, 100],
    queryFn: () => api.bookings(tenantId, 0, 100),
    enabled: Boolean(tenantId),
  });

  const buildings = buildingsQuery.data?.items ?? [];
  const rooms = (roomsQuery.data?.items ?? []).filter((room) => room.status === "ACTIVE");
  const filteredRooms = rooms.filter(
    (room) => !buildingFilter || room.buildingId === buildingFilter
  );
  const roomById = new Map(rooms.map((room) => [room.id, room]));
  const confirmedBookings = (bookingsQuery.data?.items ?? []).filter(
    (booking) =>
      booking.status === "CONFIRMED" &&
      (!roomFilter || booking.roomId === roomFilter) &&
      (!buildingFilter || roomById.get(booking.roomId)?.buildingId === buildingFilter)
  );

  const weekStart = useMemo(() => weekStartDate(weekOffset), [weekOffset]);
  const days = useMemo(
    () =>
      Array.from({ length: 5 }, (_, index) => {
        const date = new Date(weekStart);
        date.setDate(weekStart.getDate() + index);
        return {
          key: localDateKey(date),
          label: new Intl.DateTimeFormat("en", { weekday: "short" }).format(date),
          date: String(date.getDate()).padStart(2, "0"),
        };
      }),
    [weekStart]
  );
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 4);
  const sameMonth = weekStart.getMonth() === weekEnd.getMonth()
    && weekStart.getFullYear() === weekEnd.getFullYear();
  const weekLabel = sameMonth
    ? `${new Intl.DateTimeFormat("en", { month: "long", day: "numeric" }).format(weekStart)}–${new Intl.DateTimeFormat("en", { day: "numeric", year: "numeric" }).format(weekEnd)}`
    : `${new Intl.DateTimeFormat("en", { month: "long", day: "numeric" }).format(weekStart)} – ${new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" }).format(weekEnd)}`;

  const createBooking = useMutation({
    mutationFn: api.createBooking,
    onSuccess: async (booking) => {
      await queryClient.invalidateQueries({ queryKey: ["bookings", tenantId, 100] });
      setDialogOpen(false);
      setFormError("");
      setNotice(
        booking.status === "CONFIRMED"
          ? "Room booked and confirmed."
          : `Booking created with status ${booking.status}.`
      );
    },
    onError: (reason) => {
      setFormError(errorMessage(reason, "Unable to book this room."));
    },
  });
  const cancelBooking = useMutation({
    mutationFn: api.deleteBooking,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["bookings", tenantId, 100] });
      setNotice("Booking cancelled and the room was released.");
    },
    onError: (reason) => setFormError(errorMessage(reason, "Unable to cancel this booking.")),
  });

  function openBookingDialog() {
    const start = selectedSlot ?? (() => {
      const nextHour = new Date();
      nextHour.setMinutes(0, 0, 0);
      if (nextHour.getTime() <= Date.now()) {
        nextHour.setHours(nextHour.getHours() + 1);
      }
      return nextHour;
    })();
    setStartsAt(localDateTimeValue(start));
    setEndsAt(localDateTimeValue(new Date(start.getTime() + 60 * 60 * 1000)));
    setSelectedRoomId(filteredRooms[0]?.id ?? "");
    setFormError("");
    setNotice("");
    setDialogOpen(true);
  }

  function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    if (!selectedRoomId) {
      setFormError("Choose a room before booking.");
      return;
    }
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      setFormError("The end time must be after the start time.");
      return;
    }
    if (start.getTime() <= Date.now()) {
      setFormError("Choose a start time in the future.");
      return;
    }
    const title = String(form.get("title") ?? "").trim();
    if (!title) {
      setFormError("Enter a title for this booking.");
      return;
    }
    createBooking.mutate({
      roomId: selectedRoomId,
      title,
      purpose: String(form.get("purpose") ?? "").trim() || undefined,
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
    });
  }

  const calendarEvents = confirmedBookings.flatMap((booking) => {
    const start = new Date(booking.startsAt);
    const dayIndex = days.findIndex((day) => day.key === localDateKey(start));
    const startOffset = start.getHours() - 8 + start.getMinutes() / 60;
    const duration = (new Date(booking.endsAt).getTime() - start.getTime()) / 3_600_000;
    if (dayIndex < 0 || startOffset < 0 || startOffset >= hours.length || duration <= 0) {
      return [];
    }
    const top = 8 + startOffset * hourHeight;
    const height = Math.max(28, Math.min(duration * hourHeight - 8, hours.length * hourHeight - top));
    const room = roomById.get(booking.roomId);
    return [{
      booking,
      dayIndex,
      style: { top: `${top}px`, height: `${height}px` },
      roomLabel: room ? room.code : "Room",
    }];
  });

  const loadError =
    buildingsQuery.error || roomsQuery.error || bookingsQuery.error;

  return (
    <AppShell>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Facilities</p>
          <h1>Room bookings</h1>
        </div>
        <button
          className="button button-primary"
          type="button"
          onClick={openBookingDialog}
          disabled={!tenantId || roomsQuery.isLoading || filteredRooms.length === 0}
        >
          <Plus size={16} /> Book a room
        </button>
      </div>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      {formError && !dialogOpen && <p className="form-error" role="alert">{formError}</p>}
      {!tenantId && <p className="form-error" role="status">Sign in to view and book campus rooms.</p>}
      {tenantId && loadError && (
        <p className="form-error" role="alert">
          {errorMessage(loadError, "Unable to load room booking data.")}
        </p>
      )}
      {tenantId && !roomsQuery.isLoading && rooms.length === 0 && (
        <p className="panel">No active rooms are available to book yet.</p>
      )}
      <section className="feature-toolbar" aria-label="Booking filters">
        <button
          className="icon-button"
          type="button"
          aria-label="Previous week"
          onClick={() => setWeekOffset((value) => value - 1)}
        >
          <ChevronLeft size={16} />
        </button>
        <button
          className="icon-button"
          type="button"
          aria-label="Next week"
          onClick={() => setWeekOffset((value) => value + 1)}
        >
          <ChevronRight size={16} />
        </button>
        <strong>{weekLabel}</strong>
        <label>
          Building
          <select
            value={buildingFilter}
            onChange={(event) => {
              setBuildingFilter(event.target.value);
              setRoomFilter("");
            }}
          >
            <option value="">All buildings</option>
            {buildings.map((building) => (
              <option value={building.id} key={building.id}>{building.name}</option>
            ))}
          </select>
        </label>
        <label>
          Room
          <select value={roomFilter} onChange={(event) => setRoomFilter(event.target.value)}>
            <option value="">All rooms</option>
            {filteredRooms.map((room) => (
              <option value={room.id} key={room.id}>{room.code}</option>
            ))}
          </select>
        </label>
      </section>
      <section className="calendar" aria-label="Weekly room calendar">
        <div className="calendar-head">
          <div />
          {days.map((day) => (
            <div key={day.key}><span>{day.label}</span><strong>{day.date}</strong></div>
          ))}
        </div>
        <div className="calendar-body">
          <div className="time-column">
            {hours.map((hour) => <span key={hour}>{hour}</span>)}
          </div>
          {days.map((day, dayIndex) => (
            <div className="day-column" key={day.key}>
              {hours.map((hour, hourIndex) => {
                const slot = new Date(`${day.key}T${hour}:00`);
                const isSelected = selectedSlot?.getTime() === slot.getTime();
                return (
                  <button
                    type="button"
                    key={hour}
                    className={isSelected ? "slot selected" : "slot"}
                    aria-label={`Select ${day.label} ${hour}`}
                    onClick={() => setSelectedSlot(slot)}
                  />
                );
              })}
              {calendarEvents.filter((event) => event.dayIndex === dayIndex).map((event) => (
                <article
                  className="calendar-event"
                  style={event.style}
                  key={event.booking.id}
                  title={`${event.booking.title} · ${event.roomLabel}`}
                >
                  <strong>{event.booking.title}</strong>
                  <span>{event.roomLabel}</span>
                </article>
              ))}
            </div>
          ))}
        </div>
      </section>
      <section className="data-panel" style={{ marginTop: 16 }}>
        <div className="table-toolbar">
          <strong>Confirmed bookings</strong>
          {bookingsQuery.isLoading && <span>Loading bookings…</span>}
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Booking</th><th>Room</th><th>Starts</th><th>Ends</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {confirmedBookings.map((booking) => {
                const room = roomById.get(booking.roomId);
                return (
                  <tr key={booking.id}>
                    <td><strong>{booking.title}</strong></td>
                    <td>{room ? `${room.code} · ${room.name}` : "Room unavailable"}</td>
                    <td>{new Date(booking.startsAt).toLocaleString()}</td>
                    <td>{new Date(booking.endsAt).toLocaleString()}</td>
                    <td><span className="status-badge">{booking.status}</span></td>
                    <td>
                      <button
                        className="icon-button danger-action"
                        type="button"
                        aria-label={`Cancel ${booking.title}`}
                        disabled={cancelBooking.isPending}
                        onClick={() => {
                          if (window.confirm(`Cancel booking "${booking.title}"?`)) cancelBooking.mutate(booking.id);
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {!bookingsQuery.isLoading && confirmedBookings.length === 0 && (
                <tr><td colSpan={6}>No confirmed bookings match these filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="table-footer">
          <span>{confirmedBookings.length} confirmed bookings</span>
        </footer>
      </section>
      {dialogOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDialogOpen(false);
        }}>
          <form className="action-dialog" onSubmit={submitBooking}>
            <h2>Book a room</h2>
            <label>
              Room
              <select
                name="roomId"
                required
                value={selectedRoomId}
                onChange={(event) => setSelectedRoomId(event.target.value)}
              >
                {filteredRooms.map((room) => (
                  <option value={room.id} key={room.id}>{room.code} · {room.name} (capacity {room.capacity})</option>
                ))}
              </select>
            </label>
            <label>Title<input name="title" required maxLength={200} placeholder="Meeting or event name" /></label>
            <label>Purpose<input name="purpose" maxLength={1000} placeholder="Optional details" /></label>
            <label>
              Starts
              <input
                name="startsAt"
                type="datetime-local"
                required
                value={startsAt}
                onChange={(event) => setStartsAt(event.target.value)}
              />
            </label>
            <label>
              Ends
              <input
                name="endsAt"
                type="datetime-local"
                required
                value={endsAt}
                onChange={(event) => setEndsAt(event.target.value)}
              />
            </label>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="dialog-actions">
              <button className="button button-secondary" type="button" onClick={() => setDialogOpen(false)}>Cancel</button>
              <button className="button button-primary" type="submit" disabled={createBooking.isPending}>
                {createBooking.isPending ? "Booking…" : "Book now"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
