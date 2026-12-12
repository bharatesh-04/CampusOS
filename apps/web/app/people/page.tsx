"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "../../components/app-shell";
import { ApiError, api } from "../../lib/api";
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
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const facultyQuery = useQuery({
    queryKey: ["faculty", tenantId, search],
    queryFn: () => api.faculty(tenantId, 0, 100, search),
    enabled: Boolean(tenantId),
  });
  const staffQuery = useQuery({
    queryKey: ["staff", tenantId],
    queryFn: () => api.staff(tenantId),
    enabled: Boolean(tenantId),
  });
  const departmentsQuery = useQuery({
    queryKey: ["departments", tenantId],
    queryFn: () => api.departments(tenantId),
    enabled: Boolean(tenantId),
  });
  const faculty = facultyQuery.data?.items ?? [];
  const staff = staffQuery.data?.items ?? [];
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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const common = {
      email: String(form.get("email") ?? "").trim(),
      displayName: String(form.get("displayName") ?? "").trim(),
      employeeNumber: String(form.get("employeeNumber") ?? "").trim(),
    };
    if (personType === "FACULTY") {
      createFaculty.mutate({
        ...common,
        departmentId: String(form.get("departmentId") ?? ""),
        designation: String(form.get("designation") ?? "").trim(),
      });
    } else {
      createStaff.mutate({
        ...common,
        departmentId: String(form.get("departmentId") ?? "") || undefined,
        roleTitle: String(form.get("roleTitle") ?? "").trim(),
      });
    }
  }

  const filteredStaff = staff.filter((person) =>
    `${person.displayName} ${person.email} ${person.employeeNumber}`
      .toLowerCase().includes(search.toLowerCase())
  );
  const loadError = facultyQuery.error || staffQuery.error || departmentsQuery.error;
  const saving = createFaculty.isPending || createStaff.isPending;

  return (
    <AppShell>
      <div className="page-heading">
        <div><p className="eyebrow">Community</p><h1>People</h1></div>
        <button className="button button-primary" type="button" onClick={() => {
          setFormError("");
          setNotice("");
          setDialogOpen(true);
        }} disabled={!tenantId}>Add person</button>
      </div>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      {!tenantId && <p className="form-error" role="status">Sign in to manage people.</p>}
      {tenantId && loadError && <p className="form-error" role="alert">{message(loadError)}</p>}
      <label className="table-search">
        <span className="sr-only">Search faculty and staff</span>
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search faculty and staff…" />
      </label>
      <section className="admin-grid" style={{ marginTop: 16 }}>
        <article className="panel">
          <header><div><p className="panel-eyebrow">Directory</p><h2>Faculty <span>({facultyQuery.data?.total ?? 0})</span></h2></div></header>
          <div className="admin-list">
            {faculty.map((person) => (
              <div key={person.id}>
                <strong>{person.displayName}</strong>
                <span>{person.designation || "Faculty"} · {departmentNames.get(person.departmentId) ?? "Department"} · {person.email}</span>
              </div>
            ))}
            {!facultyQuery.isLoading && faculty.length === 0 && <p>No faculty match this search.</p>}
          </div>
        </article>
        <article className="panel">
          <header><div><p className="panel-eyebrow">Directory</p><h2>Staff <span>({staffQuery.data?.total ?? 0})</span></h2></div></header>
          <div className="admin-list">
            {filteredStaff.map((person) => (
              <div key={person.id}>
                <strong>{person.displayName}</strong>
                <span>{person.roleTitle || "Staff"} · {person.departmentId ? departmentNames.get(person.departmentId) ?? "Department" : "No department"} · {person.email}</span>
              </div>
            ))}
            {!staffQuery.isLoading && filteredStaff.length === 0 && <p>No staff match this search.</p>}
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
            <label>Name<input name="displayName" required maxLength={200} /></label>
            <label>Email<input name="email" type="email" required maxLength={320} /></label>
            <label>Employee number<input name="employeeNumber" required maxLength={64} /></label>
            {personType === "FACULTY" ? (
              <>
                <label>Department<select name="departmentId" required defaultValue=""><option value="" disabled>Select a department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
                <label>Designation<input name="designation" maxLength={120} /></label>
              </>
            ) : (
              <>
                <label>Department<select name="departmentId" defaultValue=""><option value="">No department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
                <label>Role title<input name="roleTitle" maxLength={120} /></label>
              </>
            )}
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="dialog-actions">
              <button className="button button-secondary" type="button" onClick={() => setDialogOpen(false)} disabled={saving}>Cancel</button>
              <button className="button button-primary" type="submit" disabled={saving || (personType === "FACULTY" && departments.length === 0)}>
                {saving ? "Saving…" : "Create person"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
