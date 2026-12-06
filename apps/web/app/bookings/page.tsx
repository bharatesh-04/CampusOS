"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { AppShell } from "../../components/app-shell";

const hours = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00"];
const days = [
  { label: "Mon", date: "01" },
  { label: "Tue", date: "02" },
  { label: "Wed", date: "03" },
  { label: "Thu", date: "04" },
  { label: "Fri", date: "05" },
];
const bookings = [
  { day: 0, start: 1, span: 2, title: "Physics 201", room: "A-101", status: "confirmed" },
  { day: 2, start: 2, span: 1, title: "Faculty meet", room: "B-204", status: "pending" },
  { day: 4, start: 4, span: 2, title: "Robotics lab", room: "C-Lab", status: "confirmed" },
];

export default function BookingsPage() {
  const [selected, setSelected] = useState<number | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState("");

  const weekLabel = weekOffset === 0
    ? "December 1–5, 2026"
    : weekOffset > 0
      ? `December ${1 + weekOffset * 7}–${5 + weekOffset * 7}, 2026`
      : `November ${24 + weekOffset * 7}–${28 + weekOffset * 7}, 2026`;

  return (
    <AppShell>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Facilities</p>
          <h1>Room bookings</h1>
        </div>
        <button className="button button-primary" type="button" onClick={() => setDialogOpen(true)}><Plus size={16} /> New booking</button>
      </div>
      <section className="feature-toolbar" aria-label="Booking filters">
        <button className="icon-button" type="button" aria-label="Previous week" onClick={() => setWeekOffset((value) => value - 1)}><ChevronLeft size={16} /></button>
        <button className="icon-button" type="button" aria-label="Next week" onClick={() => setWeekOffset((value) => value + 1)}><ChevronRight size={16} /></button>
        <strong>{weekLabel}</strong>
        <label>Building<select><option>All buildings</option><option>Science block</option></select></label>
        <label>Room<select><option>All rooms</option><option>A-101</option></select></label>
      </section>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      {dialogOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDialogOpen(false);
        }}>
          <form className="action-dialog" onSubmit={(event) => {
            event.preventDefault();
            setDialogOpen(false);
            setNotice(selected === null
              ? "Booking draft created. Select a slot before confirming."
              : "Booking draft created for the selected slot.");
          }}>
            <h2>New room booking</h2>
            <label>Title<input name="title" required placeholder="Meeting or event name" /></label>
            <label>Room<select name="room"><option>A-101</option><option>B-204</option><option>C-Lab</option></select></label>
            <label>Starts<input name="starts" type="datetime-local" required /></label>
            <label>Ends<input name="ends" type="datetime-local" required /></label>
            <div className="dialog-actions"><button className="button button-secondary" type="button" onClick={() => setDialogOpen(false)}>Cancel</button><button className="button button-primary" type="submit">Create draft</button></div>
          </form>
        </div>
      )}
      <section className="calendar" aria-label="Weekly room calendar">
        <div className="calendar-head">
          <div />
          {days.map((day) => (
            <div key={day.date}><span>{day.label}</span><strong>{day.date}</strong></div>
          ))}
        </div>
        <div className="calendar-body">
          <div className="time-column">
            {hours.map((hour) => <span key={hour}>{hour}</span>)}
          </div>
          {days.map((day, dayIndex) => (
            <div className="day-column" key={day.date}>
              {hours.map((hour, hourIndex) => (
                <button
                  type="button"
                  key={hour}
                  className={selected === dayIndex * 100 + hourIndex ? "slot selected" : "slot"}
                  aria-label={`Select ${day.label} ${hour}`}
                  onClick={() => setSelected(dayIndex * 100 + hourIndex)}
                />
              ))}
              {bookings.filter((item) => item.day === dayIndex).map((item) => (
                <article
                  className={`calendar-event ${item.status}`}
                  style={{ top: `calc(${item.start * 64 + 8}px)`, height: `${item.span * 64 - 12}px` }}
                  key={item.title}
                >
                  <strong>{item.title}</strong>
                  <span>{item.room}</span>
                </article>
              ))}
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
