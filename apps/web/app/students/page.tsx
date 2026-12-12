"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, MoreHorizontal, Search } from "lucide-react";
import { AppShell } from "../../components/app-shell";
import { ApiError, api } from "../../lib/api";
import { useAuthStore } from "../../lib/auth-store";

const EMPTY_PROGRAMS: Awaited<ReturnType<typeof api.programs>>["items"] = [];

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

export default function StudentsPage() {
  const session = useAuthStore((state) => state.session);
  const tenantId = session?.tenantId ?? "";
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const studentsQuery = useQuery({
    queryKey: ["students", tenantId, page, search],
    queryFn: () => api.students(tenantId, page, 20, search),
    enabled: Boolean(tenantId),
  });
  const programsQuery = useQuery({
    queryKey: ["programs", tenantId],
    queryFn: () => api.programs(tenantId),
    enabled: Boolean(tenantId),
  });
  const termsQuery = useQuery({
    queryKey: ["terms", tenantId],
    queryFn: () => api.terms(tenantId),
    enabled: Boolean(tenantId),
  });
  const students = studentsQuery.data?.items ?? [];
  const programs = programsQuery.data?.items ?? EMPTY_PROGRAMS;
  const terms = termsQuery.data?.items ?? [];
  const programById = useMemo(
    () => new Map(programs.map((program) => [program.id, program.name])),
    [programs]
  );
  const createStudent = useMutation({
    mutationFn: api.createStudent,
    onSuccess: async (student) => {
      await queryClient.invalidateQueries({ queryKey: ["students", tenantId] });
      setDialogOpen(false);
      setFormError("");
      setNotice(`${student.displayName} added to the student directory.`);
    },
    onError: (reason) => setFormError(errorMessage(reason, "Unable to add this student.")),
  });

  function toggleAll() {
    setSelected(
      selected.length === students.length && students.length > 0
        ? []
        : students.map((student) => student.id)
    );
  }

  function exportStudents() {
    const csv = [
      ["roll_number", "name", "email", "program", "status"].map(csvCell).join(","),
      ...students.map((student) =>
        [
          student.rollNumber,
          student.displayName,
          student.email,
          programById.get(student.programId) ?? "",
          student.admissionStatus,
        ].map(csvCell).join(",")
      ),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "students.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function submitStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    createStudent.mutate({
      displayName: String(form.get("displayName") ?? "").trim(),
      email: String(form.get("email") ?? "").trim(),
      rollNumber: String(form.get("rollNumber") ?? "").trim(),
      programId: String(form.get("programId") ?? ""),
      admissionTermId: String(form.get("admissionTermId") ?? ""),
    });
  }

  const loadError = studentsQuery.error || programsQuery.error || termsQuery.error;
  const hasPages = (studentsQuery.data?.totalPages ?? 0) > 1;

  return (
    <AppShell>
      <div className="page-heading">
        <div><p className="eyebrow">People</p><h1>Students</h1></div>
        <button
          className="button button-primary"
          type="button"
          onClick={() => {
            setFormError("");
            setNotice("");
            setDialogOpen(true);
          }}
          disabled={!tenantId || programs.length === 0 || terms.length === 0}
        >
          Add student
        </button>
      </div>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      {!tenantId && <p className="form-error" role="status">Sign in to manage students.</p>}
      {tenantId && loadError && (
        <p className="form-error" role="alert">
          {errorMessage(loadError, "Unable to load student data.")}
        </p>
      )}
      {tenantId && (programs.length === 0 || terms.length === 0) && !loadError && (
        <p className="form-error" role="status">
          Add an academic program and term before creating student records.
        </p>
      )}
      <section className="data-panel">
        <div className="table-toolbar">
          <label className="table-search">
            <Search size={16} />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
                setSelected([]);
              }}
              placeholder="Search students…"
            />
          </label>
          {selected.length > 0 && <span className="bulk-label">{selected.length} selected</span>}
          <button
            className="button button-secondary"
            type="button"
            onClick={exportStudents}
            disabled={students.length === 0}
          >
            <Download size={16} /> Export page
          </button>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    checked={students.length > 0 && selected.length === students.length}
                    onChange={toggleAll}
                    aria-label="Select all students on page"
                  />
                </th>
                <th>Roll number</th><th>Student</th><th>Program</th><th>Status</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.id}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selected.includes(student.id)}
                      onChange={() => setSelected((value) =>
                        value.includes(student.id)
                          ? value.filter((id) => id !== student.id)
                          : [...value, student.id]
                      )}
                      aria-label={`Select ${student.displayName}`}
                    />
                  </td>
                  <td><strong>{student.rollNumber}</strong></td>
                  <td>
                    <a className="student-link" href={`/students/${student.id}`}>
                      <span className="student-avatar">{student.displayName.charAt(0)}</span>
                      <div><strong>{student.displayName}</strong><small>{student.email}</small></div>
                    </a>
                  </td>
                  <td>{programById.get(student.programId) ?? "Unassigned"}</td>
                  <td><span className={`status-badge ${student.admissionStatus.toLowerCase()}`}>{student.admissionStatus}</span></td>
                  <td>
                    <button
                      className="icon-button"
                      type="button"
                      aria-label={`Actions for ${student.displayName}`}
                      onClick={() => setNotice(`${student.displayName} · ${student.email}`)}
                    >
                      <MoreHorizontal size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {!studentsQuery.isLoading && students.length === 0 && (
                <tr><td colSpan={6}>No students match this search.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="table-footer">
          <span>
            {studentsQuery.isLoading ? "Loading students…" : `${students.length} shown of ${studentsQuery.data?.total ?? 0} students`}
          </span>
          <div>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => setPage((value) => Math.max(0, value - 1))}
              disabled={page === 0 || studentsQuery.isLoading}
            >
              Previous
            </button>
            <span>Page {page + 1} of {studentsQuery.data?.totalPages ?? 1}</span>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => setPage((value) => value + 1)}
              disabled={!hasPages || page + 1 >= (studentsQuery.data?.totalPages ?? 1) || studentsQuery.isLoading}
            >
              Next
            </button>
          </div>
        </footer>
      </section>
      {dialogOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDialogOpen(false);
        }}>
          <form className="action-dialog" onSubmit={submitStudent}>
            <h2>Add student</h2>
            <label>Name<input name="displayName" required maxLength={200} /></label>
            <label>Email<input name="email" type="email" required maxLength={320} /></label>
            <label>Roll number<input name="rollNumber" required maxLength={64} /></label>
            <label>
              Program
              <select name="programId" required defaultValue="">
                <option value="" disabled>Select a program</option>
                {programs.map((program) => <option value={program.id} key={program.id}>{program.code} · {program.name}</option>)}
              </select>
            </label>
            <label>
              Admission term
              <select name="admissionTermId" required defaultValue="">
                <option value="" disabled>Select a term</option>
                {terms.map((term) => <option value={term.id} key={term.id}>{term.name}</option>)}
              </select>
            </label>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="dialog-actions">
              <button className="button button-secondary" type="button" onClick={() => setDialogOpen(false)}>Cancel</button>
              <button className="button button-primary" type="submit" disabled={createStudent.isPending}>
                {createStudent.isPending ? "Saving…" : "Create student"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
