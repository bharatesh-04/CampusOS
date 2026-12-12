"use client";

import { useRouter } from "next/navigation";
import { AppShell } from "../../components/app-shell";

export default function DashboardPage() {
  const router = useRouter();
  return (
    <AppShell>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Campus overview</p>
          <h1>Good morning</h1>
        </div>
        <button className="button button-primary" type="button" onClick={() => router.push("/bookings")}>Create booking</button>
      </div>
      <section className="kpi-grid" aria-label="Campus metrics">
        <article className="kpi-card">
          <span>Active students</span>
          <strong>500</strong>
          <small>+12 this term</small>
        </article>
        <article className="kpi-card">
          <span>Room utilization</span>
          <strong>72%</strong>
          <small>Across 80 rooms</small>
        </article>
        <article className="kpi-card">
          <span>Today&apos;s bookings</span>
          <strong>48</strong>
          <small>6 need approval</small>
        </article>
        <article className="kpi-card">
          <span>Open tickets</span>
          <strong>14</strong>
          <small>3 high priority</small>
        </article>
      </section>
      <section className="dashboard-grid">
        <article className="panel">
          <header>
            <div>
              <p className="panel-eyebrow">This week</p>
              <h2>Campus activity</h2>
            </div>
          </header>
          <div className="chart-placeholder" role="img" aria-label="Weekly activity chart">
            {[42, 58, 46, 78, 64, 88, 71].map((height, index) => (
              <span key={index} style={{ height: `${height}%` }} />
            ))}
          </div>
        </article>
        <article className="panel">
          <header>
            <div>
              <p className="panel-eyebrow">Attention</p>
              <h2>Needs review</h2>
            </div>
          </header>
          <div className="attention-list">
            <a href="/bookings"><span className="dot amber" /><div><strong>6 booking requests</strong><small>Waiting for approval</small></div></a>
            <a href="/students"><span className="dot red" /><div><strong>3 attendance alerts</strong><small>Below 75% threshold</small></div></a>
            <a href="/facilities"><span className="dot teal" /><div><strong>2 maintenance updates</strong><small>New technician notes</small></div></a>
          </div>
        </article>
      </section>
    </AppShell>
  );
}
