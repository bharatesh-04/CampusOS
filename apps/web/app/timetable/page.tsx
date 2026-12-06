"use client";

import { useState } from "react";
import { AlertTriangle, Plus } from "lucide-react";
import { AppShell } from "../../components/app-shell";

const slots = [
  { day: 0, start: 1, span: 2, title: "Data Structures", room: "A-101", faculty: "Dr. Rao", conflict: false },
  { day: 1, start: 3, span: 1, title: "Database Systems", room: "B-204", faculty: "Prof. Iyer", conflict: false },
  { day: 3, start: 2, span: 2, title: "Operating Systems", room: "C-103", faculty: "Dr. Nair", conflict: true },
];
const days = ["Mon 1", "Tue 2", "Wed 3", "Thu 4", "Fri 5"];
const hours = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00"];

export default function TimetablePage() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState("");
  return (
    <AppShell>
      <div className="page-heading">
        <div><p className="eyebrow">Academics</p><h1>Timetable</h1></div>
        <div className="button-row"><button className="button button-secondary" type="button" onClick={() => setNotice("Timetable generation queued.")}>Auto-generate</button><button className="button button-primary" type="button" onClick={() => setDialogOpen(true)}><Plus size={16} /> Add slot</button></div>
      </div>
      <section className="feature-toolbar">
        <label>Term<select><option>Fall 2026</option></select></label>
        <label>Department<select><option>Computer Science</option></select></label>
        <label>View<select><option>Week</option><option>Day</option></select></label>
      </section>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      {dialogOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDialogOpen(false);
        }}>
          <form className="action-dialog" onSubmit={(event) => {
            event.preventDefault();
            setDialogOpen(false);
            setNotice("Timetable slot draft added.");
          }}>
            <h2>Add timetable slot</h2>
            <label>Course<select><option>Data Structures</option><option>Database Systems</option><option>Operating Systems</option></select></label>
            <label>Room<select><option>A-101</option><option>B-204</option><option>C-103</option></select></label>
            <label>Faculty<select><option>Dr. Rao</option><option>Prof. Iyer</option><option>Dr. Nair</option></select></label>
            <label>Time<select><option>09:00–10:00</option><option>10:00–11:00</option><option>11:00–12:00</option></select></label>
            <div className="dialog-actions"><button className="button button-secondary" type="button" onClick={() => setDialogOpen(false)}>Cancel</button><button className="button button-primary" type="submit">Add slot</button></div>
          </form>
        </div>
      )}
      <section className="calendar timetable" aria-label="Academic timetable">
        <div className="calendar-head">{["", ...days].map((day) => <div key={day}><span>{day.split(" ")[0]}</span>{day.includes(" ") && <strong>{day.split(" ")[1]}</strong>}</div>)}</div>
        <div className="calendar-body">
          <div className="time-column">{hours.map((hour) => <span key={hour}>{hour}</span>)}</div>
          {days.map((day, dayIndex) => (
            <div className="day-column" key={day}>
              {hours.map((hour) => <button type="button" className="slot" key={hour} aria-label={`${day} ${hour}`} onClick={() => setDialogOpen(true)} />)}
              {slots.filter((slot) => slot.day === dayIndex).map((slot) => (
                <article className={`timetable-event ${slot.conflict ? "conflict" : ""}`} style={{ top: `calc(${slot.start * 64 + 8}px)`, height: `${slot.span * 64 - 12}px` }} key={slot.title}>
                  {slot.conflict && <AlertTriangle size={13} />}
                  <strong>{slot.title}</strong><span>{slot.room} · {slot.faculty}</span>
                </article>
              ))}
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
