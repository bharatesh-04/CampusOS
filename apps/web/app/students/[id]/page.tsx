"use client";

import { useQuery } from "@tanstack/react-query";
import { AppShell } from "../../../components/app-shell";
import { ApiError, api } from "../../../lib/api";
import { useAuthStore } from "../../../lib/auth-store";

function message(error: unknown) {
  return error instanceof ApiError ? error.message : "Unable to load this student record.";
}

export default function Student360Page({ params }: { params: { id: string } }) {
  const session = useAuthStore((state) => state.session);
  const tenantId = session?.tenantId ?? "";
  const studentQuery = useQuery({
    queryKey: ["student", tenantId, params.id],
    queryFn: () => api.student(tenantId, params.id),
    enabled: Boolean(tenantId && params.id),
  });
  const academicQuery = useQuery({
    queryKey: ["student-academic-summary", tenantId, params.id],
    queryFn: () => api.studentAcademicSummary(tenantId, params.id),
    enabled: Boolean(tenantId && params.id),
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
  const student = studentQuery.data;
  const academic = academicQuery.data;
  const programName = programsQuery.data?.items.find((program) => program.id === student?.programId)?.name;
  const termName = termsQuery.data?.items.find((term) => term.id === student?.admissionTermId)?.name;
  const attendancePercent = academic && academic.totalSessions > 0
    ? Math.round((academic.presentCount / academic.totalSessions) * 100)
    : 0;
  const error = studentQuery.error || academicQuery.error || programsQuery.error || termsQuery.error;

  return (
    <AppShell>
      {!tenantId && <p className="form-error" role="status">Sign in to view student records.</p>}
      {error && <p className="form-error" role="alert">{message(error)}</p>}
      {student && (
        <section className="student-360">
          <aside className="profile-card">
            <div className="profile-avatar">{student.displayName.slice(0, 2).toUpperCase()}</div>
            <h1>{student.displayName}</h1>
            <p>{student.rollNumber} · {programName ?? "Program"}</p>
            <dl>
              <div><dt>Status</dt><dd><span className="status-badge active">{student.admissionStatus}</span></dd></div>
              <div><dt>Admission term</dt><dd>{termName ?? "—"}</dd></div>
              <div><dt>GPA</dt><dd>{academic?.gpa == null ? "—" : academic.gpa.toFixed(2)}</dd></div>
              <div><dt>Email</dt><dd>{student.email}</dd></div>
            </dl>
          </aside>
          <div className="profile-content">
            <section className="panel">
              <header>
                <div><p className="panel-eyebrow">Academic record</p><h2>Attendance</h2></div>
                <strong className="metric-pill">{academic?.totalSessions ? `${attendancePercent}% overall` : "No attendance data"}</strong>
              </header>
              {academic?.totalSessions ? (
                <div className="progress-list">
                  <div>
                    <div><strong>Attendance records</strong><span>{academic.presentCount}/{academic.totalSessions}</span></div>
                    <div className="progress"><span style={{ width: `${attendancePercent}%` }} /></div>
                  </div>
                </div>
              ) : <p>No attendance records are available for this student.</p>}
            </section>
            <section className="panel">
              <header><div><p className="panel-eyebrow">Academic record</p><h2>Grades</h2></div></header>
              <div className="table-scroll">
                <table className="compact-table">
                  <thead><tr><th>Assessment ID</th><th>Marks</th><th>Letter grade</th><th>Grade points</th><th>Status</th></tr></thead>
                  <tbody>
                    {academic?.grades.map((grade) => (
                      <tr key={grade.id}>
                        <td>{grade.assessmentId}</td>
                        <td>{grade.marks ?? "—"}</td>
                        <td>{grade.letterGrade ?? "—"}</td>
                        <td>{grade.gradePoints ?? "—"}</td>
                        <td>{grade.status}</td>
                      </tr>
                    ))}
                    {!academicQuery.isLoading && academic?.grades.length === 0 && <tr><td colSpan={5}>No grades are available for this student.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </section>
      )}
      {!studentQuery.isLoading && !student && !error && tenantId && <p>No student record was found.</p>}
    </AppShell>
  );
}
