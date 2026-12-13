"use client";

import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Pencil, Search, Trash2, Upload } from "lucide-react";
import { AppShell } from "../../components/app-shell";
import { ApiError, api } from "../../lib/api";
import type { Student, StudentImportResponse } from "../../lib/api";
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
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const [importReport, setImportReport] = useState<StudentImportResponse | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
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
  const programCodeById = useMemo(
    () => new Map(programs.map((program) => [program.id, program.code])),
    [programs]
  );
  const termCodeById = useMemo(
    () => new Map(terms.map((term) => [term.id, term.code])),
    [terms]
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
  const updateStudent = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof api.updateStudent>[1] }) =>
      api.updateStudent(id, body),
    onSuccess: async (student) => {
      await queryClient.invalidateQueries({ queryKey: ["students", tenantId] });
      setDialogOpen(false);
      setEditingStudent(null);
      setNotice(`${student.displayName} was updated.`);
    },
    onError: (reason) => setFormError(errorMessage(reason, "Unable to update this student.")),
  });
  const deleteStudent = useMutation({
    mutationFn: api.deleteStudent,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["students", tenantId] });
      setSelected([]);
      setNotice("Student removed from the directory.");
    },
    onError: (reason) => setFormError(errorMessage(reason, "Unable to remove this student.")),
  });
  const importStudents = useMutation({
    mutationFn: api.importStudents,
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["students", tenantId] });
      setImportReport(result);
      setNotice(`Import complete: ${result.accepted} accepted, ${result.rejected} rejected.`);
      setFormError("");
    },
    onError: (reason) => setFormError(errorMessage(reason, "Unable to import students.")),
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
      ["email", "display_name", "roll_number", "program_code", "term_code"].map(csvCell).join(","),
      ...students.map((student) =>
        [
          student.email,
          student.displayName,
          student.rollNumber,
          programCodeById.get(student.programId) ?? "",
          termCodeById.get(student.admissionTermId) ?? "",
        ].map(csvCell).join(",")
      ),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "students.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function downloadImportTemplate() {
    const csv = "email,display_name,roll_number,program_code,term_code\n";
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "students-import-template.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setNotice("");
    setFormError("");
    setImportReport(null);
    importStudents.mutate(file);
  }

  function submitStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      displayName: String(form.get("displayName") ?? "").trim(),
      email: String(form.get("email") ?? "").trim(),
      rollNumber: String(form.get("rollNumber") ?? "").trim(),
      programId: String(form.get("programId") ?? ""),
      admissionTermId: String(form.get("admissionTermId") ?? ""),
    };
    if (editingStudent) {
      updateStudent.mutate({ id: editingStudent.id, body });
    } else {
      createStudent.mutate(body);
    }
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
            setEditingStudent(null);
            setDialogOpen(true);
          }}
          disabled={!tenantId || programs.length === 0 || terms.length === 0}
        >
          Add student
        </button>
      </div>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      {formError && !dialogOpen && <p className="form-error" role="alert">{formError}</p>}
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
          <input
            ref={importInput}
            className="sr-only"
            type="file"
            accept=".csv,text/csv"
            aria-label="Choose student CSV file"
            onChange={handleImportFile}
          />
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
            onClick={() => importInput.current?.click()}
            disabled={!tenantId || importStudents.isPending}
          >
            <Upload size={16} /> {importStudents.isPending ? "Importing…" : "Import CSV"}
          </button>
          <button
            className="button button-secondary"
            type="button"
            onClick={exportStudents}
            disabled={students.length === 0}
          >
            <Download size={16} /> Export page
          </button>
          <button
            className="button button-secondary"
            type="button"
            onClick={downloadImportTemplate}
          >
            CSV template
          </button>
        </div>
        {importReport && importReport.errors.length > 0 && (
          <div className="form-error" role="status">
            <p>Rows needing attention:</p>
            <ul>
              {importReport.errors.slice(0, 10).map((error) => (
                <li key={`${error.row}-${error.field}`}>
                  Row {error.row}: {error.message}
                </li>
              ))}
            </ul>
            {importReport.errors.length > 10 && (
              <p>{importReport.errors.length - 10} more rows were rejected.</p>
            )}
          </div>
        )}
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
                      aria-label={`Edit ${student.displayName}`}
                      onClick={() => {
                        setEditingStudent(student);
                        setFormError("");
                        setDialogOpen(true);
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      className="icon-button danger-action"
                      type="button"
                      aria-label={`Delete ${student.displayName}`}
                      disabled={deleteStudent.isPending}
                      onClick={() => {
                        if (window.confirm(`Remove ${student.displayName} from the student directory?`)) {
                          deleteStudent.mutate(student.id);
                        }
                      }}
                    >
                      <Trash2 size={15} />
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
            <h2>{editingStudent ? "Edit student" : "Add student"}</h2>
            <label>Name<input name="displayName" required maxLength={200} defaultValue={editingStudent?.displayName ?? ""} /></label>
            <label>Email<input name="email" type="email" required maxLength={320} defaultValue={editingStudent?.email ?? ""} /></label>
            <label>Roll number<input name="rollNumber" required maxLength={64} defaultValue={editingStudent?.rollNumber ?? ""} /></label>
            <label>
              Program
              <select name="programId" required defaultValue={editingStudent?.programId ?? ""}>
                <option value="" disabled>Select a program</option>
                {programs.map((program) => <option value={program.id} key={program.id}>{program.code} · {program.name}</option>)}
              </select>
            </label>
            <label>
              Admission term
              <select name="admissionTermId" required defaultValue={editingStudent?.admissionTermId ?? ""}>
                <option value="" disabled>Select a term</option>
                {terms.map((term) => <option value={term.id} key={term.id}>{term.name}</option>)}
              </select>
            </label>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="dialog-actions">
              <button className="button button-secondary" type="button" onClick={() => { setDialogOpen(false); setEditingStudent(null); }}>Cancel</button>
              <button className="button button-primary" type="submit" disabled={createStudent.isPending || updateStudent.isPending}>
                {createStudent.isPending || updateStudent.isPending ? "Saving…" : editingStudent ? "Save changes" : "Create student"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
