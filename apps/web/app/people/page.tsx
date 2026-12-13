"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { AppShell } from "../../components/app-shell";
import { ApiError, api } from "../../lib/api";
import type { Faculty, Staff } from "../../lib/api";
import { useAuthStore } from "../../lib/auth-store";

const EMPTY_DEPARTMENTS: Awaited<ReturnType<typeof api.departments>>["items"] = [];

function message(error: unknown) {
  return error instanceof ApiError ? error.message : "The person could not be saved.";
}

export default function PeoplePage() {
  const session = useAuthStore((state) => state.session);
  const tenantId = session?.tenantId ?? "";
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [personType, setPersonType] = useState<"FACULTY" | "STAFF">("FACULTY");
  const [editing, setEditing] = useState<{ type: "FACULTY"; person: Faculty } | { type: "STAFF"; person: Staff } | null>(null);
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const facultyQuery = useQuery({
    queryKey: ["faculty", tenantId, search],
    queryFn: () => api.faculty(tenantId, 0, 100, search),
    enabled: Boolean(tenantId),
  });
  const staffQuery = useQuery({
    queryKey: ["staff", tenantId, search],
    queryFn: () => api.staff(tenantId, 0, 100, search),
    enabled: Boolean(tenantId),
  });
  const departmentsQuery = useQuery({
    queryKey: ["departments", tenantId],
    queryFn: () => api.departments(tenantId),
    enabled: Boolean(tenantId),
  });
  const faculty = (facultyQuery.data?.items ?? []).filter(
    (person) => !departmentFilter || person.departmentId === departmentFilter
  );
  const staff = (staffQuery.data?.items ?? []).filter(
    (person) => !departmentFilter || person.departmentId === departmentFilter
  );
  const departments = departmentsQuery.data?.items ?? EMPTY_DEPARTMENTS;
  const departmentNames = useMemo(
    () => new Map(departments.map((department) => [department.id, department.name])),
    [departments]
  );
  const invalidatePeople = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["faculty", tenantId] }),
      queryClient.invalidateQueries({ queryKey: ["staff", tenantId] }),
    ]);
  };
  const createFaculty = useMutation({
    mutationFn: api.createFaculty,
    onSuccess: async (person) => {
      await invalidatePeople();
      setDialogOpen(false);
      setNotice(`${person.displayName} was added to faculty.`);
    },
    onError: (error) => setFormError(message(error)),
  });
  const createStaff = useMutation({
    mutationFn: api.createStaff,
    onSuccess: async (person) => {
      await invalidatePeople();
      setDialogOpen(false);
      setNotice(`${person.displayName} was added to staff.`);
    },
    onError: (error) => setFormError(message(error)),
  });
  const updateFaculty = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof api.updateFaculty>[1] }) =>
      api.updateFaculty(id, body),
    onSuccess: async (person) => {
      await invalidatePeople();
      setDialogOpen(false);
      setEditing(null);
      setNotice(`${person.displayName} was updated.`);
    },
    onError: (error) => setFormError(message(error)),
  });
  const updateStaff = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof api.updateStaff>[1] }) =>
      api.updateStaff(id, body),
    onSuccess: async (person) => {
      await invalidatePeople();
      setDialogOpen(false);
      setEditing(null);
      setNotice(`${person.displayName} was updated.`);
    },
    onError: (error) => setFormError(message(error)),
  });
  const deleteFaculty = useMutation({
    mutationFn: api.deleteFaculty,
    onSuccess: async () => { await invalidatePeople(); setNotice("Faculty record removed."); },
    onError: (error) => setFormError(message(error)),
  });
  const deleteStaff = useMutation({
    mutationFn: api.deleteStaff,
    onSuccess: async () => { await invalidatePeople(); setNotice("Staff record removed."); },
    onError: (error) => setFormError(message(error)),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const common = {
      email: String(form.get("email") ?? "").trim(),
      displayName: String(form.get("displayName") ?? "").trim(),
      employeeNumber: String(form.get("employeeNumber") ?? "").trim(),
    };
    if (personType === "FACULTY") {
      const body = {
        ...common,
        departmentId: String(form.get("departmentId") ?? ""),
        designation: String(form.get("designation") ?? "").trim(),
      };
      if (editing?.type === "FACULTY") updateFaculty.mutate({ id: editing.person.id, body });
      else createFaculty.mutate(body);
    } else {
      const body = {
        ...common,
        departmentId: String(form.get("departmentId") ?? "") || undefined,
        roleTitle: String(form.get("roleTitle") ?? "").trim(),
      };
      if (editing?.type === "STAFF") updateStaff.mutate({ id: editing.person.id, body });
      else createStaff.mutate(body);
    }
  }

  function editFaculty(person: Faculty) {
    setEditing({ type: "FACULTY", person });
    setPersonType("FACULTY");
    setFormError("");
    setDialogOpen(true);
  }

  function editStaff(person: Staff) {
    setEditing({ type: "STAFF", person });
    setPersonType("STAFF");
    setFormError("");
    setDialogOpen(true);
  }

  const loadError = facultyQuery.error || staffQuery.error || departmentsQuery.error;
  const saving = createFaculty.isPending || createStaff.isPending || updateFaculty.isPending || updateStaff.isPending;

  return (
    <AppShell>
      <div className="page-heading">
        <div><p className="eyebrow">Community</p><h1>People</h1></div>
        <button className="button button-primary" type="button" onClick={() => {
          setFormError("");
          setNotice("");
          setEditing(null);
          setPersonType("FACULTY");
          setDialogOpen(true);
        }} disabled={!tenantId}>Add person</button>
      </div>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      {formError && !dialogOpen && <p className="form-error" role="alert">{formError}</p>}
      {!tenantId && <p className="form-error" role="status">Sign in to manage people.</p>}
      {tenantId && loadError && <p className="form-error" role="alert">{message(loadError)}</p>}
      <section className="feature-toolbar" aria-label="People directory filters">
        <label className="table-search">
          <span className="sr-only">Search faculty and staff</span>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search names, emails, or employee numbers…"
          />
        </label>
        <label>
          Department
          <select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}>
            <option value="">All departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>{department.name}</option>
            ))}
          </select>
        </label>
      </section>
      <section className="admin-grid" style={{ marginTop: 16 }}>
        <article className="panel">
          <header><div><p className="panel-eyebrow">Directory</p><h2>Faculty <span>({faculty.length})</span></h2></div></header>
          <div className="admin-list">
            {faculty.map((person) => (
              <div className="directory-row" key={person.id}>
                <span><strong>{person.displayName}</strong><small>{person.designation || "Faculty"} · {departmentNames.get(person.departmentId) ?? "Department"} · {person.email}</small></span>
                <span className="row-actions">
                  <button className="icon-button" type="button" aria-label={`Edit ${person.displayName}`} onClick={() => editFaculty(person)}><Pencil size={15} /></button>
                  <button className="icon-button danger-action" type="button" aria-label={`Delete ${person.displayName}`} disabled={deleteFaculty.isPending} onClick={() => {
                    if (window.confirm(`Remove ${person.displayName} from faculty?`)) deleteFaculty.mutate(person.id);
                  }}><Trash2 size={15} /></button>
                </span>
              </div>
            ))}
            {!facultyQuery.isLoading && faculty.length === 0 && <p>No faculty match these filters.</p>}
          </div>
        </article>
        <article className="panel">
          <header><div><p className="panel-eyebrow">Directory</p><h2>Staff <span>({staff.length})</span></h2></div></header>
          <div className="admin-list">
            {staff.map((person) => (
              <div className="directory-row" key={person.id}>
                <span><strong>{person.displayName}</strong><small>{person.roleTitle || "Staff"} · {person.departmentId ? departmentNames.get(person.departmentId) ?? "Department" : "No department"} · {person.email}</small></span>
                <span className="row-actions">
                  <button className="icon-button" type="button" aria-label={`Edit ${person.displayName}`} onClick={() => editStaff(person)}><Pencil size={15} /></button>
                  <button className="icon-button danger-action" type="button" aria-label={`Delete ${person.displayName}`} disabled={deleteStaff.isPending} onClick={() => {
                    if (window.confirm(`Remove ${person.displayName} from staff?`)) deleteStaff.mutate(person.id);
                  }}><Trash2 size={15} /></button>
                </span>
              </div>
            ))}
            {!staffQuery.isLoading && staff.length === 0 && <p>No staff match these filters.</p>}
          </div>
        </article>
        <article className="panel">
          <header><div><p className="panel-eyebrow">Directory status</p><h2>Guardians</h2></div></header>
          <div className="admin-list"><p>Guardian directory management is not available in the current API.</p></div>
        </article>
      </section>
      {dialogOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !saving) setDialogOpen(false);
        }}>
          <form className="action-dialog" onSubmit={submit}>
            <h2>Add person</h2>
            <label>
              Directory
              <select value={personType} onChange={(event) => setPersonType(event.target.value as "FACULTY" | "STAFF")}>
                <option value="FACULTY">Faculty</option><option value="STAFF">Staff</option>
              </select>
            </label>
            <label>Name<input name="displayName" required maxLength={200} defaultValue={editing?.person.displayName ?? ""} /></label>
            <label>Email<input name="email" type="email" required maxLength={320} defaultValue={editing?.person.email ?? ""} /></label>
            <label>Employee number<input name="employeeNumber" required maxLength={64} defaultValue={editing?.person.employeeNumber ?? ""} /></label>
            {personType === "FACULTY" ? (
              <>
                <label>Department<select name="departmentId" required defaultValue={editing?.type === "FACULTY" ? editing.person.departmentId : ""}><option value="" disabled>Select a department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
                <label>Designation<input name="designation" maxLength={120} defaultValue={editing?.type === "FACULTY" ? editing.person.designation ?? "" : ""} /></label>
              </>
            ) : (
              <>
                <label>Department<select name="departmentId" defaultValue={editing?.type === "STAFF" ? editing.person.departmentId ?? "" : ""}><option value="">No department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
                <label>Role title<input name="roleTitle" maxLength={120} defaultValue={editing?.type === "STAFF" ? editing.person.roleTitle ?? "" : ""} /></label>
              </>
            )}
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="dialog-actions">
              <button className="button button-secondary" type="button" onClick={() => { setDialogOpen(false); setEditing(null); }} disabled={saving}>Cancel</button>
              <button className="button button-primary" type="submit" disabled={saving || (personType === "FACULTY" && departments.length === 0)}>
                {saving ? "Saving…" : editing ? "Save changes" : "Create person"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
