"use client";

import { useMemo, useState } from "react";
import { Download, MoreHorizontal, Search } from "lucide-react";
import { AppShell } from "../../components/app-shell";

const demoStudents = [
  { id: "1", roll: "STU000001", name: "Ananya Rao", email: "ananya@demo.campusos.local", program: "Computer Science", status: "ACTIVE" },
  { id: "2", roll: "STU000002", name: "Arjun Mehta", email: "arjun@demo.campusos.local", program: "Mechanical", status: "ACTIVE" },
  { id: "3", roll: "STU000003", name: "Meera Singh", email: "meera@demo.campusos.local", program: "Commerce", status: "ACTIVE" },
  { id: "4", roll: "STU000004", name: "Kabir Shah", email: "kabir@demo.campusos.local", program: "Physics", status: "LEAVE" },
];

export default function StudentsPage() {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const students = useMemo(
    () => demoStudents.filter((student) =>
      `${student.name} ${student.roll} ${student.email}`
        .toLowerCase()
        .includes(search.toLowerCase())),
    [search]
  );

  function toggleAll() {
    setSelected(selected.length === students.length ? [] : students.map((student) => student.id));
  }

  function exportStudents() {
    const csv = [
      "roll_number,name,email,program,status",
      ...students.map((student) => [
        student.roll,
        student.name,
        student.email,
        student.program,
        student.status,
      ].join(",")),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "students.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell>
      <div className="page-heading">
        <div><p className="eyebrow">People</p><h1>Students</h1></div>
        <button className="button button-primary" type="button" onClick={() => setDialogOpen(true)}>Add student</button>
      </div>
      <section className="data-panel">
        <div className="table-toolbar">
          <label className="table-search">
            <Search size={16} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search students…" />
          </label>
          {selected.length > 0 && <span className="bulk-label">{selected.length} selected</span>}
          <button className="button button-secondary" type="button" onClick={exportStudents}><Download size={16} /> Export</button>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th><input type="checkbox" checked={selected.length === students.length && students.length > 0} onChange={toggleAll} aria-label="Select all" /></th>
                <th>Roll number</th><th>Student</th><th>Program</th><th>Status</th><th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.id}>
                  <td><input type="checkbox" checked={selected.includes(student.id)} onChange={() => setSelected((value) => value.includes(student.id) ? value.filter((id) => id !== student.id) : [...value, student.id])} aria-label={`Select ${student.name}`} /></td>
                  <td><strong>{student.roll}</strong></td>
                  <td><a className="student-link" href={`/students/${student.id}`}><span className="student-avatar">{student.name.charAt(0)}</span><div><strong>{student.name}</strong><small>{student.email}</small></div></a></td>
                  <td>{student.program}</td>
                  <td><span className={`status-badge ${student.status.toLowerCase()}`}>{student.status}</span></td>
                  <td><button className="icon-button" type="button" aria-label={`Actions for ${student.name}`} onClick={() => setNotice(`Actions opened for ${student.name}.`)}><MoreHorizontal size={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <footer className="table-footer"><span>{students.length} of 500 students</span><div><button className="button button-secondary" type="button" disabled>Previous</button><button className="button button-secondary" type="button">Next</button></div></footer>
      </section>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      {dialogOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDialogOpen(false);
        }}>
          <form className="action-dialog" onSubmit={(event) => {
            event.preventDefault();
            setDialogOpen(false);
            setNotice("Student draft created.");
          }}>
            <h2>Add student</h2>
            <label>Name<input name="name" required /></label>
            <label>Email<input name="email" type="email" required /></label>
            <label>Roll number<input name="roll" required /></label>
            <label>Program<select><option>Computer Science</option><option>Mechanical</option><option>Commerce</option></select></label>
            <div className="dialog-actions"><button className="button button-secondary" type="button" onClick={() => setDialogOpen(false)}>Cancel</button><button className="button button-primary" type="submit">Create student</button></div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
