"use client";

import { AppShell } from "../../components/app-shell";

export default function AdminPage() {
  return (
    <AppShell>
      <div className="page-heading"><div><p className="eyebrow">Platform</p><h1>Administration</h1></div></div>
      <div className="admin-grid">
        <section className="panel"><header><div><p className="panel-eyebrow">Access</p><h2>Roles & permissions</h2></div></header><div className="admin-list"><a href="#"><strong>Super Admin</strong><span>14 permissions</span></a><a href="#"><strong>Campus Admin</strong><span>11 permissions</span></a><a href="#"><strong>Faculty</strong><span>7 permissions</span></a></div></section>
        <section className="panel"><header><div><p className="panel-eyebrow">Operations</p><h2>Recent imports</h2></div></header><div className="admin-list"><a href="#"><strong>Student roster.csv</strong><span>498 accepted · 2 errors</span></a><a href="#"><strong>Faculty.csv</strong><span>40 accepted</span></a><a href="#"><strong>Rooms.csv</strong><span>80 accepted</span></a></div></section>
        <section className="panel"><header><div><p className="panel-eyebrow">Security</p><h2>Audit overview</h2></div></header><div className="admin-list"><a href="#"><strong>186 actions</strong><span>Last 24 hours</span></a><a href="#"><strong>12 sessions</strong><span>2 active devices revoked</span></a></div></section>
      </div>
    </AppShell>
  );
}
