"use client";

import { AppShell } from "../../../components/app-shell";

const attendance = [
  { course: "Data Structures", present: 28, total: 30 },
  { course: "Database Systems", present: 25, total: 30 },
  { course: "Operating Systems", present: 22, total: 30 },
];

const grades = [
  { course: "Data Structures", assessment: "Midterm", score: "86%", grade: "A" },
  { course: "Database Systems", assessment: "Project", score: "92%", grade: "A+" },
  { course: "Operating Systems", assessment: "Quiz", score: "78%", grade: "B+" },
];

export default function Student360Page({ params }: { params: { id: string } }) {
  return (
    <AppShell>
      <section className="student-360">
        <aside className="profile-card">
          <div className="profile-avatar">AR</div>
          <h1>Ananya Rao</h1>
          <p>STU000001 · Computer Science</p>
          <dl>
            <div><dt>Status</dt><dd><span className="status-badge active">ACTIVE</span></dd></div>
            <div><dt>Term</dt><dd>Fall 2026</dd></div>
            <div><dt>CGPA</dt><dd>8.74</dd></div>
            <div><dt>Email</dt><dd>ananya@demo.campusos.local</dd></div>
          </dl>
        </aside>
        <div className="profile-content">
          <section className="panel">
            <header><div><p className="panel-eyebrow">Academic record</p><h2>Attendance</h2></div><strong className="metric-pill">83% overall</strong></header>
            <div className="progress-list">
              {attendance.map((item) => (
                <div key={item.course}>
                  <div><strong>{item.course}</strong><span>{item.present}/{item.total}</span></div>
                  <div className="progress"><span style={{ width: `${item.present / item.total * 100}%` }} /></div>
                </div>
              ))}
            </div>
          </section>
          <section className="panel">
            <header><div><p className="panel-eyebrow">Fall 2026</p><h2>Recent grades</h2></div></header>
            <table className="compact-table">
              <thead><tr><th>Course</th><th>Assessment</th><th>Score</th><th>Grade</th></tr></thead>
              <tbody>{grades.map((grade) => <tr key={grade.course}><td>{grade.course}</td><td>{grade.assessment}</td><td>{grade.score}</td><td><span className="grade-badge">{grade.grade}</span></td></tr>)}</tbody>
            </table>
          </section>
          <section className="panel timeline-panel">
            <header><div><p className="panel-eyebrow">Activity</p><h2>Timeline</h2></div></header>
            <div className="timeline">
              <div><span /><strong>Database Systems project graded</strong><small>Today, 10:42 AM</small></div>
              <div><span /><strong>Enrolled in Operating Systems</strong><small>November 28</small></div>
              <div><span /><strong>Attendance marked present</strong><small>November 27</small></div>
            </div>
          </section>
        </div>
      </section>
    </AppShell>
  );
}
